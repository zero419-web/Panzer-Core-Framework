<?php
/**
 * Gateway Smart Upload (Capitolo 7, sez. 5) con invio a blocchi fino a 1 GB.
 * Endpoint: POST api/crypto-handshake  e  POST api/secure-upload
 */
declare(strict_types=1);

const MAX_PLAIN   = 1024 * 1024 * 1024 + 1024 * 1024; // 1 GB di file + 1 MB di metadati
const CHUNK_BYTES = 8 * 1024 * 1024;                  // come outbox.chunkBytes del Service Worker
const MAX_SINGLE  = 51 * 1024 * 1024;                 // blocco unico: 50 MB + metadati
const MAX_META    = 1024 * 1024;
const PARTIAL_TTL = 7 * 86400;

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');

function reply(int $status, array $body = [], ?string $ack = null): never
{
    http_response_code($status);
    if ($ack !== null) {
        header('X-PWA-Ack: ' . $ack);
    }
    echo json_encode($body ?: ['status' => $status === 200 ? 'SUCCESS' : 'ERROR']);
    exit;
}

/**
 * Zeroizzazione: sovrascrive con zeri le stringhe, anche dentro gli array.
 * sodium_memzero azzera la memoria solo se non esistono altre copie condivise
 * della stessa stringa: chi chiama deve prima eliminare gli altri riferimenti.
 */
function wipe(mixed &$value): void
{
    if (is_array($value)) {
        foreach ($value as &$item) {
            wipe($item);
        }
        unset($item);
    } elseif (is_string($value) && $value !== '') {
        sodium_memzero($value);
    }
    $value = null;
}

// panzer_percorso.php sta nella cartella principale del progetto
foreach ([__DIR__, dirname(__DIR__), dirname(__DIR__, 2)] as $cartella) {
    if (is_file("$cartella/panzer_percorso.php")) {
        require_once "$cartella/panzer_percorso.php";
        break;
    }
}

/** Cartella FUORI dalla webroot (vedi panzer_percorso.php). */
function storage(string $sub): string
{
    return panzerCartella($sub);
}

function openSession(): void
{
    session_start([
        'cookie_lifetime' => 0,
        'cookie_secure'   => true,
        'cookie_httponly' => true,
        'cookie_samesite' => 'Strict',
    ]);
    // >>> Inserire qui il controllo di autenticazione dell'Ente <<<
}

function handshake(): never
{
    openSession();
    foreach ($_SESSION as $name => $value) { // via i token scaduti
        if (str_starts_with((string) $name, 'pwa_handshake_') && $value['expires'] < time()) {
            unset($_SESSION[$name]);
        }
    }
    $key = random_bytes(32);
    $token = bin2hex(random_bytes(16));
    $_SESSION['pwa_handshake_' . $token] = ['key' => $key, 'expires' => time() + random_int(300, 420)];
    session_write_close();
    // prima le chiavi rimaste in $_SESSION (copia in memoria), poi la nostra
    foreach (array_keys($_SESSION) as $name) {
        if (str_starts_with((string) $name, 'pwa_handshake_')) {
            wipe($_SESSION[$name]['key']);
        }
    }
    $hex = bin2hex($key);
    wipe($key);

    header('X-Session-Token: ' . $token);
    $json = '{"status":"HANDSHAKE_OK","sessionKeyRaw":"' . $hex . '"}';
    wipe($hex);
    echo $json;
    wipe($json);
    exit;
}

/** Il token vale una sola volta: si consuma prima di decifrare. */
function takeKey(string $token): string
{
    if (!preg_match('/^[0-9a-f]{32}$/', $token)) {
        reply(401);
    }
    openSession();
    $data = $_SESSION['pwa_handshake_' . $token] ?? null;
    unset($_SESSION['pwa_handshake_' . $token]);
    session_write_close();
    foreach (array_keys($_SESSION) as $name) { // le altre chiavi in attesa non servono qui
        if (str_starts_with((string) $name, 'pwa_handshake_')) {
            wipe($_SESSION[$name]['key']);
        }
    }
    if ($data === null) {
        reply(401);
    }
    if ($data['expires'] < time()) {
        wipe($data['key']);
        reply(410);
    }
    $key = $data['key'];
    unset($data); // resta un solo riferimento: la chiave potrà essere azzerata
    return $key;
}

/**
 * Chiave PUBBLICA dell'Ente (variabile PANZER_PUBKEY, generata con genera_chiavi.php).
 * Con questa il server può solo cifrare: per rileggere serve la chiave privata,
 * che NON deve stare su questo server.
 */
function enteKey(): string
{
    $pk = base64_decode((string) getenv('PANZER_PUBKEY') ?: panzerConfig('chiave_pubblica'), true);
    if ($pk === false || strlen($pk) !== SODIUM_CRYPTO_BOX_PUBLICKEYBYTES) {
        throw new RuntimeException('PUBKEY'); // senza chiave non si salva niente
    }
    return $pk;
}

/** Cifra un blocco in record: [4 byte lunghezza][sealed box di (numero, ultimo, dati)]. */
function sealRecords($out, string &$plain, int &$seq, bool $final): int
{
    $pk = enteKey();
    $written = 0;
    $length = strlen($plain);
    for ($pos = 0; $pos < $length || ($final && $pos === 0); $pos += CHUNK_BYTES) {
        $last = $final && $pos + CHUNK_BYTES >= $length;
        $piece = substr($plain, $pos, CHUNK_BYTES);
        $clear = pack('NC', $seq++, $last ? 1 : 0) . $piece;
        wipe($piece);
        $sealed = sodium_crypto_box_seal($clear, $pk);
        wipe($clear);
        $record = pack('N', strlen($sealed)) . $sealed;
        if (fwrite($out, $record) !== strlen($record)) {
            throw new RuntimeException('WRITE');
        }
        $written += strlen($record);
    }
    return $written;
}

/** Stacca i metadati dal primo blocco: restano cifrati, il file rimane in $plain. */
function takeMeta(string &$plain): string
{
    $len = strlen($plain) >= 4 ? unpack('N', $plain)[1] : 0;
    if ($len < 2 || $len > MAX_META || strlen($plain) < 4 + $len) {
        throw new RuntimeException('FORMAT');
    }
    $rawMeta = substr($plain, 4, $len);
    $meta = json_decode($rawMeta, true);
    wipe($rawMeta);
    if (!is_array($meta) || !isset($meta['dati'])) {
        throw new RuntimeException('FORMAT');
    }
    $json = json_encode($meta['dati'], JSON_UNESCAPED_UNICODE);
    wipe($meta);
    $sealed = json_encode(['cifrato' => base64_encode(sodium_crypto_box_seal($json, enteKey()))]);
    wipe($json);

    $rest = (string) substr($plain, 4 + $len);
    wipe($plain);
    $plain = $rest;
    unset($rest);
    return $sealed;
}

/** Sposta il file (già cifrato) nell'archivio e lo registra nel database. */
function store(string $source, array $state, string $token): void
{
    $name = bin2hex(random_bytes(16)) . '.bin';
    $path = storage('files') . '/' . $name;
    try {
        if (!copy($source, $path)) {
            throw new RuntimeException('WRITE');
        }
        $pdo = new PDO(
            getenv('PANZER_DB_DSN') ?: 'mysql:host=localhost;dbname=pa_bunker_db;charset=utf8mb4',
            getenv('PANZER_DB_USER') ?: 'rtd_secure_user',
            getenv('PANZER_DB_PASS') ?: '',
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
        );
        $pdo->prepare(
            'INSERT INTO moduli_amministrativi
                (json_strutturato, percorso_allegato, dimensione, sha256, data_ricezione, tracking_token)
             VALUES (?, ?, ?, ?, NOW(), ?)'
        )->execute([
            $state['meta'],
            $name,
            $state['plain'],
            hash_file('sha256', $path), // impronta del file CIFRATO
            $token,
        ]);
    } catch (Throwable $e) {
        @unlink($path);
        throw $e;
    }
}

/** Elimina ricezioni incomplete abbandonate. */
function purgePartials(): void
{
    foreach (glob(storage('partial') . '/*') ?: [] as $file) {
        if (filemtime($file) < time() - PARTIAL_TTL) {
            @unlink($file);
        }
    }
}

function upload(): never
{
    $h = array_change_key_case(getallheaders(), CASE_LOWER);
    $id = $h['x-pwa-upload-id'] ?? '';
    if (!preg_match('/^[A-Za-z0-9\-_.!~*\'()%]{1,1100}$/', $id)) {
        reply(400);
    }

    $chunked = isset($h['x-pwa-chunk-index']);
    $rev = $h['x-pwa-rev'] ?? '';
    $index = 0;
    $total = 1;
    if ($chunked) {
        $i = $h['x-pwa-chunk-index'];
        $n = $h['x-pwa-chunk-total'] ?? '';
        if (!preg_match('/^[0-9a-f\-]{36}$/', $rev) || !ctype_digit($i) || !ctype_digit($n)) {
            reply(400);
        }
        $index = (int) $i;
        $total = (int) $n;
        if ($total < 2 || $total > (int) ceil(MAX_PLAIN / CHUNK_BYTES) || $index >= $total) {
            reply(400);
        }
    }

    $limit = ($chunked ? CHUNK_BYTES : MAX_SINGLE) + 28; // IV 12 + tag 16
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $limit) {
        reply(413);
    }
    $key = takeKey($h['x-pwa-transfer-token'] ?? '');
    $plain = null;
    // rete di sicurezza: eseguita anche se la richiesta termina con exit o errore
    register_shutdown_function(static function () use (&$key, &$plain): void {
        wipe($key);
        wipe($plain);
    });

    $raw = (string) file_get_contents('php://input', false, null, 0, $limit + 1);
    if (strlen($raw) < 28 || strlen($raw) > $limit) {
        reply(400);
    }
    $plain = openssl_decrypt(
        substr($raw, 12, -16),
        'aes-256-gcm',
        $key,
        OPENSSL_RAW_DATA,
        substr($raw, 0, 12),
        substr($raw, -16),
        $chunked ? "$id|$rev|$index|$total" : $id
    );
    wipe($key); // la chiave effimera non serve più, comunque sia andata
    wipe($raw);
    if ($plain === false) {
        reply(422);
    }

    $ack = $chunked ? "$id:$index" : $id;
    $token = $h['x-pwa-transfer-token'];
    // La ricevuta evita doppioni se la conferma si perde e il client rispedisce
    $uid = hash('sha256', $chunked ? "$id|$rev" : $id . '|' . hash('sha256', $plain));
    $receipt = storage('done') . '/' . $uid;

    $lock = fopen(storage('partial') . '/' . $uid . '.lock', 'c');
    if ($lock === false || !flock($lock, LOCK_EX)) {
        throw new RuntimeException('LOCK');
    }
    if (is_file($receipt)) {
        reply(200, [], $ack);
    }

    $data = storage('partial') . '/' . $uid . '.data';
    $stateFile = storage('partial') . '/' . $uid . '.json';

    // size = byte cifrati su disco; plain = byte del file in chiaro
    $state = ['next' => 0, 'size' => 0, 'plain' => 0, 'seq' => 0, 'meta' => ''];
    if ($index > 0) {
        $state = is_file($stateFile) ? json_decode((string) file_get_contents($stateFile), true) : null;
        if (!is_array($state) || $index > $state['next'] || !is_file($data)) {
            reply(409); // blocchi precedenti mancanti: il client riparte da zero
        }
        if ($index < $state['next'] && $state['next'] < $total) {
            reply(200, [], $ack); // blocco già scritto
        }
    } else {
        purgePartials();
    }

    if ($index === 0 || $index === $state['next']) {
        if ($index === 0) {
            $state['meta'] = takeMeta($plain);
        }
        $state['plain'] += strlen($plain);
        if ($state['plain'] > MAX_PLAIN) {
            reply(413);
        }
        $out = fopen($data, 'c');
        if ($out !== false) {
            stream_set_write_buffer($out, 0);
        }
        // il troncamento scarta i resti di una scrittura interrotta
        if ($out === false || !ftruncate($out, $state['size']) || fseek($out, $state['size']) !== 0) {
            throw new RuntimeException('WRITE');
        }
        $state['size'] += sealRecords($out, $plain, $state['seq'], $index === $total - 1);
        if (!fclose($out)) {
            throw new RuntimeException('WRITE');
        }
        $state['next'] = $index + 1;
        if (file_put_contents("$stateFile.tmp", json_encode($state)) === false
            || !rename("$stateFile.tmp", $stateFile)) {
            throw new RuntimeException('STATE');
        }
    }
    wipe($plain); // il blocco è scritto: via dalla RAM

    if ($state['next'] === $total) {
        clearstatcache();
        store($data, $state, $token);
        touch($receipt);
        @unlink($data);
        @unlink($stateFile);
    }
    reply(200, [], $ack);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    reply(405);
}
$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
try {
    if (str_ends_with($path, '/api/crypto-handshake')) {
        handshake();
    }
    if (str_ends_with($path, '/api/secure-upload')) {
        upload();
    }
    reply(404);
} catch (Throwable $e) {
    error_log('PANZER gateway: ' . $e->getMessage());
    reply(500);
}
