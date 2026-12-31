<?php
// Da usare sul computer dell'Ente.
//   php decifra.php ente_privata.key file.bin uscita        (allegato)
//   php decifra.php ente_privata.key meta.json uscita.json  (colonna json_strutturato)
declare(strict_types=1);

function stop(string $why, ?string $partial = null): never
{
    if ($partial !== null) {
        @unlink($partial);
    }
    fwrite(STDERR, "ERRORE: $why\n");
    exit(1);
}

if ($argc !== 4) {
    stop('uso: php decifra.php chiave_privata ingresso uscita');
}
[, $keyFile, $inFile, $outFile] = $argv;
$pair = base64_decode(trim((string) file_get_contents($keyFile)), true);
if ($pair === false || strlen($pair) !== SODIUM_CRYPTO_BOX_KEYPAIRBYTES) {
    stop('chiave privata non valida');
}
umask(0077);
$out = @fopen($outFile, 'x');
if ($out === false) {
    stop('il file di uscita esiste già o non è scrivibile');
}
$in = fopen($inFile, 'rb') ?: stop('file di ingresso non leggibile', $outFile);

if (fread($in, 1) === '{') { // metadati
    rewind($in);
    $box = json_decode((string) stream_get_contents($in), true)['cifrato'] ?? '';
    $plain = sodium_crypto_box_seal_open((string) base64_decode($box), $pair);
    if ($plain === false) {
        stop('chiave sbagliata o dati alterati', $outFile);
    }
    fwrite($out, $plain);
    sodium_memzero($plain);
} else { // allegato: una sequenza di record
    rewind($in);
    $seq = 0;
    $last = false;
    while (($head = (string) fread($in, 4)) !== '') {
        $len = strlen($head) === 4 ? unpack('N', $head)[1] : 0;
        if ($last || $len < 1 || $len > 9 * 1024 * 1024) {
            stop('file alterato', $outFile);
        }
        $clear = sodium_crypto_box_seal_open((string) stream_get_contents($in, $len), $pair);
        if ($clear === false || unpack('N', $clear)[1] !== $seq++) {
            stop('chiave sbagliata, file alterato o blocchi fuori ordine', $outFile);
        }
        $last = $clear[4] === "\1";
        fwrite($out, substr($clear, 5));
        sodium_memzero($clear);
    }
    if (!$last) {
        stop('file incompleto', $outFile);
    }
}
sodium_memzero($pair);
echo "Decifrato in $outFile\n";
