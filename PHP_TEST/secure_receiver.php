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

    header('X-Session-Token: ' . $token);
    reply(200, ['status' => 'HANDSHAKE_OK', 'sessionKeyRaw' => bin2hex($key)]);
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
    if ($data === null) {
        reply(401);
    }
    if ($data['expires'] < time()) {
        reply(410);
    }
    return $data['key'];
}

/** Separa i metadati dal file, salva su disco e registra nel database. */
function store(string $source, string $token): void
{
    $in = fopen($source, 'rb');
    if ($in === false) {
        throw new RuntimeException('READ');
    }
    $head = (string) fread($in, 4);
    $len = strlen($head) === 4 ? unpack('N', $head)[1] : 0;
    if ($len < 2 || $len > MAX_META) {
        throw new RuntimeException('FORMAT');
    }
    $meta = json_decode((string) stream_get_contents($in, $len), true);
    if (!is_array($meta) || !isset($meta['dati'])) {
        throw new RuntimeException('FORMAT');
    }

    $expected = filesize($source) - 4 - $len;
    $name = bin2hex(random_bytes(16)) . '.bin';
    $path = storage('files') . '/' . $name;
    try {
        $out = fopen($path, 'xb');
        if ($out === false || stream_copy_to_stream($in, $out) !== $expected || !fclose($out)) {
            throw new RuntimeException('WRITE');
        }
        fclose($in);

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
            json_encode($meta['dati'], JSON_UNESCAPED_UNICODE),
            $name,
            $expected,
            hash_file('sha256', $path),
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
    unset($raw);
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

    $state = ['next' => 0, 'size' => 0];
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
        $size = $state['size'] + strlen($plain);
        if ($size > MAX_PLAIN) {
            reply(413);
        }
        $out = fopen($data, 'c');
        // il troncamento scarta i resti di una scrittura interrotta
        if ($out === false || !ftruncate($out, $state['size']) || fseek($out, $state['size']) !== 0
            || fwrite($out, $plain) !== strlen($plain) || !fclose($out)) {
            throw new RuntimeException('WRITE');
        }
        $state = ['next' => $index + 1, 'size' => $size];
        if (file_put_contents("$stateFile.tmp", json_encode($state)) === false
            || !rename("$stateFile.tmp", $stateFile)) {
            throw new RuntimeException('STATE');
        }
    }
    unset($plain);

    if ($state['next'] === $total) {
        clearstatcache();
        store($data, $token);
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
