<?php
/**
 * PANZER - RICEVITORE DI TEST. Un solo file, dentro l'applicazione:
 *
 *     verbali/api/index.php            <- questo file
 *     verbali/file_ricevuti_verbali/   <- si crea da sola, file IN CHIARO
 *
 * Apri UNA volta  http://localhost/verbali/api/  : prepara tutto. Poi invia dall'app.
 * NON usare con dati veri.
 */
declare(strict_types=1);
ini_set('display_errors', '0');

const PASSWORD = '';   // obbligatoria online (almeno 12 caratteri). In locale può restare vuota

const BLOCCO  = 8 * 1024 * 1024;
const MASSIMO = 51 * 1024 * 1024;
const TOTALE  = 1025 * 1024 * 1024;

function risposta(int $stato, array $corpo = [], ?string $ack = null): never
{
    http_response_code($stato);
    header('Content-Type: application/json; charset=UTF-8');
    if ($ack !== null) {
        header('X-PWA-Ack: ' . $ack);
    }
    echo json_encode($corpo ?: ['status' => $stato === 200 ? 'SUCCESS' : 'ERROR']);
    exit;
}

function nomeApplicazione(): string
{
    return nomeApp(basename(dirname(__DIR__)));
}

/** Cartella dei ricevuti, accanto all'applicazione, chiusa agli accessi diretti. */
function radice(): string
{
    $dir = dirname(__DIR__) . '/file_ricevuti_' . nomeApplicazione();
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        throw new RuntimeException('Non riesco a creare ' . $dir);
    }
    if (!is_file("$dir/.htaccess")
        && file_put_contents("$dir/.htaccess", "Require all denied\n") === false) {
        throw new RuntimeException('Non riesco a proteggere ' . $dir);
    }
    return $dir;
}

function cartella(string $sub): string
{
    $dir = radice() . "/$sub";
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        throw new RuntimeException('Non riesco a creare ' . $dir);
    }
    return $dir;
}

/** Scrive api/.htaccess, così Apache porta a questo file gli indirizzi della PWA. */
function preparaApache(): void
{
    $file = __DIR__ . '/.htaccess';
    $vecchio = is_file($file) ? (string) file_get_contents($file) : '';
    if (str_contains($vecchio, '# PANZER-TEST')) {
        return;
    }
    $regole = "\n# PANZER-TEST\n<IfModule rewrite_module>\n    RewriteEngine On\n"
        . "    RewriteRule ^(crypto-handshake|secure-upload)$ index.php [L]\n</IfModule>\n"
        . "<IfModule php_module>\n    php_value post_max_size 55M\n    php_value upload_max_filesize 55M\n"
        . "    php_value memory_limit 512M\n</IfModule>\n";
    if (file_put_contents($file, $vecchio . $regole) === false) {
        throw new RuntimeException('Non riesco a scrivere ' . $file);
    }
}

/** Nome sicuro per un'applicazione: solo lettere, numeri, trattino. */
function nomeApp(mixed $v): string
{
    $n = is_string($v) ? trim((string) preg_replace('/[^a-z0-9\-]+/', '-', strtolower($v)), '-') : '';
    return substr($n, 0, 40) ?: 'generica';
}

/** Nome file sicuro: estensioni conosciute, tutto il resto diventa .bin (mai .php). */
function nomeFile(string $nome, string $tipo): string
{
    $tipi = ['application/json' => 'json', 'application/pdf' => 'pdf', 'image/jpeg' => 'jpg',
             'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'text/plain' => 'txt',
             'text/csv' => 'csv', 'application/zip' => 'zip', 'video/mp4' => 'mp4', 'audio/mpeg' => 'mp3',
             'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
             'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'xlsx'];
    $est = strtolower(pathinfo($nome, PATHINFO_EXTENSION));
    if (!in_array($est, [...array_values($tipi), 'jpeg', 'p7m', 'xml'], true)) {
        $est = $tipi[strtolower(trim(explode(';', $tipo)[0]))] ?? 'bin';
    }
    $base = trim((string) preg_replace('/[^A-Za-z0-9_\-]+/', '_', pathinfo($nome, PATHINFO_FILENAME)), '_');
    return (substr($base, 0, 60) ?: 'dati') . ".$est";
}

function nuovaRicezione(): string
{
    return cartella(date('Ymd-His') . '-' . bin2hex(random_bytes(4)));
}

/** Invio diretto ad api/index.php (relayEnteRequest del ServiceWorker). */
function riceviDiretto(array $h): never
{
    $tipo = $h['content-type'] ?? 'application/octet-stream';
    $id = $h['x-pwa-upload-id'] ?? '';
    if ((int) ($h['content-length'] ?? 0) > MASSIMO) {
        risposta(413);
    }
    if (str_starts_with(strtolower($tipo), 'multipart/')) {
        // qui PHP ha già separato campi e file
        if (!$_POST && !$_FILES) {
            risposta(413, ['error' => 'Modulo vuoto: controlla upload_max_filesize e post_max_size']);
        }
        $dir = nuovaRicezione();
        $n = 0;
        foreach ($_FILES as $gruppo) {
            foreach ((array) $gruppo['name'] as $k => $nome) {
                $errore = ((array) $gruppo['error'])[$k];
                if (!is_string($nome) || $errore !== UPLOAD_ERR_OK
                    || !move_uploaded_file(((array) $gruppo['tmp_name'])[$k], "$dir/" . ++$n . '-' . nomeFile($nome, ''))) {
                    risposta(413, ['error' => 'File non ricevuto']);
                }
            }
        }
        if ($_POST) {
            file_put_contents("$dir/campi.json", json_encode($_POST, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
        }
        file_put_contents("$dir/info.txt", "ID: " . rawurldecode($id) . "\nRicevuto: " . date('c') . "\nTipo: $tipo\n");
    } else {
        $corpo = (string) file_get_contents('php://input');
        if ($corpo === '') {
            risposta(400);
        }
        $tmp = cartella('parziali') . '/' . bin2hex(random_bytes(16));
        file_put_contents($tmp, $corpo);
        salva($tmp, ['contentType' => $tipo, 'headers' => $h], $id);
    }
    risposta(200, [], $id ?: null);
}

/** Apre un modulo multipart e salva campi e allegati separati. */
function apriModulo(string $corpo, string $tipo, string $dir): array
{
    $campi = [];
    if (!preg_match('/boundary="?([^";]+)"?/i', $tipo, $m)) {
        return $campi;
    }
    $n = 0;
    foreach (array_slice(explode('--' . $m[1], $corpo), 1) as $parte) {
        if (str_starts_with($parte, '--') || ++$n > 50) {
            break;
        }
        [$testa, $valore] = array_pad(explode("\r\n\r\n", substr($parte, 2, -2), 2), 2, '');
        if (!preg_match('/\bname="([^"]*)"/i', $testa, $nome)) {
            continue;
        }
        if (preg_match('/\bfilename="([^"]*)"/i', $testa, $f)) {
            preg_match('/Content-Type:\s*([^\r\n]+)/i', $testa, $t);
            file_put_contents("$dir/$n-" . nomeFile($f[1], $t[1] ?? ''), $valore);
        } else {
            $campi[$nome[1]] = $valore;
        }
    }
    return $campi;
}

/** Sposta quanto ricevuto in <applicazione>/<data-codice>/ e lo rende leggibile. */
function salva(string $tmp, array $meta, string $id): void
{
    $tipo = (string) ($meta['contentType'] ?? 'application/octet-stream');
    $headers = array_change_key_case((array) ($meta['headers'] ?? []), CASE_LOWER);
    $piccolo = filesize($tmp) <= MASSIMO;
    $corpo = $piccolo ? (string) file_get_contents($tmp) : '';
    $modulo = $piccolo && str_starts_with(strtolower($tipo), 'multipart/');

    $dir = nuovaRicezione();

    $campi = $modulo ? apriModulo($corpo, $tipo, $dir) : [];
    if ($modulo) {
        if ($campi) {
            file_put_contents("$dir/campi.json", json_encode($campi, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
        }
        unlink($tmp);
    } else {
        rename($tmp, "$dir/" . nomeFile((string) ($headers['x-file-name'] ?? rawurldecode($id)), $tipo));
    }
    file_put_contents("$dir/info.txt", "ID: " . rawurldecode($id) . "\nRicevuto: " . date('c') . "\nTipo: $tipo\n");
}

function sessione(): void
{
    session_start([
        'cookie_secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'cookie_httponly' => true,
        'cookie_samesite' => 'Strict',
        'use_strict_mode' => true,
    ]);
}

function ricevi(array $h): never
{
    $id = $h['x-pwa-upload-id'] ?? '';
    if (!preg_match('/^[A-Za-z0-9\-_.!~*\'()%]{1,1100}$/', $id)) {
        risposta(400);
    }
    $aBlocchi = isset($h['x-pwa-chunk-index']);
    $rev = $h['x-pwa-rev'] ?? '';
    $i = (int) ($h['x-pwa-chunk-index'] ?? 0);
    $tot = $aBlocchi ? (int) ($h['x-pwa-chunk-total'] ?? 0) : 1;
    if ($aBlocchi && (!preg_match('/^[0-9a-f\-]{36}$/', $rev) || $i < 0 || $tot < 2 || $i >= $tot || $tot > 129)) {
        risposta(400);
    }

    sessione();
    $token = $h['x-pwa-transfer-token'] ?? '';
    $hs = $_SESSION['hs'][$token] ?? null;
    unset($_SESSION['hs'][$token]); // monouso
    session_write_close();
    if ($hs === null || $hs['exp'] < time()) {
        risposta(401);
    }

    $limite = ($aBlocchi ? BLOCCO : MASSIMO) + 28;
    $raw = (string) file_get_contents('php://input', false, null, 0, $limite + 1);
    if (strlen($raw) < 28 || strlen($raw) > $limite) {
        risposta(413);
    }
    $chiaro = openssl_decrypt(substr($raw, 12, -16), 'aes-256-gcm', $hs['k'], OPENSSL_RAW_DATA,
        substr($raw, 0, 12), substr($raw, -16), $aBlocchi ? "$id|$rev|$i|$tot" : $id);
    if ($chiaro === false) {
        risposta(422);
    }

    $ack = $aBlocchi ? "$id:$i" : $id;
    $uid = hash('sha256', $aBlocchi ? "$id|$rev" : "$id|" . hash('sha256', $chiaro));
    $tmp = cartella('parziali') . "/$uid";
    $lock = fopen("$tmp.lock", 'c');
    flock($lock, LOCK_EX);
    if (is_file(cartella('fatti') . "/$uid")) {
        risposta(200, [], $ack);
    }

    $stato = ['next' => 0, 'size' => 0, 'meta' => []];
    if ($i > 0) {
        $stato = is_file("$tmp.stato") ? json_decode((string) file_get_contents("$tmp.stato"), true) : null;
        if (!is_array($stato) || $i > $stato['next']) {
            risposta(409);
        }
        if ($i < $stato['next']) {
            risposta(200, [], $ack);
        }
    } else {
        $len = strlen($chiaro) >= 4 ? unpack('N', $chiaro)[1] : 0;
        if ($len < 2 || $len > 1024 * 1024 || strlen($chiaro) < 4 + $len) {
            risposta(422);
        }
        $stato['meta'] = json_decode(substr($chiaro, 4, $len), true)['dati'] ?? null;
        if (!is_array($stato['meta'])) {
            risposta(422);
        }
        $chiaro = substr($chiaro, 4 + $len);
    }
    if ($stato['size'] + strlen($chiaro) > TOTALE) {
        risposta(413);
    }

    $out = fopen("$tmp.dati", 'c');
    if (!$out || !ftruncate($out, $stato['size']) || fseek($out, $stato['size']) !== 0
        || fwrite($out, $chiaro) !== strlen($chiaro) || !fclose($out)) {
        throw new RuntimeException('Scrittura fallita');
    }
    $stato['size'] += strlen($chiaro);
    $stato['next'] = $i + 1;
    if ($stato['next'] === $tot) {
        salva("$tmp.dati", $stato['meta'], $id);
        touch(cartella('fatti') . "/$uid");
        @unlink("$tmp.stato");
    } else {
        file_put_contents("$tmp.stato", json_encode($stato));
    }
    risposta(200, [], $ack);
}

function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
// "locale" = browser sullo stesso PC che apre http://localhost (XAMPP), senza proxy in mezzo
$locale = in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
    && in_array(preg_replace('/:\d+$/', '', strtolower($_SERVER['HTTP_HOST'] ?? '')), ['localhost', '127.0.0.1', '[::1]'], true)
    && !isset($_SERVER['HTTP_X_FORWARDED_FOR']);
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');

try {
    if (!$locale && (strlen(PASSWORD) < 12 || empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off')) {
        risposta(403, ['error' => 'Online servono HTTPS e una PASSWORD di almeno 12 caratteri']);
    }
    if ($metodo === 'POST' && ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') === 'cross-site') {
        risposta(403);
    }
    preparaApache();
    radice();
    sessione();
    if ($metodo === 'POST' && isset($_POST['password'])) {
        sleep(2); // rallenta chi prova a indovinare
        if (PASSWORD !== '' && hash_equals(PASSWORD, (string) $_POST['password'])) {
            session_regenerate_id(true);
            $_SESSION['ok'] = true;
        }
    }
    $dentro = !empty($_SESSION['ok']) || ($locale && PASSWORD === '');

    if ($metodo === 'POST' && str_ends_with($path, '/api/crypto-handshake')) {
        if (!$dentro) {
            risposta(401);
        }
        $lista = array_filter($_SESSION['hs'] ?? [], fn($h) => $h['exp'] > time());
        $chiave = random_bytes(32);
        $token = bin2hex(random_bytes(16));
        $lista[$token] = ['k' => $chiave, 'exp' => time() + 360];
        $_SESSION['hs'] = array_slice($lista, -32, null, true);
        header("X-Session-Token: $token");
        risposta(200, ['sessionKeyRaw' => bin2hex($chiave)]);
    }
    session_write_close();
    if ($metodo === 'POST' && str_ends_with($path, '/api/index.php')) {
        if (!$dentro) {
            risposta(401);
        }
        riceviDiretto(array_change_key_case(getallheaders(), CASE_LOWER));
    }
    if ($metodo === 'POST' && str_ends_with($path, '/api/secure-upload')) {
        if (!$dentro) {
            risposta(401);
        }
        ricevi(array_change_key_case(getallheaders(), CASE_LOWER));
    }

    // un invio non gestito non deve sembrare riuscito
    if ($metodo === 'POST' && str_contains($path, '/api/')) {
        risposta(404);
    }

    // vedere o scaricare un file: ?f=applicazione/ricezione/nome
    $f = (string) ($_GET['f'] ?? '');
    if ($dentro && preg_match('#^\d{8}-\d{6}-[0-9a-f]{8}/[A-Za-z0-9_\-]+\.[a-z0-9]+$#', $f)
        && is_file($file = radice() . "/$f")) {
        // solo questi si aprono nel browser; il resto si scarica
        $vedi = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif',
                 'webp' => 'image/webp', 'pdf' => 'application/pdf', 'txt' => 'text/plain; charset=utf-8',
                 'json' => 'text/plain; charset=utf-8', 'csv' => 'text/plain; charset=utf-8',
                 'xml' => 'text/plain; charset=utf-8'];
        $tipo = $vedi[pathinfo($f, PATHINFO_EXTENSION)] ?? null;
        header('Content-Type: ' . ($tipo ?? 'application/octet-stream'));
        header('Content-Disposition: ' . ($tipo ? 'inline' : 'attachment') . '; filename="' . basename($f) . '"');
        readfile($file);
        exit;
    }
} catch (Throwable $ex) {
    error_log('PANZER test: ' . $ex->getMessage());
    risposta(500, $locale ? ['error' => $ex->getMessage()] : []);
}

$nonce = base64_encode(random_bytes(16));
header('Content-Type: text/html; charset=UTF-8');
header("Content-Security-Policy: default-src 'none'; script-src 'nonce-$nonce'; style-src 'nonce-$nonce'; connect-src 'self'; form-action 'self'");
?>
<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Panzer - test</title>
<style nonce="<?= e($nonce) ?>">body{font:16px system-ui;max-width:700px;margin:auto;padding:16px;overflow-wrap:anywhere}input,textarea,button{font:inherit;max-width:100%}textarea{width:100%;box-sizing:border-box}</style>
<h1>🧪 Ricevitore di TEST (dati in chiaro)</h1>
<?php if (!$dentro): ?>
<form method="post" action=""><input type="password" name="password" placeholder="Password" required> <button>Entra</button></form>
<?php else: ?>
<h2>Invia una prova</h2>
<textarea id="testo" rows="2">{"nome":"Mario Esempio"}</textarea>
<p><input type="file" id="allegato" multiple> <button id="invia">Invia</button> <span id="esito"></span></p>
<?php $lista = array_reverse(glob(radice() . '/2*', GLOB_ONLYDIR) ?: []); ?>
<h2>Ricevuti da <?= e(nomeApplicazione()) ?>: <?= count($lista) ?> invii</h2>
<?php foreach (array_slice($lista, 0, 50) as $r): ?>
<p><b><?= e(basename($r)) ?></b><br>
<?php foreach (glob("$r/*") ?: [] as $file): $rel = basename($r) . '/' . basename($file); ?>
<a href="?f=<?= e(rawurlencode($rel)) ?>" target="_blank"><?= e(basename($file)) ?></a> (<?= filesize($file) ?> byte)<br>
<?php endforeach; ?></p>
<?php endforeach; ?>
<p>Cartella: <?= e(radice()) ?></p>
<script nonce="<?= e($nonce) ?>">
async function invia(id, contentType, corpo) {
    const enc = new TextEncoder();
    const meta = enc.encode(JSON.stringify({ dati: { contentType, headers: {} } }));
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, meta.length);
    const chiaro = await new Blob([len, meta, corpo]).arrayBuffer();
    const hs = await fetch('crypto-handshake', { method: 'POST' });
    if (!hs.ok) return hs.status;
    const { sessionKeyRaw } = await hs.json();
    const raw = new Uint8Array(sessionKeyRaw.match(/../g).map((x) => parseInt(x, 16)));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const uid = encodeURIComponent(id);
    const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(uid) }, key, chiaro);
    const res = await fetch('secure-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'X-PWA-Upload-Id': uid,
                   'X-PWA-Transfer-Token': hs.headers.get('X-Session-Token') },
        body: new Blob([iv, out])
    });
    return res.status;
}
document.getElementById('invia').onclick = async () => {
    const modulo = new FormData();
    modulo.append('testo', document.getElementById('testo').value);
    for (const f of document.getElementById('allegato').files) modulo.append('file', f);
    const r = new Response(modulo);
    const stato = await invia('prova-' + Date.now(), r.headers.get('Content-Type'), await r.blob());
    if (stato === 200) location.reload();
    else document.getElementById('esito').textContent = 'Errore ' + stato;
};
</script>
<?php endif; ?>
