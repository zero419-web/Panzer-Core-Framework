<?php
// DEMO DIDATTICA: simula il percorso di un pacchetto cifrato. Solo dati finti.
// Non usa i file di Panzer Core e non sostituisce il gateway: non metterla in produzione.
header('Content-Type: text/html; charset=utf-8');

$casi = ['ok' => '✅ Pacchetto integro', 'manomesso' => '✂️ Pacchetto manomesso',
         'chiave' => '🔑 Chiave sbagliata', 'id' => '🆔 ID invio cambiato'];
$caso = $_GET['caso'] ?? 'ok';
if (!is_string($caso) || !isset($casi[$caso])) $caso = 'ok';

$dati = ['modulo' => 'Richiesta di prova', 'nome' => 'Mario Esempio', 'nota' => 'Dati inventati'];

// 1. Lato client (qui simulato): cifratura AES-256-GCM, con l'ID invio autenticato (AAD)
$chiave = random_bytes(32);
$iv     = random_bytes(12);
$id     = 'INVIO-' . bin2hex(random_bytes(4));
$tag    = '';
$cifrato = openssl_encrypt(json_encode($dati), 'aes-256-gcm', $chiave, OPENSSL_RAW_DATA, $iv, $tag, $id);

// Guasto simulato
if ($caso === 'manomesso') $cifrato[0] = $cifrato[0] ^ "\x01";
$chiaveServer = $caso === 'chiave' ? random_bytes(32) : $chiave;
$idServer     = $caso === 'id' ? $id . '-X' : $id;

// 2. Lato server: verifica e decifratura
$chiaro = openssl_decrypt($cifrato, 'aes-256-gcm', $chiaveServer, OPENSSL_RAW_DATA, $iv, $tag, $idServer);

function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
?>
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Demo: come arrivano i dati</title>
<style>
:root{--bg:#eef1f4;--card:#fff;--ink:#17222e;--line:#c5ced8;--ok:#17663a;--no:#a3261b;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#121a23;--card:#1b2632;--ink:#e6edf3;--line:#34465a;--ok:#6fd598;--no:#ff9388;color-scheme:dark}}
body{margin:0;padding:16px;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:640px;margin:auto}
nav{display:flex;flex-wrap:wrap;gap:8px}
nav a{padding:8px 12px;border:1px solid var(--line);border-radius:6px;color:inherit;text-decoration:none;background:var(--card)}
nav a[aria-current]{border:2px solid var(--ink);font-weight:700}
section{background:var(--card);border-left:4px solid var(--line);padding:4px 16px 12px;margin-top:16px}
pre{white-space:pre-wrap;word-break:break-all;font-size:13px}
.ok{border-color:var(--ok)}.ok h2{color:var(--ok)}
.no{border-color:var(--no)}.no h2{color:var(--no)}
dt{font-weight:700}dd{margin:0 0 8px}
</style>
</head>
<body>
<main>
<h1>📦 Come arrivano i dati</h1>
<p>Scegli una situazione e guarda cosa fa il server.</p>
<nav>
<?php foreach ($casi as $k => $nome): ?>
  <a href="?caso=<?= h($k) ?>"<?= $k === $caso ? ' aria-current="page"' : '' ?>><?= h($nome) ?></a>
<?php endforeach; ?>
</nav>

<section>
<h2>1. 📨 Cosa riceve il server</h2>
<pre><?= h(json_encode(['id' => $idServer, 'iv' => base64_encode($iv),
    'tag' => base64_encode($tag), 'dati' => base64_encode($cifrato)], JSON_PRETTY_PRINT)) ?></pre>
</section>

<?php if ($chiaro !== false): ?>
<section class="ok">
<h2>2. ✅ Verifica superata</h2>
<p>Contenuto, chiave e ID corrispondono.</p>
</section>
<section class="ok">
<h2>3. 🔓 Dati decifrati</h2>
<dl>
<?php foreach (json_decode($chiaro, true) as $k => $v): ?>
  <dt><?= h($k) ?></dt><dd><?= h($v) ?></dd>
<?php endforeach; ?>
</dl>
</section>
<?php else: ?>
<section class="no">
<h2>2. ⛔ Pacchetto rifiutato</h2>
<p>La verifica GCM è fallita: nessun dato viene letto né inoltrato.</p>
</section>
<?php endif; ?>
<p>⚠️ Simulazione: chiave generata al momento, nessun token, nessun salvataggio.</p>
</main>
</body>
</html>
