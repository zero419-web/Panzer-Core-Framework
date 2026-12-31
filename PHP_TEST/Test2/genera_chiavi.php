<?php
// Da eseguire UNA volta su un computer dell'Ente, NON sul server.  Uso: php genera_chiavi.php
declare(strict_types=1);

$pair = sodium_crypto_box_keypair();
umask(0077);
$f = @fopen('ente_privata.key', 'x'); // non sovrascrive una chiave esistente
if ($f === false) {
    exit("ente_privata.key esiste già: non la tocco.\n");
}
fwrite($f, base64_encode($pair));
fclose($f);
echo "Chiave privata salvata in ente_privata.key (tenerla offline, con una copia di riserva).\n";
echo "Sul server impostare:\nPANZER_PUBKEY=" . base64_encode(sodium_crypto_box_publickey($pair)) . "\n";
sodium_memzero($pair);
