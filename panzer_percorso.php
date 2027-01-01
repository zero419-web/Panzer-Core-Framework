<?php
/**
 * Decide DOVE salvare i dati ricevuti: sempre fuori dalla parte pubblica del server.
 * Va tenuto nella cartella principale del progetto (il suo nome diventa il nome di default).
 *
 * XAMPP: C:\xampp\htdocs\NomeProgetto  ->  C:\xampp\panzer_data\NomeProgetto
 */
declare(strict_types=1);

/** Valori facoltativi di panzer.config.php ('nome', 'percorso', 'chiave_pubblica'). */
function panzerConfig(string $chiave): string
{
    static $config = null;
    if ($config === null) {
        $file = __DIR__ . '/panzer.config.php';
        $config = is_file($file) ? (array) require $file : [];
    }
    return trim((string) ($config[$chiave] ?? ''));
}

/** Percorso con "/" e senza "/" finale; risolve i collegamenti della parte che esiste già. */
function panzerNormalizza(string $percorso): string
{
    $testa = rtrim(str_replace('\\', '/', $percorso), '/');
    $coda = '';
    while ($testa !== '' && !file_exists($testa) && str_contains($testa, '/')) {
        $coda = '/' . basename($testa) . $coda;
        $testa = substr($testa, 0, (int) strrpos($testa, '/'));
    }
    $vero = $testa === '' ? false : realpath($testa);
    return rtrim(str_replace('\\', '/', $vero === false ? $testa : $vero), '/') . $coda;
}

function panzerDentro(string $percorso, string $cartella): bool
{
    // confronto senza maiuscole: su Windows HTDOCS e htdocs sono la stessa cartella
    return str_starts_with(strtolower($percorso) . '/', strtolower($cartella) . '/');
}

/** Cartella radice dei dati. Se non è al sicuro lancia un errore e non si salva nulla. */
function panzerRadice(): string
{
    $webroot = panzerNormalizza((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''));
    if ($webroot === '') {
        throw new RuntimeException('Webroot sconosciuta');
    }
    // Se il sito punta a una sottocartella di htdocs (virtual host), pubblico è tutto htdocs
    if (preg_match('~^(.*?/htdocs)(/|$)~i', $webroot, $m)) {
        $webroot = $m[1];
    }

    $scelto = (string) getenv('PANZER_STORAGE') ?: panzerConfig('percorso');
    if ($scelto === '') {
        $nome = panzerConfig('nome') ?: basename(__DIR__);
        $nome = trim((string) preg_replace('/[^\p{L}\p{N}._ -]/u', '_', $nome), ' .');
        $scelto = dirname($webroot) . '/panzer_data/' . ($nome ?: 'progetto');
    }
    if (!preg_match('~^([A-Za-z]:)?[\\\\/]~', $scelto) || preg_match('~(^|[\\\\/])\.\.([\\\\/]|$)~', $scelto)) {
        throw new RuntimeException('Il percorso dei dati deve essere assoluto e senza ".."');
    }

    $radice = panzerNormalizza($scelto);
    if (panzerDentro($radice, $webroot) || panzerDentro($radice, panzerNormalizza(__DIR__))) {
        throw new RuntimeException("Cartella dati dentro la parte pubblica: $radice");
    }
    return $radice;
}

/** Crea (se manca) e restituisce una sottocartella dei dati. */
function panzerCartella(string $sub): string
{
    $radice = panzerRadice();
    $dir = $radice . '/' . $sub;
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        throw new RuntimeException("Impossibile creare $dir");
    }
    // seconda barriera, nel caso Apache venisse configurato per servire questa cartella
    if (!is_file("$radice/.htaccess")) {
        file_put_contents("$radice/.htaccess", "Require all denied\n");
    }
    return $dir;
}
