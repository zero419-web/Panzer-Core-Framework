<?php
/**
 * Gateway Smart Upload (Capitolo 7): handshake, decifratura e consegna ad api/index.php.
 * Il formato che index.php riceve è lo stesso dell'invio diretto.
 */
declare(strict_types=1);

// Indirizzo di index.php visto dal server stesso. Fisso: non deriva mai dalla richiesta.
const UPSTREAM_URL = 'https://localhost/api/index.php'; // <-- DA ADATTARE
const MAX_BYTES = 52 * 1024 * 1024;

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function fail(int $code, string $msg): void {
    http_response_code($code);
    echo json_encode(['error' => $msg]);
    exit;
}

function wipe(&$buf): void {
    if (is_string($buf) && function_exists('sodium_memzero')) {
        sodium_memzero($buf);
    }
    $buf = null;
}

function openSession(): void {
    session_start([
        'cookie_secure' => true,
        'cookie_httponly' => true,
        'cookie_samesite' => 'Strict',
        'use_strict_mode' => true,
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'Metodo non ammesso');
}
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
    fail(403, 'Origine non ammessa');
}

$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);

if (str_ends_with($path, '/crypto-handshake')) {
    openSession();
    $now = time();
    $list = array_filter($_SESSION['hs'] ?? [], fn($h) => $h['exp'] > $now);
    if (count($list) >= 32) {
        fail(429, 'Troppi handshake aperti');
    }
    $key = random_bytes(32);
    $token = bin2hex(random_bytes(16));
    $list[$token] = ['key' => $key, 'exp' => $now + random_int(300, 420)];
    $_SESSION['hs'] = $list;
    session_write_close();
    header('X-Session-Token: ' . $token);
    usleep(random_int(80, 200) * 1000);
    echo json_encode(['sessionKeyRaw' => bin2hex($key)]);
    wipe($key);
    exit;
}

if (!str_ends_with($path, '/secure-upload')) {
    fail(404, 'Non trovato');
}

$token = $_SERVER['HTTP_X_PWA_TRANSFER_TOKEN'] ?? '';
$uploadId = $_SERVER['HTTP_X_PWA_UPLOAD_ID'] ?? '';
if (!preg_match('/^[0-9a-f]{32}$/', $token) || $uploadId === '' || strlen($uploadId) > 1100) {
    fail(401, 'Token o ID mancante');
}

// Token monouso: consumato PRIMA di decifrare, con la sessione bloccata (niente replay paralleli)
openSession();
$hs = $_SESSION['hs'][$token] ?? null;
unset($_SESSION['hs'][$token]);
session_write_close(); // necessario: index.php userà lo stesso cookie di sessione
if ($hs === null || $hs['exp'] < time()) {
    fail(401, 'Token non valido o scaduto');
}

$packed = file_get_contents('php://input', false, null, 0, MAX_BYTES + 1);
$len = strlen($packed);
if ($len < 32 || $len > MAX_BYTES) {
    fail(413, 'Dimensione non ammessa');
}

$plain = openssl_decrypt(
    substr($packed, 12, -16), 'aes-256-gcm', $hs['key'], OPENSSL_RAW_DATA,
    substr($packed, 0, 12), substr($packed, -16), $uploadId
);
wipe($hs['key']);
wipe($packed);
if ($plain === false || strlen($plain) < 4) {
    fail(422, 'Pacchetto non autentico');
}

// [4 byte lunghezza meta][meta JSON][corpo]
$metaLen = unpack('N', substr($plain, 0, 4))[1];
if ($metaLen < 1 || $metaLen > strlen($plain) - 4) {
    fail(422, 'Struttura non valida');
}
$meta = json_decode(substr($plain, 4, $metaLen), true)['dati'] ?? null;
if (!is_array($meta)) {
    fail(422, 'Metadati non validi');
}
$body = (string) substr($plain, 4 + $metaLen);
wipe($plain);

$blocked = ['host', 'cookie', 'content-length', 'content-type', 'transfer-encoding',
            'connection', 'expect', 'x-pwa-upload-id'];
$headers = ['Expect:'];
$add = function (string $name, $value) use (&$headers) {
    if (preg_match('/^[A-Za-z0-9-]+$/', $name) && is_string($value) && !preg_match('/[\r\n\0]/', $value)) {
        $headers[] = "$name: $value";
    }
};
foreach ((array) ($meta['headers'] ?? []) as $name => $value) {
    if (!in_array(strtolower((string) $name), $blocked, true) && !str_starts_with(strtolower((string) $name), 'x-forwarded')) {
        $add((string) $name, $value);
    }
}
$add('Content-Type', $meta['contentType'] ?? 'application/json');
$add('X-PWA-Upload-Id', $uploadId);
foreach (['Cookie' => 'HTTP_COOKIE', 'Authorization' => 'HTTP_AUTHORIZATION',
          'User-Agent' => 'HTTP_USER_AGENT', 'Origin' => 'HTTP_ORIGIN'] as $name => $srv) {
    if (!empty($_SERVER[$srv])) {
        $add($name, $_SERVER[$srv]);
    }
}

$ch = curl_init(UPSTREAM_URL);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $body,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_TIMEOUT => 110,
]);
$response = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
wipe($body);

usleep(random_int(150, 450) * 1000);
if ($response === false || $status < 200 || ($status >= 300 && $status < 400)) {
    fail(502, 'Consegna non riuscita');
}
http_response_code($status);
if ($status < 300) {
    header('X-PWA-Ack: ' . $uploadId);
}
echo $response;
