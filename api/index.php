<?php
/**
 * 🧪⚠️ SOLO PER TEST SU XAMPP: DA RIMUOVERE DALLA PRODUZIONE ⚠️🧪
 * Salva i pacchetti cifrati E i dati in chiaro, per mostrare che l'invio funziona.
 * Niente database, niente autenticazione. Risponde solo a localhost.
 */
declare(strict_types=1);
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function esci(int $c, string $m = ''): never { http_response_code($c); echo $m; exit; }

if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
    esci(403, 'Demo disponibile solo da localhost');
}
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') === 'cross-site') {
    esci(403);
}

// Crea da sola dati_ricevuti/{cifrati,decifrati}, chiuse all'accesso diretto via web
// Path relativi a __DIR__: funzionano anche in sottocartella XAMPP / alias / sottodominio
$rootRicevuti = __DIR__ . '/dati_ricevuti';
if (!is_dir($rootRicevuti) && !mkdir($rootRicevuti, 0700, true) && !is_dir($rootRicevuti)) esci(500, 'Cartella dati_ricevuti non creata');
if (!is_file("$rootRicevuti/.htaccess")) file_put_contents("$rootRicevuti/.htaccess", "Require all denied\n");
if (!is_file("$rootRicevuti/LEGGIMI.txt")) file_put_contents("$rootRicevuti/LEGGIMI.txt", "SOLO TEST: cancellare prima della produzione.\nCartelle: cifrati/ = payload cifrato, decifrati/ = contenuto in chiaro.\n");
$dir = ['cifrati' => $rootRicevuti . '/cifrati', 'chiaro' => $rootRicevuti . '/decifrati'];
foreach ($dir as $d) {
    if (!is_dir($d) && !mkdir($d, 0700, true) && !is_dir($d)) esci(500, 'Cartella non creata');
    if (!is_file("$d/.htaccess")) file_put_contents("$d/.htaccess", "Require all denied\n");
}

function sessione(): void {
    session_start(['cookie_httponly' => true, 'cookie_samesite' => 'Strict',
                   'cookie_secure' => !empty($_SERVER['HTTPS'])]);
}

$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';

// 🤝 Chiave di sessione monouso
if ($post && str_ends_with($path, '/api/crypto-handshake')) {
    sessione();
    $token = bin2hex(random_bytes(16));
    $key = random_bytes(32);
    $_SESSION['demo'][$token] = ['key' => $key, 'exp' => time() + 300];
    header('Content-Type: application/json');
    header("X-Session-Token: $token");
    esci(200, json_encode(['sessionKeyRaw' => bin2hex($key)]));
}

// 📥 Ricezione, anche a blocchi
if ($post && str_ends_with($path, '/api/secure-upload')) {
    $id = $_SERVER['HTTP_X_PWA_UPLOAD_ID'] ?? '';
    $token = $_SERVER['HTTP_X_PWA_TRANSFER_TOKEN'] ?? '';
    $rev = $_SERVER['HTTP_X_PWA_REV'] ?? '';
    $i = (int) ($_SERVER['HTTP_X_PWA_CHUNK_INDEX'] ?? 0);
    $n = (int) ($_SERVER['HTTP_X_PWA_CHUNK_TOTAL'] ?? 1);
    $blocchi = isset($_SERVER['HTTP_X_PWA_CHUNK_INDEX']);

    sessione();
    $hs = $_SESSION['demo'][$token] ?? null;
    unset($_SESSION['demo'][$token]);
    session_write_close();
    if (!$hs || $hs['exp'] < time()) esci(401);
    if ($id === '' || strlen($id) > 1100 || $i < 0 || $i >= $n || $n > 200) esci(400);

    $raw = (string) file_get_contents('php://input', false, null, 0, 51 * 1048576 + 64);
    if (strlen($raw) < 28) esci(400);
    $plain = openssl_decrypt(substr($raw, 12, -16), 'aes-256-gcm', $hs['key'], OPENSSL_RAW_DATA,
        substr($raw, 0, 12), substr($raw, -16), $blocchi ? "$id|$rev|$i|$n" : $id);
    if ($plain === false) esci(422);

    $uid = substr(hash('sha256', "$id|$rev"), 0, 16);
    // 🔐 Il pacchetto esattamente come è arrivato
    if (file_put_contents("{$dir['cifrati']}/{$uid}_blocco$i.bin", $raw) === false) esci(500);

    // 🔓 Il contenuto in chiaro
    $stato = "{$dir['chiaro']}/$uid.stato";
    $tmp = "{$dir['chiaro']}/$uid.parziale";
    if ($i === 0) {
        $len = unpack('N', substr($plain, 0, 4))[1];
        $meta = json_decode(substr($plain, 4, $len), true)['dati'] ?? [];
        $nome = rawurldecode($meta['headers']['X-File-Name'] ?? 'dati.json');
        $nome = substr(preg_replace('/[^\p{L}\p{N}._ -]/u', '_', $nome) ?? 'file', -120);
        $s = ['next' => 0, 'size' => 0, 'nome' => $nome];
        $plain = (string) substr($plain, 4 + $len);
    } else {
        $s = is_file($stato) ? json_decode((string) file_get_contents($stato), true) : null;
        if (!$s || $i > $s['next']) esci(409);
    }
    if ($i === $s['next']) {
        $f = fopen($tmp, 'c');
        if (!$f || !ftruncate($f, $s['size']) || fseek($f, $s['size']) !== 0
            || fwrite($f, $plain) !== strlen($plain)) esci(500);
        fclose($f);
        $s['next']++;
        $s['size'] += strlen($plain);
        file_put_contents($stato, json_encode($s));
        // Nome originale del file inviato (estensione inclusa). L'esecuzione via web è già
        // bloccata da .htaccess (Require all denied) su dati_ricevuti/.
        if ($s['next'] === $n) {
            rename($tmp, "{$dir['chiaro']}/{$uid}__{$s['nome']}");
            unlink($stato);
        }
    }
    header('X-PWA-Ack: ' . ($blocchi ? "$id:$i" : $id));
    esci(200, '{"status":"SUCCESS"}');
}

// 👀 Pagina di controllo: elenco e scarico
$t = $_GET['t'] ?? '';
if (isset($dir[$t], $_GET['f'])) {
    $f = $dir[$t] . '/' . basename((string) $_GET['f']);
    // cifrati: solo .bin; decifrati: file finali (niente .stato / .parziale)
    $ok = is_file($f) && (
        ($t === 'cifrati' && str_ends_with($f, '.bin')) ||
        ($t === 'chiaro' && !preg_match('/\.(stato|parziale)$/', $f))
    );
    if (!$ok) esci(404);
    $nome = preg_replace('/^[0-9a-f]{16}__/', '', basename($f));
    header('Content-Type: application/octet-stream');
    header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($nome));
    readfile($f);
    exit;
}
header('Content-Type: text/html; charset=UTF-8');
echo '<!doctype html><meta name="viewport" content="width=device-width"><title>DEMO Panzer</title>';
echo '<body style="font-family:sans-serif;overflow-wrap:anywhere"><h2>🧪 DEMO: solo test, rimuovere in produzione</h2>';
foreach (['cifrati' => '🔐 Dati cifrati (arrivati)', 'chiaro' => '🔓 Dati decifrati (in chiaro)'] as $k => $titolo) {
    echo "<h3>$titolo</h3><ul>";
    $files = $k === 'cifrati'
        ? (glob($dir[$k] . '/*.bin') ?: [])
        : array_values(array_filter(glob($dir[$k] . '/*') ?: [], static fn($f) => is_file($f) && !preg_match('/\.(stato|parziale)$/', $f)));
    foreach ($files as $f) {
        $b = basename($f);
        $vista = preg_replace('/^[0-9a-f]{16}__/', '', $b);
        echo '<li><a href="?t=' . $k . '&amp;f=' . rawurlencode($b) . '">' . htmlspecialchars($vista)
            . '</a> (' . filesize($f) . ' byte)</li>';
    }
    echo '</ul>';
}
