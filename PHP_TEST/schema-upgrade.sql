-- Gateway a blocchi: i file stanno su disco, nel database resta il riferimento
ALTER TABLE moduli_amministrativi
  MODIFY allegato_binario LONGBLOB NULL,
  ADD percorso_allegato VARCHAR(255) NULL,
  ADD dimensione BIGINT UNSIGNED NULL,
  ADD sha256 CHAR(64) NULL;
