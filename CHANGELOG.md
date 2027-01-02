## 📜 Changelog & Storico Versioni

<details>
<summary><strong>⚙️🪖 Espandi Changelog <br> CORE PANZER ( <code>v7.6+ → v8.1.1+</code> )</strong></summary>

<br>

<details>
<summary><strong>🪖 NOVITÀ v8.1.1+ (<code>⏳ Blocchi PIN</code>, <code>🔐 Sessione non esportabile</code>, <code>🗄️ Cache v8.1.1</code>)</strong></summary>

- 🛟 **Affidabilità (da verificare su browser reale):**
  - HTML/JS del Magazzino richiesti prima al server; la cache se la rete non risponde.
  - `smartDownload`: un file del core non viene più cancellato prima del download della nuova versione.
  - Aggiunto `Content-Security-Policy-Report-Only`: segnala, non blocca.

- 🔗 **`app.js` / `SDK.js` allineati:** messaggi di wipe a 6 tentativi; con più cache presenti viene letta per prima la versione più recente.

- ⏳🔢 **PIN: 6 errori con attese crescenti:** 1, 5, 15, 30 e 60 minuti; al 6° wipe completo, Magazzino compreso. Vale per sblocco, cambio PIN e registrazione passkey.

- 🗄️♻️ **Cache `v8.1.1`:** `legacyCacheNames` / `legacyUserCacheNames` migrano da `v8.1.0` e `v8.0.3`; nuovo contrassegno `bunker_v811_migrated`.

- 🔐🔑 **Sessione non esportabile in `sessionKeyStore` (`CryptoKey` diretta in `session_wrapped_key`):** <br> `sessionKeyStore` salva ora direttamente la `CryptoKey` **non esportabile** (`extractable: false`) in `{ key, createdAt, expiresAt }` sotto il nome `session_wrapped_key`, al posto della coppia precedente.
  - `set`: salva `{ key, createdAt, expiresAt }` in `session_wrapped_key` ed elimina il vecchio record `session_wrap_key`.
  - `get`: restituisce `rec.key`; se trova un record legacy senza `key`, lo cancella e restituisce `null`.
  - `clear`, il calcolo del tempo residuo e le chiamate esterne a `set` restano invariati (così come PIN, passkey WebAuthn/PRF e scadenza).

   - ℹ️ **Perché è stato fatto:** impedisce a un eventuale XSS di copiare o estrarre la Master Key da `sessionKeyStore`, riducendo la superficie d’esposizione senza alterare i flussi di sblocco e scadenza.

- 🛡️🧩 **CSP stretta anti-XSS sulle pagine generate dal SW (`generateUnlockPage`, `generateErrorPage`):** <br> Rimosso `style-src 'unsafe-inline'` / `script-src 'unsafe-inline'`. Entrambe le pagine usano un **nonce crittografico monouso** su `<style>` e `<script>` (`script-src 'nonce-…'` + `style-src 'nonce-…'`), con `default-src 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`.
  - Pagina 503: colori CSS ri-validati in interpolazione (`safeCssColor`); `src` logo sanitizzato; script e stili solo con nonce.
  - Pagina sblocco caveau: `#form{display:none}` nel CSS nonced al posto di `style="display:none"` (bloccato dalla CSP); lo script esistente continua a rivelare il form con `form.style.display = 'block'` (consentito a runtime).
  - Header aggiuntivi sulle Response generate: `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy` restrittiva (geolocation/microphone/camera/payment/usb disabilitati).

   - ℹ️ **Perché è stato fatto:** riduce la superficie XSS sulle uniche HTML prodotte dal Service Worker senza cambiare flussi IPC, vault, temi UI né contratto con SDK/`app.js`.

   - ♻️ **Retrocompatibilità:** namespace cache, migrazione bunker, PIN/PRF e IPC invariati (resta `v8.1.1` / `bunker_v811_migrated`).

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v8.1.0+ (<code>♻️ Migrazione Bunker</code>, <code>🧾 IPC schema + unlock gate</code>, <code>🔗🔐 AAD path/Content-Type</code>)</strong></summary>

- 🏷️🗄️ **Nuovi nomi cache (`CONFIG.cacheName` / `userCacheName`):** <br> Bunker e Magazzino passano a `PA_PANZER_ENGINE_v8.1.0` e `user_PA_PANZER_ENGINE_v8.1.0`. I precedenti `…_v8.0.3` restano in `legacyCacheName` / `legacyUserCacheName` solo per la migrazione una tantum.

   - ℹ️ **Perché è stato fatto:** separa nettamente il perimetro cache della build corrente da quello legacy, evitando collisioni di watchdog e di TTL sul Magazzino.

<br>

- ♻️🔐 **Migrazione Bunker one-shot (`migrateBunker`, flag IndexedDB `bunker_v81_migrated`):** <br> A caveau aperto (Master Key in RAM) sposta le sole entry cifrate (`X-PWA-Encrypted: true`) dalla cache legacy al Bunker 8.1, risigillandole se necessario; ignora i plaintext; non lascia la cache vecchia vuota a metà (il watchdog SDK la scambierebbe per un wipe). Il flag in `PWA_Vault` / store `keys` evita re-import se una cache legacy ricompare. Su spazio esaurito la migrazione resta incompleta e riproverà al prossimo sblocco/fetch. In migrazione le voci non ancora sigillate con AAD vengono ri-cifrate con `bunkerAad`.

   - ℹ️ **Perché è stato fatto:** consente l’aggiornamento in-place degli Enti già su v8.0.3 senza riscaricare l’intero manifesto né perdere il Bunker offline.

<br>

- 📦🔓 **Migrazione Magazzino (`moveUserCache`):** <br> Sposta le entry del Magazzino in chiaro dalla cache user legacy a `user_PA_PANZER_ENGINE_v8.1.0` e rimuove la cache precedente, anche a caveau chiuso.

   - ℹ️ **Perché è stato fatto:** allinea il Magazzino allo stesso schema di versione del Bunker senza richiedere sblocco PIN.

<br>

- 🧾🛡️ **IPC: validazione schema oltre all’origine (`validateIpcSchema`, `isValidIpcEvent`):** <br> Oltre a origin guard e whitelist `ALLOWED_IPC_TYPES`, ogni messaggio è controllato campo-per-campo (tipi, lunghezze massime buffer PIN/PRF, presenza di `requestId`, forma di `OUTBOX_*`, `SET_UI_THEME`, `INIT_DB`, ecc.). Payload fuori schema → rifiuto con `rejectIpc` e bonifica dei buffer sensibili ricevuti.

   - ℹ️ **Perché è stato fatto:** un client same-origin compromesso non può più inviare comandi “validi di nome” ma con campi anomali o buffer illimitati.

<br>

- 🔓🚫 **IPC: caveau sbloccato obbligatorio (`IPC_REQUIRES_UNLOCK`):** <br> `INIT_DB`, `SET_UI_THEME`, `OUTBOX_ENQUEUE`, `OUTBOX_FLUSH` e `OUTBOX_LIST` sono rifiutati se la Master Key non è in RAM. Per la coda outbox il vincolo non resta più solo in fase di accodamento: vale su tutta la famiglia `OUTBOX_*`.

   - ℹ️ **Perché è stato fatto:** evita sync, cambio tema SW e operazioni di coda a caveau chiuso, riducendo superficie d’abuso con worker ancora attivo.

<br>

- 🔗🔐 **Bunker AAD su percorso e Content-Type (`bunkerAad`, `encryptBlob` / `decryptCached`, `X-PWA-AAD: 1`):** <br> `encryptBlob` accetta `additionalData`; le voci nuove del Bunker sono cifrate AES-GCM con AAD `["bunker:v1", pathname, contentType]` e marcate `X-PWA-AAD: 1`. In lettura `decryptCached` ricostruisce lo stesso AAD da URL e header: uno scambio di ciphertext tra URL (o un Content-Type alterato) fa fallire GCM. `isSealed` / `matchSealed` trattano come valide solo le voci cifrate **e** legate al percorso; le altre vengono rimosse.

   - ℹ️ **Perché è stato fatto:** senza AAD un attaccante con accesso alla Cache Storage poteva spostare un blob cifrato su un’altra chiave URL e farlo servire al posto del documento legittimo.

<br>

- ♻️ **Rispetto a v8.0.3+:** <br> Smart Upload / outbox, forensics DNA e vault PIN/PRF restano sul contratto precedente. Cambiano namespace cache, migrazione automatica, **hardening IPC (schema + unlock gate)** e **binding crittografico path/MIME del Bunker**.

- 🧪 **Stato dei test:** <br> Percorsi presenti nel Core (`ServiceWorker.js`); migrazione e decifratura AAD vanno verificati su browser reale con Bunker già popolato in v8.0.3.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v8.0.3+ / Smart Upload 1 GB (<code>🧩 Blocchi da 8 MB</code>, Ripresa, Chiave di Coda & Gateway a Blocchi)</strong></summary>

- 🧩📤 **Invio a blocchi fino a 1 GB (`outbox.maxBytes`, `singleBytes`, `chunkBytes`):** <br> Il tetto per file passa da 50 MB a 1 GB. Fino a 50 MB l’invio resta in un blocco unico; oltre, il file viene cifrato e spedito a blocchi da 8 MB con `X-PWA-Rev`, `X-PWA-Chunk-Index` e `X-PWA-Chunk-Total`. Ogni blocco è autenticato (AAD `uploadId|rev|indice|totale`) e confermato con `X-PWA-Ack: uploadId:indice`. Per i file grandi la pagina deve passare `blob` in `OUTBOX_ENQUEUE`, non un `ArrayBuffer`.

   - ℹ️ **Perché è stato fatto:** un file da 1 GB non può essere caricato intero in RAM né spedito in un’unica richiesta.

<br>

- ⏯️ **Ripresa dal blocco interrotto:** <br> Il SW salva l’indice del prossimo blocco. Dopo un errore di rete o un riavvio del worker riparte da lì; con risposta `409` (il gateway non ha i blocchi precedenti) riparte da zero.

   - ℹ️ **Perché è stato fatto:** evita di rispedire centinaia di MB per un’interruzione a metà.

<br>

- 🔑🗄️ **Chiave dedicata alla coda e invio a caveau chiuso:** <br> La coda è cifrata con una `CryptoKey` AES-GCM non esportabile, distinta dalla Master Key e salvata in `PANZER_Outbox`. Sostituisce il lasciapassare in RAM: non c’è più la scadenza di un’ora e l’invio riprende anche dopo il riavvio del worker. I record della versione precedente vengono convertiti al primo sblocco. `Destroy_ALL_Caches` ora cancella chiave e coda.

   - ℹ️ **Perché è stato fatto:** con il lasciapassare in RAM la coda si fermava dopo un’ora o al riavvio del worker, mentre il requisito è svuotarla anche a caveau chiuso.
   - ⚠️ **Compromesso:** finché ci sono invii in attesa, codice malevolo sullo stesso sito potrebbe usare la chiave salvata per leggerli. La Master Key non viene salvata.

<br>

- 📡🔁 **Ritento (`retryMs`, `periodicsync`):** <br> Finché la coda non è vuota il SW ritenta ogni 10 minuti mentre è attivo e registra Background e Periodic Sync dove disponibili. La pagina deve inviare `OUTBOX_FLUSH` ogni 10 minuti (`outbox-retry.js`). Ad app chiusa la frequenza dipende dal browser.

   - ℹ️ **Perché è stato fatto:** il browser può spegnere il Service Worker, quindi il solo timer interno non basta.

<br>

- 🏛️📥 **Gateway a blocchi (`secure_receiver.php`):** <br> Ricompone i blocchi, verifica l’AAD, restituisce `X-PWA-Ack`, risponde `409` se mancano blocchi e non inserisce doppioni se una conferma va persa. Gli allegati vanno su disco fuori dalla webroot; nel database restano percorso, dimensione e SHA-256 (`schema-upgrade.sql`). Richiede PHP 8.1. L’autenticazione dell’Ente va ancora inserita.

   - ℹ️ **Perché è stato fatto:** l’esempio PHP del Cap. 7 non usa l’AAD né manda la ricevuta, e tiene l’intero allegato in RAM e nel database.

<br>

- ♻️ **Rispetto alla voce v8.0.3+ precedente:** <br> Lasciapassare in RAM (`grant`) rimosso. `secure_receiver.php` scrive direttamente su database e disco e **non** consegna ad `api/index.php` come `api/gateway.php`: prima del deploy va scelto quale dei due usare, perché `api/gateway.php` non è stato adattato ai blocchi.

- 🧪 **Stato dei test:** <br> Service Worker provato in Node con dati casuali fino a 1 GB, gateway simulato e stato del caveau pilotato dal test. **Gateway PHP mai eseguito; prova su browser reale e sblocco PIN/passkey ancora da fare.**

<br>
<summary><strong>🪖 NOVITÀ v8.0.3+ (<code>🤝🔐 Handshake Smart Upload attivo</code>, Gateway PHP, Lasciapassare RAM & Coda a Caveau Chiuso)</strong></summary>

- 🤝🔐 **Handshake e trans-cifratura attivati (`CONFIG.outbox.handshake: true`, `sendSecure`):** <br> Ogni record della coda viene spedito con chiave di sessione effimera: `POST api/crypto-handshake` → ricifratura AES-GCM → `POST api/secure-upload` con `X-PWA-Transfer-Token`. L’ID dell’invio è autenticato nel tag GCM (AAD), token e chiave ricevuti vengono validati nel formato e i redirect sono rifiutati.

   - ℹ️ **Perché è stato fatto:** allinea il Service Worker al flusso del Cap. 7. L’handshake è uno strato aggiuntivo dentro HTTPS: non protegge se HTTPS è compromesso.

<br>

- 🧾✅ **Cancellazione solo con ricevuta del gateway (`X-PWA-Ack`):** <br> Il record viene rimosso dalla coda soltanto se la risposta è positiva e riporta l’ID dell’invio. Un 200 generico (proxy, captive portal, pagina di errore) non basta.

   - ℹ️ **Perché è stato fatto:** evita di perdere verbali per una falsa conferma.

<br>

- 🏛️🌉 **Gateway server (`api/gateway.php`):** <br> Token monouso con scadenza casuale di 300–420 s, consumato prima della decifratura, e consegna ad `api/index.php` nello stesso formato dell’invio diretto. Richiede PHP 8 con cURL, le regole di instradamento e `UPSTREAM_URL` impostato.

   - ℹ️ **Perché è stato fatto:** attiva il protocollo senza riscrivere la logica di ricezione esistente.

<br>

- 🔑⏳ **Lasciapassare in RAM e invio a caveau chiuso (`grant`, `arm`, `forget`):** <br> A caveau aperto il SW racchiude la `CryptoKey` non esportabile in una funzione che apre solo i record della coda. Il riferimento viene eliminato a coda vuota, dopo un’ora dall’ultimo rinnovo (controllo al primo utilizzo) o con `Destroy_ALL_Caches`. Prima di `LOCK_VAULT` il lasciapassare viene preparato.

   - ℹ️ **Perché è stato fatto:** permette di svuotare la coda dopo il blocco del caveau.
   - ⚠️ **Compromesso:** finché la coda non è vuota la chiave resta raggiungibile in RAM dal lasciapassare; JavaScript non consente di sovrascriverla.

<br>

- 📡🔁 **Requisito lato pagina (ritentativo):** <br> Per ritentare con l’app aperta la pagina deve inviare periodicamente `OUTBOX_FLUSH` (es. ogni 20 secondi). Se il browser ferma il SW, il lasciapassare si perde: i record restano in `PANZER_Outbox` e ripartono al prossimo sblocco.

<br>

- ♻️ **Rispetto alla voce v8.0.0+:** <br> Nel SW attuale la coda sta nell’IndexedDB `PANZER_Outbox`, cifrata con la Master Key. L’invio a caveau chiuso usa il lasciapassare in RAM e non una chiave di upload salvata con TTL di 12 ore.

- 🧪 **Stato dei test:** <br> Sintassi JavaScript verificata e coda provata con simulazioni. **Gateway PHP e prova su browser reale ancora da eseguire.**

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v8.0.0+ (<code>📤🔐 Smart Upload / RET_DB</code>, Chiave Effimera Upload, Coda Zero-Trust anche a Caveau Chiuso)</strong></summary>

- 📤🔐 **Smart Upload nel Service Worker (`PANZER_FETCH_LAYER`, `PANZER_CRYPTO_TRANSFER`, `PANZER_SYNC_LAYER`):** <br> Integrato il ciclo completo di intercettazione POST moduli, messa in coda nel Bunker, trans-cifratura volatile e spedizione verso il gateway PA. Path intercettati: `/api/submit-modulo`, `/api/secure-submit`, path che terminano con `submit-modulo`, `__panzer_smart_upload`. Il payload viene impacchettato, cifrato e stivato in cache con header `X-PWA-LOCKED-UPLOAD: TRUE` e `X-PWA-UPLOAD-KEY: EPHEMERAL`. Se la rete è disponibile si tenta l’invio immediato; altrimenti risposta **202 `OFFLINE_QUEUED`** e registrazione Background Sync (`RET_DB_UPLOAD`).

   - ℹ️ **Perché è stato fatto:** consente ai moduli amministrativi e agli allegati di sopravvivere a offline, interruzioni di rete e riavvii SW senza lasciare plaintext sul dispositivo e senza dipendere da un invio “fire-and-forget” del solo frontend.

<br>

- 🔑⏳ **Chiave di sessione temporanea upload (`uploadEphemeralKey`, `ensureUploadEphemeralKey`, `encryptBlobWithKey`):** <br> I record della coda Smart Upload sono cifrati con una **CryptoKey AES-GCM 256-bit non estraibile** dedicata all’upload, **indipendente dalla Master Key del caveau**. La chiave vive in RAM e, per sopravvivere al restart dello SW, il material grezzo è ripristinabile da IndexedDB (`upload_ephemeral_raw` / `upload_ephemeral_meta`) con TTL di **12 ore**. Decrittazione della coda tramite `decryptBlob(..., ephKey)` con fallback legacy sulla Master Key se presente.

   - ℹ️ **Perché è stato fatto:** permette di continuare a svuotare la coda anche a **caveau chiuso** (PIN non inserito / sessione vault locked), come richiesto per scenari smartphone e background, senza esporre la Master Key e senza bloccare l’operatore in attesa dello sblocco.

<br>

- 🤝🔄 **Trans-cifratura e invio Zero-Trust (`PANZER_CRYPTO_TRANSFER.transCrittaESpedisci`):** <br> Handshake `POST …/api/crypto-handshake` → import della session key server (effimera) → decrittazione record coda → ricifratura AES-GCM con IV di sessione → `POST …/api/secure-upload` con header `X-PWA-Transfer-Token`. Bonifica RAM sistematica (`.fill(0)`) su plaintext, buffer di sessione e material chiave nel `finally`. Anti-profiling con `injectTimingNoise` / `waitTillIdle` allineati al Core.

   - ℹ️ **Perché è stato fatto:** nessun pacchetto lascia la PWA con le chiavi locali persistite; il server riceve solo ciphertext legato al token monouso di handshake, in linea con Privacy by Design e rotazione chiavi volatile del Cap. 7.

<br>

- 🗑️✅ **Cancellazione solo su HTTP 200 — retry resiliente:** <br> `cache.delete(vaultUrl)` avviene **esclusivamente** se il gateway risponde **200 OK**. Su offline, timeout, **404**, 4xx/5xx o fallimento handshake il record **resta in coda**. `PANZER_SYNC_LAYER.performUploadSync` scansiona tutte le entry `X-PWA-LOCKED-UPLOAD`, rispetta `getNetworkProfile().limit` per la concorrenza, non abortisce la coda su profilo Low/Verylow e ri-registra `sync` (`RET_DB_UPLOAD`) se restano residui. Trigger automatici: evento `sync`, evento `online`, sblocco PIN riuscito.

   - ℹ️ **Perché è stato fatto:** evita perdita moduli su errori transitori del server o della rete; l’operatore non deve ripetere l’invio manuale e la PA non riceve duplicati “fantasma” cancellati troppo presto lato client.

<br>

- 📡📢 **Telemetria progresso (`UPLOAD_PROGRESS`):** <br> A ogni invio confermato il SW notifica i client visibili con `postMessage({ type: 'UPLOAD_PROGRESS', sent, total, vaultUrl })` per aggiornare UI/progress bar senza polling invasivo.

   - ℹ️ **Perché è stato fatto:** rende osservabile lo svuotamento della coda su device mobili e desktop durante Smart Upload in background.

<br>

- ♻️ **Retrocompatibilità:** <br> Bunker download, vault PIN/PRF, Magazzino, forensics DNA e IPC esistenti **non modificati** nel contratto. Smart Upload è un percorso additivo sul `fetch` POST e sugli eventi `sync`/`online`. Endpoint server attesi (lato Ente): `api/crypto-handshake`, `api/secure-upload` come da specifica Cap. 7. Cache name invariata rispetto a v7.9.66 (`PA_PANZER_ENGINE_v7.9.66` / `user_PA_PANZER_ENGINE_v7.9.66`) salvo eventuale riallineamento deploy Ente.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.66+ / Magazzino (<code>📦🔓 userCacheEnabled</code>, <code>userCacheTTL</code>, Hash contestuale & TTL effettivo)</strong></summary>

- 📦🔓 **Flag Magazzino `CONFIG.userCacheEnabled` (default `true`):** <br> Interruttore esplicito sul Magazzino in chiaro. Con `false` il Service Worker opera in modalità **solo Bunker**: nessuna lettura/match/scrittura su `userCache`, nessuna recovery varianti da Magazzino; a `activate` e a ogni passata TTL viene eseguito il wipe completo delle entry residue. Retrocompatibile: default attivo come nelle build precedenti.

   - ℹ️ **Perché è stato fatto:** consente deploy PA che vogliono memorizzare esclusivamente asset cifrati nel Bunker, senza Magazzino offline in chiaro, senza fork del Core.

<br>

- 🗓️ **TTL Magazzino effettivo (`userCacheTTL`, default 7 giorni) + throttle `userCacheTTLCheckIntervalMs`:** <br> La purga non dipende più solo dall’evento `activate`. `cleanUserCache` viene invocata anche:
  - su ogni `fetch` tramite `maybeCleanUserCache()` con **throttle** (default **1 ora**, configurabile con `userCacheTTLCheckIntervalMs`; `0` = check a ogni fetch, utile in test);
  - subito dopo sblocco PIN / Passkey (`maybeCleanUserCache(true)`);
  - in `activate` (come prima), con wipe totale se `userCacheEnabled === false`.
  <br> Criteri di cancellazione: entry con `X-PWA-Date` oltre `userCacheTTL` giorni; entry legacy **senza** `X-PWA-Date` e **senza** `X-PWA-Hash` (purge cautelativa). Entry con hash valido ma senza data restano.

   - ℹ️ **Perché è stato fatto:** in produzione un SW già attivo non riceve `activate` al semplice avanzamento dell’orologio o al passare dei giorni; il TTL risultava “muto”. Ora la scadenza è operativa anche senza update del worker.

<br>

- 🧬 **Hash contestuale Magazzino — verifica sempre indipendente dal vault:** <br> In `servePlainFromUserCache` e nel recovery varianti, se è presente `X-PWA-Hash` la verifica `getHash(..., mode: 'verify')` avviene **anche a caveau chiuso** (l’impronta non richiede la Master Key). Se l’hash non torna → delete + 404. Se manca l’hash (entry legacy) → DNA check `isValidBlob` come fallback. Scrittura invariata: in `processAndStoreFetchedResponse` si continua a firmare con path, MIME, `X-PWA-Date`, `Last-Modified`.

   - ℹ️ **Perché è stato fatto:** prima, a vault locked, si saltava l’hash e si usava solo il DNA check, più debole contro manomissioni del Magazzino offline. Nessuna rottura delle entry già firmate con la stessa pipeline.

<br>

- ♻️ **Retrocompatibilità:** <br> Default `userCacheEnabled: true`, `userCacheTTL: 7`, stessi header (`X-PWA-Date`, `X-PWA-Hash`, `X-PWA-LastMod`). Bunker, vault, IPC e forensics PDF/SVG non modificati. Unica differenza operativa desiderata: TTL che scade davvero e hash verificato anche offline a caveau chiuso.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.66+ (<code>🔬🧬 SW Forensics v5.7, Token-Safe /js, Normalizzazione svg+xml & Override Soglia %PDF-</code>) — UI Theme Runtime, Unlock/Error Page v2.5 & Offline Session UX (<code>UI_THEME</code>, <code>generateUnlockPage</code>, <code>generateErrorPage</code>, <code>SET_UI_THEME</code>)</strong></summary>

- 🎨🔒 **UI Theme Runtime nel Service Worker (`UI_THEME`, `applyUiTheme`, IPC `SET_UI_THEME`):** <br> Introdotto il dizionario runtime `UI_THEME` (`unlock`, `error`, `defPlaceHolderLogo`) applicabile a caldo da payload validato (`applyUiTheme`: solo chiavi note, colori `#hex`/`rgba`, testi sanitizzati senza `<>`). Nuovo comando IPC `SET_UI_THEME` in `ALLOWED_IPC_TYPES` e applicazione anche da `INIT_DB` (`payload.uiTheme` / `defPlaceHolderLogo`). Il percorso placeholder di emergenza può essere sovrascritto da tema (`self.__PANZER_PLACEHOLDER_PATH__`).

   - ℹ️ **Perché è stato fatto:** consente all’Ente di personalizzare testi e colori delle pagine generate dal SW senza modificare il Core Engine, mantenendo un perimetro di input ristretto e anti-injection.

<br>

- 🔐🪖 **Pagina di sblocco `generateUnlockPage` v2.5 — verifica sessione prima del form:** <br> All’apertura mostra solo *「Verifica sessione in corso…」* (form PIN/Passkey nascosto). Interroga `CHECK_VAULT_STATUS` con poll breve; se `unlocked` ricarica subito (`sessionRestored`) senza form disabilitato; se ancora bloccato rivela il form. Testi da `UI_THEME.unlock`. Rafforzato `ensureSessionRestored` (fino a 8 tentativi, backoff) e doppio restore sulle navigazioni HTML early.

   - ℹ️ **Perché è stato fatto:** offline/Android la chiave di sessione può ripristinarsi dopo decine/centinaia di ms; evitare il form “disabilitato” riduce confusione operativa e falsi sblocchi falliti.

<br>

- 🖥️🚨 **Pagina di cortesia `generateErrorPage` v2.5 — tema completo + segnalazione email:** <br> Bordo, heading, testi muted, SVG di emergenza (`svgStroke`), campi e bottone derivati da `UI_THEME.error.colors`/testi. Aggiunta textarea opzionale e pulsante *Invia segnalazione via email* con `mailto` e **nonce monouso** (anti-replay banale lato client). CSP aggiornata con `script-src 'unsafe-inline'` solo per lo script di segnalazione.

   - ℹ️ **Perché è stato fatto:** allinea il fallback 503 al branding PA e offre un canale di segnalazione leggero senza backend dedicato.

<br>

- 🔬🧬 **SW Forensics & DNA Check `v5.7` — Token-Safe `/js` (`isPdfNameToken`, `CONFIG.minSizeMap.pdf.pdfShortPatterns`):** <br> Introdotta la verifica di confine token PDF (`isPdfNameToken`) per i pattern corti configurati in `pdfShortPatterns` (`['/js']`), assicurando che `/js` venga segnalato solo quando compare come nome/token PDF autonomo (evitando falsi positivi su flussi binari decompressi come font o immagini deflate) e mantenendo il rifiuto su `/javascript`, `/launch`, `/submitform`, `/importdata`, `/uricall`, `/encrypt`, `/richmedia` e `/embeddedfile`.

   - ℹ️ **Perché è stato fatto:** elimina i falsi positivi generati da sequenze casuali `js` all'interno di stream binari decompressi senza indebolire il blocco dei riferimenti `/JS` strutturali nel PDF.

<br>

- 🖼️🧩 **Normalizzazione Sottotipo MIME `svg+xml` → `svg` (`isValidBlob`):** <br> Aggiunta la normalizzazione esplicita di `subType === 'svg+xml'` verso la chiave `'svg'` di `CONFIG.minSizeMap.image` prima del calcolo di `minSize`. In precedenza i file serviti con `Content-Type: image/svg+xml` ricadevano su `defaultMin` (`500` byte) anziché sulla soglia dedicata `svg: 100` byte, scartando erroneamente icone e vettori SVG legittimi compatti.

   - ℹ️ **Perché è stato fatto:** evita il falso scarto di asset `image/svg+xml` legittimi di dimensioni comprese tra `100` e `499` byte.

<br>

- 📄🛡️ **Override Soglia Dimensionale su Header `%PDF-` Valido & Fail-Soft Decompressione (`isValidBlob`):** <br> Rafforzata la verifica preliminare nei primi 8 byte quando `blob.size < minSize`: se il file inizia con la firma binaria `%PDF-` (`0x25 0x50 0x44 0x46 0x2D`), l'analisi forense prosegue comunque verso le fasi strutturali anziché bloccare il documento per `Content-Length` o soglia minima; confermata inoltre la gestione fail-soft degli errori di `DecompressionStream` (`rejectOnDecompressFailure: false`) e l'aggiornamento delle cache a `PA_PANZER_ENGINE_v7.9.66` / `user_PA_PANZER_ENGINE_v7.9.66`.

   - ℹ️ **Perché è stato fatto:** impedisce falsi rifiuti su PDF legittimi compatti o con intestazioni `Content-Length` non allineate, mantenendo invariata l'ispezione strutturale e degli stream.

- 🔐🧬 **Hardening `getHash` v2.1 per `userCache` (TTL 7d / configurato, senza IV statico):** <br> Sostituito il blocco `AES-GCM` con IV fisso (`fixedIv`) su `encryptionKey` dentro `getHash` con un separatore di dominio deterministico (`PANZER_USERCACHE_V2|path|type`), composizione canonica prefissata `v2` e normalizzazione (`trim()` / lowercase) di `context` e `expectedHash`, mantenendo intatti firma, verifica a tempo costante, `wipeSensitiveBuffers()` e compatibilità con il TTL di `userCache` (7 giorni o valore configurato) anche a caveau chiuso o dopo riavvio del Service Worker.

   - ℹ️ **Perché è stato fatto:** elimina il pattern di IV statico in audit (CWE-329) e rende la verifica di integrità in `userCache` coerente lungo l'intero ciclo di vita del TTL senza dipendere dalla presenza della Master Key in RAM.


</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.65+ (<code>🧬⏱️ PRF Rate-Limit & Helpers, 🛡️📄 Policy DNA PDF, ✍️ Ramo Firma PAdES/CAdES, 🪳🔬 isValidBlob Auto-Contenuto, 🛡️ Hardening SVG & 🧩 Modularizzazione IPC/Fetch</code>)</strong></summary>

<br>

- 🔬🧬 **`isValidBlob` Completamente Auto-Contenuto & Incapsulato:** <br> Tutte le funzioni helper di analisi forense (`wipeRAM`, `createByteSink`, `createPdfFilterStream`, `scanPdfStreamStreaming`, `validateSvgForensics`, `validateRasterPolyglot`, `validateHeaderMagic`, `validateFooterMagic`, `validatePdfStructure`, `detectPadesMarkers`, `shouldRejectUndecodableStream`, `readStreamFilters`) sono interne a `isValidBlob` con intestazioni JSDoc ed emoji, senza residui sparsi fuori dalla funzione.

   - ℹ️ **Perché è stato fatto:** elimina riferimenti esterni o frammenti sparsi e mantiene l'intera validazione forense incapsulata in un unico perimetro coerente.

<br>

- 🛡️🖼️ **Hardening Completo SVG (`validateSvgForensics`):** <br> Consente gli SVG legittimi (inclusi prologo `<?xml ...?>`, `<!DOCTYPE svg>`, BOM UTF-8, commenti XML, `<defs>`, `<style>` vettoriali e `<use href="#id">` interni, verificando la presenza effettiva di `<svg` e `</svg>`) e blocca byte nulli (`0x00`), entity esterne DOCTYPE/XXE, decodifica multi-passaggio (fino a 3 cicli) contro doppia codifica di entità XML/HTML, tag attivi (`<script>`, `<foreignObject>`, `<embed>`, `<object>`, `<iframe>`, `<link>`, `<meta>`, `<base>`, `<handler>`, `<listener>`), `<use>` esterni o `data:`, vettori CSS pericolosi (`@import`, `expression()`, `-moz-binding`, `behavior:`, `url(javascript:...)`), animazioni SMIL su `href`/`xlink:href` o attributi `on*`, gestori di eventi inline e URI eseguibili.

   - ℹ️ **Perché è stato fatto:** previene vettori XSS, XXE e CSS/SMIL malevoli negli SVG riducendo al minimo i falsi positivi sui file grafici legittimi.

<br>

- 🧩🔒 **Modularizzazione IPC (`message`) e Router `fetch` (`Object.freeze` + JSDoc ed emoji):** <br> Estratti in funzioni dedicate sigillate con `Object.freeze` e documentate con JSDoc ed emoji i gestori IPC (`isValidIpcEvent`, `validateNonTrivialPin`, `handleIpcLockVault`, `handleIpcCheckVaultStatus`, `handleIpcSubmitPin`, `handleIpcChangePin`, `handleIpcGetPrfConfig`, `handleIpcReportPrfFailure`, `handleIpcUnlockPrf`, `handleIpcRegisterPrf`, `runUniversalAssetScanner`, `handleIpcInitDb`, `dispatchIpcCommand`) e le fasi del router `fetch` (`isAllowedFetchRequest`, `handleVaultCloseBeacon`, `handleNonIdempotentRequest`, `processAndStoreFetchedResponse`, `fetchAndRevalidateFromNetwork`, `serveEncryptedFromBunker`, `servePlainFromUserCache`, `resolveImageVariantFallback`, `servePlaceholderFallback`, `handleCriticalFallback`, `routeFetchRequest`).

   - ℹ️ **Perché è stato fatto:** rende più leggibile, manutenibile e protetto da alterazioni a runtime il flusso di messaggistica IPC e di instradamento delle richieste in `ServiceWorker.js`.

<br>

- 🧬⏱️ **Helper PRF centralizzati & anti-hammering (`CONFIG.PRF_MIN_INTERVAL_MS`, `getMaxPrfAttempts`, `getPrfMinIntervalMs`, `touchPrfAttemptGate`):** <br> Introdotti gli helper CONFIG-driven per il limite tentativi Passkey/Biometria (`MAX_PRF_ATTEMPTS`, default **9**, non distruttivo) e l'intervallo minimo tra tentativi (`PRF_MIN_INTERVAL_MS`, default **500 ms**). Il gate `touchPrfAttemptGate` è applicato su `REPORT_PRF_FAILURE` e `UNLOCK_PRF`; `GET_PRF_CONFIG` espone `prfLocked` quando la biometria è sospesa. Tutti i percorsi PRF leggono il tetto via `getMaxPrfAttempts()` evitando literal sparsi.

   - ℹ️ **Perché è stato fatto:** centralizza i limiti PRF sul `CONFIG`, previene spray/doppi conteggi da UI e mantiene la separazione PIN (wipe a 3) vs PRF (solo sospensione).

<br>

- 🛡️📄 **Politica DNA PDF configurabile (`CONFIG.minSizeMap.pdf`):** <br> Aggiunte le leve fail-closed / fail-open con commenti ed emoji:
  - `rejectUndecodableFilters` (default **true**) — filtri non ispezionabili (`/Crypt`, filtro indiretto, predictor su ObjStm, codec sconosciuto);
  - `rejectOnDecompressFailure` (default **false**) — decompressione fallita su filtro noto (riduce FP su mobile/Chromium);
  - `rejectSignedIfUndecodable` (default **false**) — documenti firmati PAdES/CAdES/P7M opachi non bloccati *solo* perché non leggibili;
  - `rejectOnInspectionLimit` (già presente, default **true**) — anti zip-bomb.
  La regola resta **unknown ≠ safe**: i magic number (`%PDF-` / `%%EOF`) provano il contenitore, non l'assenza di payload ostile.

   - ℹ️ **Perché è stato fatto:** rende esplicita e regolabile la decisione forense sugli stream non decompressibili, senza indebolire il rifiuto dei pattern malevoli.

<br>

- ✍️🔏 **Ramo firma digitale funzionante (PAdES / CAdES / P7M):** <br> In FASE 2/3 di `isValidBlob`: rilevamento busta CAdES/P7M (ASN.1 `3082`/`3081`, MIME `pkcs7`/`p7m`/`smime.p7m`), probe PAdES (`/ByteRange` + `/Type /Sig` / SubFilter / `/Contents`), flag `isSignedDocument` / `signatureKind`, eventuale `skipPdfStreamScan` su CAdES puro senza magic PDF se la policy lo consente, e wiring di `shouldRejectUndecodableStream(signed)` sui rami undecodable. I pattern ostili continuano a essere scansionati quando lo stream è leggibile.

   - ℹ️ **Perché è stato fatto:** evita falsi rifiuti su atti firmati opachi della PA e mantiene il controllo policy-driven senza aprire buchi sui PDF non firmati non ispezionabili.

<br>

- 🔑🛡️ **Unificazione lockout PIN in `getStoredKey`:** <br> Il percorso di fallimento PIN in `getStoredKey` usa ora l'unico helper `registerPinFailure` (allineato a `CHANGE_PIN` / `REGISTER_PRF`), eliminando la duplicazione del conteggio e del wipe a 3 tentativi.

   - ℹ️ **Perché è stato fatto:** una sola via di conteggio PIN chiude eventuali divergenze tra entry-point e semplifica l'audit.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.64+ (<code>🪳🔬 SW Forensics v5.6, Hardening Auth/IPC, Race Lock & Bonifica RAM</code>)</strong></summary>

<br>

- 🔬🧬 **SW Forensics & DNA Check `v5.6` (`isValidBlob`, `createPdfFilterStream`, `readStreamFilters`, `scanPdfStreamStreaming`, `performProbe`):** <br> Estesa la decodifica streaming multi-chunk agli stream PDF con catene di filtri ordinate (`ASCIIHexDecode`, `ASCII85Decode`, `RunLengthDecode`, `LZWDecode` con gestione `/EarlyChange`, e `FlateDecode` sia `deflate` che `deflate-raw`), risolvendo alias (`/AHx`, `/A85`, `/LZW`, `/Fl`, `/RL`) e offuscamenti esadecimali (`/#46lateDecode`), con controllo token-safe (`/js`) e `MAX_OUTPUT_BYTES` (`maxDecompressedSize * 4`). Adottata una politica fail-soft per errori transitori di `DecompressionStream` su PDF e per `Content-Length` non allineato quando l'header `%PDF-` è valido (anche nei controlli `SWR_SAVE` e post-decryption nel Bunker), mantenendo il rifiuto su pattern ostili, stream non ispezionabili (`/Encrypt`, filtri indiretti `N G R`, `ObjStm` con `/Predictor > 1`), superamento dei limiti d'ispezione (`rejectOnInspectionLimit: true`), SVG oltre `maxSvgBytes` (`2 MB`) o con pattern pericolosi, e poliglotti raster (testa e coda), senza bypass legati a `Content-Encoding` sulle `Response` di `fetch()`. In `performProbe`, esclusa dalla sonda `HEAD` la root e le estensioni configurate in `CONFIG.minSizeMap.code`.

   - ℹ️ **Perché è stato fatto:** chiude i margini di evasione nei PDF multi-chunk, nei file immagine poliglotti e negli SVG offuscati, riducendo al tempo stesso i falsi scarti su PDF legittimi dovuti a `Content-Length` o decoder di rete/browser.

<br>

- 🔒⚡ **Epoca Atomica di Sync & Serializzazione Critica (`activeSyncId`, `enqueuePinOperation`, `globalPlaceholderPromise`):** <br> Introdotto il contatore d'epoca `activeSyncId` (`mySyncId`) su `INIT_DB` / `performSync` affinché il `finally` di una sincronizzazione precedente o abortita non sovrascriva `isSyncing` o `syncAbortController` di un ciclo subentrato; estesa la coda mutex FIFO `enqueuePinOperation` a `LOCK_VAULT`, `UNLOCK_PRF` e `REGISTER_PRF` per serializzare le mutazioni di stato sul caveau e introdotta la promessa condivisa `globalPlaceholderPromise` per evitare decrittazioni parallele duplicate del placeholder.

   - ℹ️ **Perché è stato fatto:** previene race condition tra richieste concorrenti, sincronizzazioni sovrapposte, sblocchi/blocchi simultanei e decrittazioni duplicate in memoria.

<br>

- 🔑🛡️ **Separazione Errori PIN vs PRF, Hardening `getStoredKey`, `deepVaultValidation` & Lockout Condiviso (`registerPinFailure`, `CHANGE_PIN`, `REGISTER_PRF`, `UNLOCK_PRF`):** <br> Separata in modo esplicito la gestione degli errori tra PIN e PRF (`errorCategory: 'PIN' | 'PRF'`, `wiped`, `attemptsLeft`, `prfAttemptsLeft`) evitando che fallimenti biometrici o errori transitori alterino i contatori o i messaggi del PIN; isolato il flag `pinRejected` in `getStoredKey` affinché errori transitori (I/O o quota IndexedDB) non vengano conteggiati come PIN errati (anti-DoS); unificato il conteggio dei tentativi PIN falliti (`registerPinFailure`) anche su `CHANGE_PIN` e `REGISTER_PRF` e introdotto il blocco anti-sovrascrittura (`ANTI-OVERWRITE`) in `SUBMIT_PIN` (`mode: 'setup'`) se il caveau è già configurato. In `deepVaultValidation`, riattivato il test canarino (`vaultCanaryText`) anche quando `encryptionKey` è già presente in RAM e aggiunto il supporto al record `prf_wrapped_master_key` per evitare falsi wipe su caveau configurati con Passkey/PRF.

   - ℹ️ **Perché è stato fatto:** evita confusione diagnostica tra PIN e biometria, impedisce abusi o falsi azzeramenti su errori tecnici temporanei e chiude vie laterali di brute-force o sovrascrittura del caveau.

<br>

- 🧬🔢 **Contatore Tentativi Passkey / Biometria Separato e Non Distruttivo (`CONFIG.MAX_PRF_ATTEMPTS = 9`, `REPORT_PRF_FAILURE`):** <br> Aggiunto il tracciamento persistente `failed_prf_attempts` (`readPrfFailures`, `registerPrfFailure`, `resetPrfFailures`) e il nuovo comando IPC `REPORT_PRF_FAILURE`: dopo **9** fallimenti biometrici/PRF (es. sensore guasto o authenticator non valido) la via Passkey viene solo **sospesa** richiedendo il PIN—senza mai distruggere il caveau—e viene riabilitata automaticamente al primo sblocco riuscito con PIN, cambio PIN o nuova registrazione PRF.

   - ℹ️ **Perché è stato fatto:** protegge l'utente da perdite accidentali del caveau dovute a malfunzionamenti del sensore o della passkey, mantenendo il PIN come via di recupero sicura.

<br>

- 🛡️🔤 **Validazione Robustezza PIN (`validateNonTrivialPin`), Bonifica RAM & Rafforzamento `CONFIG`:** <br> Introdotta la validazione server-side nel Service Worker (su `setup` e `CHANGE_PIN`) per PIN tra `16` e `32` caratteri con controllo su entropia minima (`>= 2.35`), almeno `6` caratteri distinti, divieto di sequenze monotone ascendenti/discendenti, blocchi ripetuti e dizionario di parole/sequenze banali (`COMMON_WEAK_PATTERNS`). Rafforzata la bonifica RAM con zero-fill `.fill(0)` nel `finally` in `decryptBuffer` e `getHash` (`hashBuffer`, `finalDigestBuf`), azzeramento di `globalPlaceholderBlob` e `globalPlaceholderPromise` su `LOCK_VAULT` e `Destroy_ALL_Caches`, aggiunta di commenti con emoji in `CONFIG` e documentazione JSDoc sulle funzioni. Aggiornato `CONFIG` con `PBKDF2_PIN_Interations: 900000`, `MAX_PRF_ATTEMPTS: 9`, whitelist rigida `userCacheAllowedExt` per il Magazzino in chiaro (escludendo query string, `no-store`, `private` e `Vary: *`) e kill-switch `DEBUG_LOG` che congela `console` (`Object.freeze`) se disattivato.

   - ℹ️ **Perché è stato fatto:** impedisce PIN deboli o prevedibili, riduce i residui in RAM dopo operazioni crittografiche e di scansione, e rende la configurazione più chiara e sicura da personalizzare.

<br>

- ⏱️🔒 **Sessione con Scadenza Attiva, Anti-Race Lock & Anti-CSRF (`sessionKeyStore`, `purgeSessionKey`, `fetch`):** <br> Introdotto il timer attivo `sessionExpiryTimer` in `sessionKeyStore.set()` per cancellare automaticamente il record di sessione da IndexedDB allo scadere di `SESSION_TTL_MS`, affiancato al contatore atomico `vaultLockEpoch` (`purgeSessionKey`) per impedire che letture concorrenti ripristinino una chiave in RAM dopo un blocco. Rafforzato l'endpoint `__panzer_close_vault__` con verifica anti-CSRF (`mode !== 'navigate'` e controllo `referrer` Same-Origin), gestito il passthrough diretto in rete per richieste `POST` / non idempotenti e aggiunti gli header difensivi `Cross-Origin-Opener-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `X-XSS-Protection: 0` e CSP base in `injectSecurityHeaders`.

   - ℹ️ **Perché è stato fatto:** garantisce che le sessioni scadano in modo affidabile anche quando il Service Worker resta attivo o riprende dopo un blocco, proteggendo al contempo le richieste mutanti e la navigazione da CSRF e clickjacking.

<br>

- 🖥️🔐 **Aggiornamento Pagina di Sblocco HTML (`generateUnlockPage` v2.3):** <br> Aggiornata l'interfaccia autonoma di sblocco nel Service Worker con gestione dello stato `prfLocked` (`PRF_CONFIG_RESULT`, `PRF_UNLOCK_RESULT`, `PRF_FAILURE_COUNTED`), segnalazione `REPORT_PRF_FAILURE` su fallimento/annullamento WebAuthn PRF, pulsante di svuotamento rapido campo PIN (`#clr`), pulizia preventiva degli appunti (`wipeClipboard`) e rimozione dei flag di blocco in `sessionStorage` a sblocco avvenuto.

   - ℹ️ **Perché è stato fatto:** offre un'esperienza di sblocco coerente e sicura anche a caveau bloccato, gestendo in modo pulito sia il fallback su PIN sia la bonifica dei dati temporanei lato client.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.62+ (<code>🪳🔬 SW Forensics v5.1</code>)</strong></summary>

<br>

- 🌊🔬 **Scansione & Decompressione Streaming Multi-Chunk PDF (`isValidBlob` v5.1 & `scanPdfStreamStreaming`):** <br> Risolto il limite nella FASE 3 (Analisi Profonda PDF) per cui uno stream `/FlateDecode` superiore a `1 MB` (`CHUNK_SIZE`) che chiudeva in un blocco successivo non veniva decompresso né ispezionato. Introdotto l'helper interno `scanPdfStreamStreaming` basato su `TransformStream` + `DecompressionStream` che legge il `Blob` PDF a blocchi da `1 MB` senza caricarlo integralmente in RAM, decomprime progressivamente i frammenti fino al marcatore `endstream` (rispettando il tetto `MAX_DECOMPRESSED_STREAM_SIZE` di **50 MB**), mantiene un overlap testuale di **64 caratteri** tra frammenti decompressi per rilevare pattern spezzati a cavallo dei chunk, verifica il carattere precedente al token `stream` (evitando falsi positivi come `downstream`), riallinea l'offset principale subito dopo `endstream` e respinge il PDF come malformato (`MalformedPdfStream`) se `endstream` manca fino a `EOF`.

   - ℹ️ **Perché è stato fatto:** chiude il vettore di evasione su stream `/FlateDecode` multi-megabyte che potevano occultare payload attivi (`/javascript`, `/js`, `/launch`, `/submitform`, `/importdata`, `/uricall`) oltre il confine del singolo blocco da `1 MB`, mantenendo bassa l'impronta RAM, la cessione all'Event Loop (`waitTillIdle`), il rumore temporale anti-profiling (`injectTimingNoise`) e la bonifica binaria `.fill(0)` nei blocchi `finally`.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.60+ (<code>🔑📥 Continuità Chiave di Sync su Download Massivo</code>)</strong></summary>

<br>

- 🔑📥 **Riferimento Dedicato di Chiave durante il Sync (`performSync`, `smartDownload` & `encryptBlob`):** <br> All'avvio di `performSync` (`INIT_DB`), se il caveau è verificato e sbloccato, il riferimento alla chiave attiva viene acquisito in una variabile locale dedicata (`syncEncryptionKey`), passata a `smartDownload` (`syncKey`) e `encryptBlob` (`overrideKey`) così che i download massivi in corso possano completarsi anche se il TTL della sessione standard (`SESSION_TTL_MS`) scade durante il ciclo, restando vincolata al segnale di abort del sync e azzerata (`clearSyncKey()`) su uscita anticipata, errore/`catch` e `finally` senza alterare `encryptionKey` globale o `sessionKeyStore` fuori dal sync.

   - ℹ️ **Perché è stato fatto:** evita che un download massivo di documenti si interrompa a metà per scadenza del timer di sessione mentre è già in corso, **senza allungare il TTL globale del caveau** né esporre la chiave fuori dal perimetro del sync.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.57+ (<code>🔐🔄 Lifecycle Sessione, Filtro Caveau Chiuso & Hardening SW/RAM</code>)</strong></summary>

<br>

- 🌐🔐 **Filtro Online Selettivo a Caveau Chiuso (`CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`):** <br> Quando il caveau è chiuso (`!encryptionKey`), sul traffico online viene applicato il controllo `isVaultClosedCodeOnlineOnly` che lascia transitare via rete (`NetworkFirst` / `SWR_SAVE` con `checkRealOnline('fetch')`) **esclusivamente le estensioni dichiarate in `CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`** (`['html', 'htm', 'js', 'mjs', 'css', 'json', 'webmanifest']`), mentre le risorse non ammesse a caveau chiuso restano bloccate/negate.

   - ℹ️ **Perché è stato fatto:** limita l'accesso di rete a caveau chiuso ai soli file necessari per caricare o sbloccare l'interfaccia, impedendo l'esposizione di risorse protette quando la chiave non è attiva.

<br>

- ⏳🔑 **Ciclo di Vita Chiave, Sessione & Ripristino Caveau (`sessionKeyStore` / `SESSION_TTL_MS`):** <br> Rafforzati il ripristino della chiave di sessione dopo sospensione del Service Worker (`getStoredKey` / `sessionKeyStore` entro `SESSION_TTL_MS` di 10 minuti), la verifica di integrità del caveau (`verifyVaultIntegrity`), l'azzeramento di `vaultLocked = false` su reset/wipe o riapertura caveau e la sincronizzazione con `LOCK_VAULT`, `VAULT_LOCKED` e `CHECK_VAULT_STATUS`.

   - ℹ️ **Perché è stato fatto:** mantiene la continuità operativa entro la finestra di sessione senza perdere la chiave a ogni sospensione del worker e allinea lo stato del caveau tra worker e client.

<br>

- 🕰️🔑 **Protezione Rollback Orologio in `sessionKeyStore`:** <br> Introdotta la gestione del rollback dell'orologio di sistema nella persistenza/verifica della chiave di sessione (`sessionKeyStore`), bloccando o invalidando la sessione in caso di retrodatazione/incoerenza temporale.

   - ℹ️ **Perché è stato fatto:** impedisce che la modifica manuale dell'orologio di sistema verso il passato prolunghi indebitamente la validità temporale di una sessione scaduta.

<br>

- 🪳🔐🖥️ **Pagina di Sblocco HTML (`generateUnlockPage`), `navigationPreload` & Messaggistica IPC:** <br> Disattivata `navigationPreload` in `activate`, introdotta la generazione della pagina di sblocco HTML (`generateUnlockPage`) con nonce CSP casuale (`default-src 'none'`) e impostazione di `panzer_tab_active`, e rafforzata la verifica dell'origine sui messaggi in ingresso (`ALLOWED_IPC_TYPES`).

   - ℹ️ **Perché è stato fatto:** elimina i fallimenti di navigazione offline legati al preload, protegge la pagina di sblocco con una CSP stretta e accetta solo comandi IPC provenienti da origini e tipi autorizzati.

<br>

- 🪳🧹🔐 **Bonifica RAM, Integrità Cache, Slicing Viste & Hardening Fallback (`ServiceWorker.js`):** <br> Consolidato l'azzeramento sistematico con `.fill(0)` nei blocchi `finally` per buffer sensibili (incluso il test canarino `vaultCanaryText: 'KANARY_OK_PANZER_KEY'`, buffer decifrati e intermedi, varianti immagine e placeholder), lo slicing esatto (`byteOffset` / `byteLength`) per `ArrayBuffer` e `ArrayBufferView`, la verifica d'integrità (`isValidBlob`, `getHash` con impronta contestuale/salt `PANZER_USERCACHE_SALT_V1` e header `X-PWA-Hash`, `sessionKeyStore`), la discriminazione mirata `isVaultError` (`VAULT_LOCKED_NO_KEY`), il controllo anticipato `MAX_ALLOWED_ASSETS = 500` con emissione `SYNC_RETRY`, l'allineamento `UNLOCK_PRF` / `REGISTER_PRF` (`PRF_UNLOCK_RESULT`) e l'hardening su `generateErrorPage`, `createCleanError`, `await CoreAssets_Destroy_Caches()`, `HEAD` su `503` e `injectSecurityHeaders`.

   - ℹ️ **Perché è stato fatto:** riduce la permanenza di dati sensibili in memoria, evita falsi allarmi o letture parziali dei buffer e rende più coerenti le risposte di errore e sicurezza.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.55+ (<code>🧹🛡️ Bonifica RAM Garantita, Slicing Viste & Hardening Cache Hit / Fallback</code>)</strong></summary>

<br>

- 🧹🔐 **Bonifica RAM Garantita & Slicing Viste (`wrapMasterKeyWithPrf`, `wrapMasterKey`, `unwrapMasterKey`, `encryptBlob`, `getStoredKey`, `CHANGE_PIN`):** <br> Introdotto l'azzeramento sistematico con `.fill(0)` nei blocchi `finally` per i buffer sensibili temporanei (incluso il test canarino e i buffer cifrati/in chiaro intermedi) e lo slicing esatto (`byteOffset` / `byteLength`) per `ArrayBuffer` e viste `ArrayBufferView`.

   - ℹ️ **Perché è stato fatto:** assicura che i byte sensibili vengano ripuliti in ogni percorso di esecuzione e che vengano elaborati solo i byte effettivamente appartenenti alla vista.

<br>

- 🗄️🛡️ **Hardening Cache Hit Layer, Varianti & Placeholder (`fetch`):** <br> Evitata la sovrascrittura prematura dei buffer decifrati prima della creazione dei `Blob`/`Response` dedicati, aggiunta la bonifica in `finally` anche su varianti immagine e placeholder, allineato il fallback `generateErrorPage` sulle richieste HTML non cifrate e sostituito il lancio di oggetti plain non-`Error` con risposte HTTP coerenti e log sterilizzati (`createCleanError`).

   - ℹ️ **Perché è stato fatto:** previene corruzioni durante la costruzione delle risposte dalla cache e garantisce pagine di errore e log sicuri in caso di anomalie.

<br>

- 📡🚧 **Hardening Sezione V (Critical Fallback Block):** <br> Aggiunta l'attesa esplicita (`await`) su `CoreAssets_Destroy_Caches()`, distinta la segnalazione tra risorsa critica non recuperabile con rete attiva e rete offline, gestito il corpo `null` per richieste `HEAD` su risposta `503` e applicata `injectSecurityHeaders` sul fallback finale.

   - ℹ️ **Perché è stato fatto:** evita corse sull'evacuazione dei file core, rispetta il protocollo HTTP per le richieste `HEAD` e mantiene gli header di sicurezza anche sulle risposte di fallback.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.53+ (<code>🛡️🔏 Allineamento Stato Blocco Caveau, IPC & Rilevamento Blocco Post-Reset</code>)</strong></summary>

<br>

- 🔓🛡️ **Allineamento Stato Blocco Caveau & `LOCK_VAULT` (`ServiceWorker.js`):** <br> Aggiornata la verifica di integrità del caveau e il comando `LOCK_VAULT` per azzerare in modo coerente `encryptionKey`, `lastVaultCheck` e `sessionKeyStore`, notificando `VAULT_LOCKED` ai client ed evitando che una sessione bloccata o invalidata risulti erroneamente sbloccata.

   - ℹ️ **Perché è stato fatto:** impedisce che una chiave o uno stato residuo restino attivi dopo un blocco o una scadenza di sessione.

<br>

- 🔐🧬 **Allineamento `UNLOCK_PRF` & `REGISTER_PRF` con `sessionKeyStore`:** <br> Uniformata la risposta `PRF_UNLOCK_RESULT` (`success`, `fallbackToPin`, `error`), il salvataggio della chiave di sessione cifrata tramite `sessionKeyStore.set(...)` dopo la verifica canarino e la bonifica sistematica dei buffer sensibili in RAM (`finally`).

   - ℹ️ **Perché è stato fatto:** rende omogeneo lo sblocco tramite Passkey con quello tramite PIN e tutela i dati temporanei in memoria.

<br>

- 🧹🔐 **Pulizia Stato Blocco su Reset / Wipe & Riapertura Caveau:** <br> Allineato l'azzeramento del flag di blocco (`vaultLocked = false`) e delle chiavi in memoria durante il reset/purga o la riapertura del caveau, impedendo stati residui incoerenti tra `ServiceWorker.js` e il client SDK/App.

   - ℹ️ **Perché è stato fatto:** evita che vecchi stati di blocco interferiscano con una nuova inizializzazione o riapertura del caveau.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.52+ (<code>🗄️⚠️ Integrità userCache, Resilienza Sync & Hardening Blocker/Key Store</code>)</strong></summary>

<br>

- 🪖🪳 ( `🔓🖥️ Pagina di Sblocco Caveau & Resilienza Offline` ) :

  <br>

  - 🔓🖥️ **Pagina di Sblocco del Caveau (`generateUnlockPage`):** <br> Quando una navigazione HTML trova il Caveau bloccato (chiave assente in RAM o sessione scaduta), il Service Worker genera una pagina di sblocco PIN / Passkey PRF con lo stesso aspetto del modale dell'SDK, al posto della risposta `403` "Vault Error". Lo script inline è autorizzato da un **nonce CSP casuale per ogni risposta** (`default-src 'none'`). A sblocco avvenuto imposta `panzer_tab_active` e ricarica la pagina.

    - ℹ️ **Perché è stato fatto:** garantisce l'avvio offline dell'app senza rinunciare alla cifratura di tutti i file, core compresi, mantenendo negate (`403`) le risorse non HTML finché il Caveau è chiuso.

  <br>

  - 🔑♻️ **Ripristino Chiave dopo Sospensione del SW (`verifyVaultIntegrity`):** <br> Se `encryptionKey` è `null` viene richiamato `getStoredKey()`, che ripristina la Master Key da `sessionKeyStore` ( *se il TTL di 10 minuti non è scaduto* ). Prima la chiave andava persa a ogni riavvio del Service Worker (~30 s di inattività) anche con sessione valida.

    - ℹ️ **Perché è stato fatto:** evita richieste ripetute del PIN durante una sessione ancora valida quando il browser sospende il Service Worker per inattività.

  <br>

  - 🚫🛰️ **Navigation Preload Disattivata (`activate`):** <br> Sostituito `navigationPreload.enable()` con `disable()` e rimossa la lettura di `event.preloadResponse`. Offline la promise veniva rifiutata e la PWA mostrava `ERR_FAILED` prima di raggiungere la cache; inoltre il preload bypassava `processAndStore`, `isValidBlob` e la cifratura.

    - ℹ️ **Perché è stato fatto:** impedisce errori di navigazione offline e garantisce che ogni risorsa passi sempre dai controlli forensi e dal salvataggio cifrato del Service Worker.

  <br>

  - 🎯🔐 **Discriminazione Errori di Caveau (`isVaultError`):** <br> Ora riconosce solo `VAULT_LOCKED_NO_KEY`. Prima ogni errore contenente "VAULT" ( *decrittazione fallita,* `VAULT_PLAINTEXT_DNA_CORRUPTED` ) era trattato come Caveau bloccato, rendendo irraggiungibile il ramo di eliminazione delle risorse corrotte nel Bunker.

    - ℹ️ **Perché è stato fatto:** consente di distinguere tra caveau semplicemente chiuso e dati corrotti o manomessi da rimuovere dal Bunker.

<br>

- 🧬🗄️ **Impronta Vincolata a Contesto & Salt su `userCache` (`getHash`, `processAndStore` & `fetch`):** <br> Estesa `getHash` con supporto retrocompatibile alle modalità `'sign'` e `'verify'` legate a `path`, `type`, `date`, `lastMod` e a un salt deterministico derivato dalla `encryptionKey` in RAM (`PANZER_USERCACHE_SALT_V1` con IV fisso dedicato), salvato nell'header `X-PWA-Hash` in scrittura (`processAndStore`) e verificato in lettura/varianti a Caveau sbloccato con fallback a `isValidBlob` a Caveau bloccato e rimozione protetta (`try/catch`) delle risorse manomesse o corrotte.

   - ℹ️ **Perché è stato fatto:** velocizza la lettura dalla cache a caveau sbloccato, rileva manomissioni o riutilizzi impropri su altri percorsi/MIME e mantiene la scansione forense quando il caveau è chiuso.

<br>

- 🔄🛑 **Validazione Anticipata del Limite Core Assets & Ripristino Stato Sync:** <br> Spostato il controllo `MAX_ALLOWED_ASSETS = 500` su `overrideCoreAssets` prima della mutazione dello stato globale (`isSyncing`), evitando che un payload fuori limite lasci `isSyncing = true`, e allineata la propagazione degli errori di caveau bloccato/bloccato-durante-sync (`VAULT_LOCKED_NO_KEY` / `VAULT`) verso il `catch` e il `finally` con emissione di `SYNC_RETRY`.

   - ℹ️ **Perché è stato fatto:** impedisce che un manifesto non valido blocchi lo stato di sincronizzazione e assicura il reinvio del ciclo quando il caveau viene chiuso.

<br>

- 🔑⏳ **Gestione Esplicita Byte Grezzi in `sessionKeyStore`:** <br> Aggiornato `sessionKeyStore.set()` per richiedere esplicitamente `rawBytes` e bonificare con `.fill(0)` sia i buffer temporanei in scrittura che quelli decifrati in lettura (`sessionKeyStore.get()`).

   - ℹ️ **Perché è stato fatto:** rende esplicito il passaggio dei byte da avvolgere e riduce l'esposizione di copie in chiaro in memoria.

<br>

- 💉🔰️ **Hardening `injectSecurityHeaders` su Risposte Vuote/Non Consumabili:** <br> Gestione esplicita delle risposte `204` e `304` (corpo `null`) e guardia su `response.bodyUsed` per evitare eccezioni in fase di riscrittura degli header difensivi.

   - ℹ️ **Perché è stato fatto:** evita eccezioni runtime su risposte senza corpo o già consumate.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.47+ (<code>🧬🗄️ Integrità userCache & Hardening Lettura/Varianti</code>)</strong></summary>

<br>

- 🧬🗄️ Introduzione iniziale della verifica d'impronta vincolata a contesto e salt su `userCache` (`getHash` in modalità `'sign'`/`'verify'`, header `X-PWA-Hash` e fallback su `isValidBlob`).

   - ℹ️ **Perché è stato fatto:** introduce un controllo d'integrità rapido e legato al contesto sulle risorse non cifrate in cache.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.42+ (<code>🔐🧬 Fallback Passkey / PIN</code>)</strong></summary>

<br>

- 🔐🧬 **Correzioni Flusso Passkey con Fallback su PIN:** <br> Rifinito il flusso Passkey/WebAuthn PRF introdotto nella `v7.9.40+` con ripiego automatico su authenticator esterno o su solo PIN quando la Passkey non è disponibile, non funziona o non supporta PRF, mantenendo invariato il canale IPC (`UNLOCK_PRF` con `fallbackToPin: true` e `REGISTER_PRF`).

   - ℹ️ **Perché è stato fatto:** garantisce l'accesso al caveau anche quando l'authenticator biometrico o l'estensione PRF non sono disponibili.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.40+ (<code>🔐🧬 WebAuthn PRF Vault & Hardening</code>)</strong></summary>

<br>

- 🔐🧬 **Supporto WebAuthn PRF nel Caveau:** <br> Introdotti i comandi IPC `GET_PRF_CONFIG`, `UNLOCK_PRF` e `REGISTER_PRF` con derivazione KEK tramite `HKDF-SHA256` (`deriveKeyFromPrfBytes`), wrapping dedicato della Master Key (`wrapMasterKeyWithPrf`), verifica canarino e bonifica sistematica di tutti i buffer sensibili in RAM.

   - ℹ️ **Perché è stato fatto:** consente di proteggere e sbloccare il caveau tramite Passkey/biometria con derivazione crittografica isolata.

<br>

- ⏳🔑 **Persistenza Chiave di Sessione con TTL (`sessionKeyStore`):** <br> Rafforzato il salvataggio e il ripristino della chiave di sessione (`SESSION_TTL_MS = 10 min`) in IndexedDB tramite chiave simmetrica dedicata con azzeramento dei buffer grezzi.

   - ℹ️ **Perché è stato fatto:** mantiene la sessione attiva entro la finestra configurata proteggendo i dati in transito e ripulendo i buffer.

<br>

- 🛡️🔬 **DNA Check Post-Decrittazione & Bonifica:** <br> Aggiunta la verifica forense sul plaintext decifrato estratto dal Bunker (`VAULT_PLAINTEXT_DNA_CORRUPTED`) e il reset dello stato/sessione nelle routine di emergenza (`Destroy_ALL_Caches`).

   - ℹ️ **Perché è stato fatto:** verifica che anche i dati decifrati rispettino i criteri forensi e ripulisce completamente lo stato in caso di emergenza.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.30+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🔬🧬 **Bug fix, scansione ( 🪵 Corpo ) modificata per escludere falsi positivi...**

   - ℹ️ **Perché è stato fatto:** riduce i blocchi impropri su contenuti PDF legittimi durante l'analisi del corpo.

<br>

- 🪳🔑 **Creata Key sessione con scadenza 10min, per argirare il riposo del ServiceWorker dopo 30s.**

   - ℹ️ **Perché è stato fatto:** evita di dover reinserire subito il PIN quando il browser mette in pausa il Service Worker per inattività.

<br>

- 🪳📥 **Bug fix, Sync Download.**

   - ℹ️ **Perché è stato fatto:** migliora l'affidabilità del download sincronizzato delle risorse.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.16+ ( <code>🪨🔑 PIN Key Wrapping</code> )</strong></summary>

<br>

- 🔑🎁 **Key Wrapping Nativo con PBKDF2 :** <br> Introduzione del meccanismo di protezione a riposo della Master Key tramite cifratura AES-GCM (256-bit) derivata dai byte del PIN inserito dall'utente ( *100.000 iterazioni PBKDF2* ).

   - ℹ️ **Perché è stato fatto:** evita di esporre la chiave principale in chiaro a riposo derivando la chiave di wrapping dal PIN utente.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.11+ ( <code>🪨 Hardening</code> )</strong></summary>

<br>

- 🧬🔬 **DNA Forensic** `IsvalidBlob` : migliore, bug fix, Hardening, e sbarramenti per decompressione fino a 50mb di PDF.

   - ℹ️ **Perché è stato fatto:** rafforza i controlli sui file e limita la decompressione per prevenire consumi eccessivi di memoria.

<br>

- 💉🔰️ **Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser, esteso anche alle risorse in cache.**

   - ℹ️ **Perché è stato fatto:** applica le intestazioni difensive in modo uniforme sia alle risposte di rete sia a quelle servite dalla cache.

<br>

- 🪳 **Bug fixed generali e minori...**

   - ℹ️ **Perché è stato fatto:** corregge piccole anomalie emerse nell'uso quotidiano del Service Worker.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.9+ ( <code>🪨 Hardening</code> )</strong></summary>

<br>

- 🛡️ **Validazione Forense Estesa al Magazzino (`userCache`) :**

  <br>

  - Il controllo rigoroso tramite `isValidBlob` è stato esteso simmetricamente anche alle risorse non cifrate estratte dal Magazzino, con eliminazione automatica (`cache.delete`) e rilascio di risposta `404` in caso di file corrotti o manomessi sul disco.

    - ℹ️ **Perché è stato fatto:** impedisce che file alterati o corrotti presenti nella cache utente vengano serviti all'applicazione.

<br>

- 🧹 **Bonifica RAM :**

  <br>

  - Rafforzato l'azzeramento aggressivo con zeri (`fill(0)`) su tutti i buffer binari e sulle copie `.slice()` dedicate alla compatibilità con 🧭 **Safari**, gestito in modo sicuro sia nei flussi di successo che nei blocchi d'errore (`catch`).

    - ℹ️ **Perché è stato fatto:** riduce la presenza di dati binari in memoria anche in presenza di errori o particolarità del motore Safari.

<br>

- 🧠 **Mitigazione Heap per Stringhe (`TextDecoder`):**

  <br>

  - Introdotta la nullificazione immediata (`= null`) di tutte le stringhe temporanee generate durante le ispezioni forensi e all'interno dei blocchi `finally`, forzando il rilascio tempestivo dei riferimenti da parte del Garbage Collector di V8.

    - ℹ️ **Perché è stato fatto:** aiuta il Garbage Collector a liberare più rapidamente le stringhe grandi usate per l'ispezione.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.8+ (<code>🪨 Hardening</code>)</strong></summary>

<br>

- 🛡️ **Validazione Ingressi IPC rigorosa 🚧 (`validateAndSanitizeAssetPath`):**

  <br>

  - 🌐 **Same-Origin Check:** Controllo stringente per azzerare qualsiasi rischio di *Server-Side Request Forgery (SSRF)* verso domini esterni.

    - ℹ️ **Perché è stato fatto:** impedisce che percorsi esterni o non appartenenti all'origine vengano trattati come risorse locali valide.

  <br>

  - 🛑 **Anti-Path Traversal:** Blocco tassativo e preventivo di sequenze di risalita directory (`../`, `..\`, `\0`).

    - ℹ️ **Perché è stato fatto:** evita attraversamenti di percorso o caratteri nulli nei nomi file richiesti.

<br>

- 🛑 **Protezione Anti-DoS & Memory Exhaustion:** <br> Introduzione di un tetto massimo rigoroso (`MAX_ALLOWED_ASSETS = 500`) sul numero di risorse accettate dal manifesto e dai core assets.

   - ℹ️ **Perché è stato fatto:** limita il carico massimo elaborabile in un singolo ciclo per proteggere memoria e reattività.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.7+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🪳 **Bug Fixed su Evento Fetch del SW:** <br> Ottimizzazione di *NetWorkFirst*, *SWR (Stale-While-Revalidate)*, *Regolatore di Flusso Polimorfo* e *Universal-Scan*.

   - ℹ️ **Perché è stato fatto:** rende più reattiva e coerente la scelta della strategia di rete e la scoperta delle risorse.

<br>

- 🖼️🩹 **Gestione Placeholder:** <br> Risolto il comportamento sulle richieste `HEAD` per le risorse immagine (restituisce `404 Error` ❌ invece del placeholder).

   - ℹ️ **Perché è stato fatto:** allinea la risposta `HEAD` all'assenza della risorsa senza restituire un corpo segnaposto improprio.

<br>

- ➕ **🧭 Safari:** <br> Avviato supporto in sperimentazione (escluso il Watchdog Anti-Incognito).

   - ℹ️ **Perché è stato fatto:** permette di testare la PWA su Safari adattandosi alle specificità del browser.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.6+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🪳 **Evento Fetch:** <br> Aggiunto calcolo e invio corretto dell'header `Content-Length` nelle risposte servite dal Service Worker.

   - ℹ️ **Perché è stato fatto:** fornisce al browser una lunghezza esplicita e coerente sulle risposte generate o elaborate dal worker.

<br>

- 🐺️🐤 **Watchdog di Sicurezza:** <br> Introdotta tolleranza a **3 tentativi** prima di dichiarare compromessa la chiave di cifratura della stiva (`🔑🗄️`).

   - ℹ️ **Perché è stato fatto:** riduce il rischio di falsi allarmi distruttivi dovuti a temporanei rallentamenti di I/O o della CPU.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.5+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🚀 **SWR & Reti Degradate:** <br> Strategia migliorata e perfezionamento del *Regolatore di Flusso Polimorfo* per adattarsi dinamicamente alle connessioni instabili.

   - ℹ️ **Perché è stato fatto:** migliora la fluidità d'uso quando la connessione è lenta o intermittente.

<br>

- 🎯 **Riorganizzazione Fetch:** <br> Ottimizzazione dei flussi *NetworkFirst/SaveBackground*, *SWR* e *CacheFirst (Off-line)*.

   - ℹ️ **Perché è stato fatto:** rende più ordinato e prevedibile il percorso delle richieste tra rete e cache.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9+ (<code>🪨 Hardening contro il Red-Team 🔴</code>)</strong></summary>

<br>

- 🔍 **1. Validazione Forense Blob (`isValidBlob`):**

  <br>

  - 🧹 **SVG & Anti-Polyglot:** Blocco tag ostili (`<script>`, `<iframe>`), event handler inline (`onload=`) e signature di script in immagini raster (`PNG`, `WEBP`, `JPEG`).

    - ℹ️ **Perché è stato fatto:** impedisce l'ingresso in cache di SVG attivi o file immagine alterati con codice eseguibile.

  <br>

  - 📄 **PDF, PAdES & CAdES De-Obfuscated:** Finestra di analisi estesa a **4096 byte** per header e footer (supporto firme digitali e buste `.p7m`), soglia minima a **2 KB**, decodifica esadecimale, strip commenti/spazi, blocco stream compressi (`/flatedecode`, `/lzwdecode`) e isolamento pattern malevoli.

    - ℹ️ **Perché è stato fatto:** rende più difficile nascondere comandi o script nei PDF tramite formattazione, codifica o firme digitali.

  <br>

  - 🧠 **RAM Zero-Out:** Bonifica della memoria con `.fill(0)` sui buffer attivi gestita tramite blocchi `finally` sicuri.

    - ℹ️ **Perché è stato fatto:** riduce i residui in memoria al termine dell'analisi forense.

<br>

- 🧠 **2. Deep Scanner IPC (`universalScanner`):**

  <br>

  - 🛑 **Cap Nodi & Profilo:** Limite massimo di **999 nodi per albero** e vincolo a **12 livelli** di profondità (*Anti-JSON-Bomb*).

    - ℹ️ **Perché è stato fatto:** previene blocchi o eccessi di memoria su strutture JSON molto grandi o profondamente annidate.

  <br>

  - 🛡️ **Anti-Path Traversal:** Sanitizzazione e scarto di chiavi e percorsi con risalite directory (`../`, `..\`) o null byte (`\0`).

    - ℹ️ **Perché è stato fatto:** esclude percorsi potenzialmente malevoli durante la scansione ricorsiva.

  <br>

  - ⚡ **CPU Yielding:** Pausa non-blocking dell'Event Loop ogni 10 nodi per preservare la reattività del thread worker.

    - ℹ️ **Perché è stato fatto:** evita che la scansione saturi il thread del Service Worker bloccando altre operazioni.

<br>

- 🔒 **3. Iniezione Security Headers (`injectSecurityHeaders`):** <br> Riscrittura automatica in-flight degli header HTTP (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, `same-origin`) su ogni risposta intercettata.

   - ℹ️ **Perché è stato fatto:** rafforza la protezione del browser contro MIME sniffing, clickjacking e fughe di referrer.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.7+ / v7.8+ (<code>🪨 Hardening Totale</code>)</strong></summary>

<br>

- 🔬🧬 **SW Forensics (DNA Check & Binary Validation):** <br> Verifica dei Magic Bytes nei primi 512 byte (*Testa*), controllo terminatore finale via `blob.slice(-5).arrayBuffer()` (*Coda*) e scansione anti-offuscamento del corpo PDF (`/JS`, `/JavaScript`, `/OpenAction`, `/Launch`) con azzeramento memoria (`wipeRAM()`) in caso di fallimento.

   - ℹ️ **Perché è stato fatto:** blocca file non conformi o contenenti azioni attive nei PDF prima che vengano salvati o serviti.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.6+ (<code>➕ Funzionalità</code>)</strong></summary>

<br>

- 🏴‍☠️ **Protocolli Anti-Profiling:** <br> Conversione dei punti di errore in *Black Hole* informatici, sterilizzazione degli stack trace e iniezione di rumore temporale (`💉⏱️`) contro attacchi *side-channel*.

   - ℹ️ **Perché è stato fatto:** riduce le informazioni interne esposte dagli errori e attenua le differenze di tempo osservabili dall'esterno.

</details>

</details>

<br>

<details>
<summary><strong>⚙️📦 Espandi Changelog <br> <code>SDK.js</code> ( last. <code>v2.5.0.0</code> ), <code>sandbox_viewer.js</code> ( last. <code>v1.6.4.0</code> ) & DASHBOARD <code>app.js</code> ( last. <code>v2.4.7.0</code> )</strong></summary>

<br>
<details>
<summary><strong>📣 SDK NOVITÀ v2.5.0.0 (<code>📡🧭 Observability integrata in SDK.js</code> — code download/upload, eventi UI, health report, retrocompatibile v2.4)</strong></summary>

- 📡🧭 **Layer di osservabilità integrato nel file unico `SDK.js` (non più modulo separato):** <br> Tutto il codice vault, blocker, watchdog, bridge sync e purga di **v2.4.0.0 resta invariato**. In più, nello stesso file, è stato incorporato il layer `PanzerObservabilitySDK` con API pubbliche proxy su `PanzerSDK` (`getPendingDownloads`, `getPendingUploads`, `getQueueSummary`, `getOperationalState`, `getHealthReport`, `onObs` / `offObs`, comandi sync/outbox). Dimensione attesa ~197 KB (base ~135 KB + osservabilità). Opzione `enableObservability: false` per disattivarlo senza cambiare il resto del runtime.

   - ℹ️ **Cosa fa:** una sola istanza `new PanzerSDK({...})` espone sia la sicurezza caveau sia lo stato operativo leggibile da qualsiasi interfaccia grafica.

   - ℹ️ **Perché è stato fatto:** evita di sostituire l’SDK con un file ridotto; l’Ente aggiorna un solo `SDK.js` mantenendo parity con `index` / `data-panzer-sdk` e tutte le API già in produzione.

<br>

- ⬇️📤 **Code osservabili — download rimanenti e upload in coda:** <br>
  - `getPendingDownloads()` → quanti asset devono **ancora essere scaricati** nel ciclo sync Bunker;
  - `getPendingUploads()` → quanti record devono **ancora essere spediti** al server (outbox Smart Upload / Core v8.0.0+);
  - `getQueueSummary()` → `{ downloads: { pendingDownloads, inFlightDownloads, completedDownloads, failedDownloads, retryQueue }, uploads: { pending, inFlight, sent, failed, deferred } }`;
  - `formatQueueLabel()` → stringa pronta per badge UI (es. `⬇️ 12 da scaricare · 📤 2 da inviare`).

   - ℹ️ **Cosa fa:** alimenta progress bar, contatori e badge operatore senza parsing manuale dei messaggi SW.

   - ℹ️ **Perché è stato fatto:** allinea il client al Core **v8.0.0+** (`UPLOAD_PROGRESS`, coda `X-PWA-LOCKED-UPLOAD`, `RET_DB_UPLOAD`) e al progresso download già emesso con `SYNC_PROGRESS`.

<br>

- 📊🔄 **Ingest automatico dei messaggi SW nel bridge esistente:** <br> In `_setupMessageBridge`, dopo i guard di purga/wipe, ogni `message` del Service Worker è inoltrato a `this.observability.ingestSwMessage(event)` **prima** dello `switch` storico (`SYNC_START` / `SYNC_PROGRESS` / `SYNC_END` / `SYNC_RETRY` / `CORE_UPDATE_RELOAD`). I callback legacy (`onProgress`, `onComplete`, `onSyncStart`, …) restano identici.

   - ℹ️ **Cosa fa:** lo stato osservabile si aggiorna in parallelo alle callback già usate dall’app, senza doppia registrazione del listener SW.

   - ℹ️ **Perché è stato fatto:** zero breaking change sulle integrazioni che ascoltano solo `onProgress` / `onComplete`.

<br>

- 🧭📸 **Snapshot operativo e health (`getOperationalState`, `getSyncStatus`, `getVaultStatus`, `getHealthReport`, `exportObsLogs`):** <br> Stato aggregato versionato (`schemaVersion: 1`) con blocchi `sync`, `outbox`, `vault`, `cache`, `runtime`, `security`. Health classificato `ok` | `degraded` | `critical` con elenco `issues`. Ring buffer log non sensibili (niente PIN / key material).

   - ℹ️ **Cosa fa:** pannelli admin / assistenza PA leggono un contratto stabile invece di ricostruire lo stato da log sparsi.

   - ℹ️ **Perché è stato fatto:** rende l’SDK interfacciabile a “qualunque GUI” (minimal, operatore, diagnostics) come richiesto per deploy multi-ente.

<br>

- 📢🎛️ **Eventi tipizzati (`onObs` / `offObs`):** <br> `sync:start` | `sync:progress` | `sync:end` | `sync:retry` | `sync:asset` | `outbox:changed` | `vault:status` | `vault:locked` | `vault:unlocked` | `cache:anomaly` | `network:change` | `health:update` | `sw:message`. Throttle sui progress (default ~120 ms, configurabile con `obsProgressThrottleMs`).

   - ℹ️ **Cosa fa:** la UI si iscrive agli eventi senza conoscere i tipi IPC grezzi del SW.

   - ℹ️ **Perché è stato fatto:** stesso modello observer già usato in applicazioni PA multi-schermata.

<br>

- 🎮🛰️ **Comandi verso il SW (se abilitati in whitelist Core):** <br> `pauseSync`, `resumeSync`, `cancelSync`, `flushOutbox`, `retryFailedUploads` → `CommandResult { ok, code, message, state }`. Richiesta status `GET_OPERATIONAL_STATUS` / risposte `OPERATIONAL_STATUS_RESULT` (e outbox) quando il SW le espone.

   - ℹ️ **Cosa fa:** controllo operativo oltre la sola lettura (pausa sync, svuota outbox).

   - ℹ️ **Perché è stato fatto:** coerenza con Smart Upload e code lunghe su rete instabile.

<br>

- 🔗🧩 **Aggancio lifecycle host:** <br>
  - `init()`: dopo `PanzerVaultManager`, chiama `observability.attach()`;
  - lock vault: `patchVaultState({ unlocked: false, lockReason })`;
  - `purgeVault()`: `setPurging(true)`, `setWipeConfirmed(true)`, `resetLocalSyncCounters()`;
  - `destroy()`: `observability.destroy()` e azzeramento riferimento.

   - ℹ️ **Cosa fa:** purga, wipe e destroy restano single-flight e allineati tra sicurezza e osservabilità.

   - ℹ️ **Perché è stato fatto:** evita contatori sync “fantasma” dopo tabula rasa e doppi listener dopo destroy.

<br>

- ⚙️ **Nuove opzioni `PanzerSDKOptions` (tutte opzionali):** <br>
  - `enableObservability` (default `true`);
  - `obsStatusTimeoutMs` (default `2500`);
  - `obsProgressThrottleMs` (default `120`).

   - ℹ️ **Cosa fa:** l’Ente può spegnere o tarare l’osservabilità senza fork.

   - ℹ️ **Perché è stato fatto:** deploy leggeri o test A/B senza rimuovere codice.

<br>

- 📚✨ **JSDoc con emoji** su tipi (`DownloadQueueState`, `OutboxState`, `SyncState`, `OperationalState`, `HealthReport`, …), classi (`PanzerEventBus`, `PanzerObservabilitySDK`) e metodi proxy pubblici di `PanzerSDK`.

   - ℹ️ **Cosa fa:** documentazione in-line allineata allo stile Core / Vault Manager.

   - ℹ️ **Perché è stato fatto:** auditabilità e onboarding sviluppatori PA.

<br>

- ♻️ **Retrocompatibilità v2.4.x:** <br> Stesso export `PanzerSDK` / `PanzerVaultManager`, stessi blocker, stessi messaggi `SYNC_*`, stesse API PIN/PRF/purge. Nessun rename breaking. Se il SW non invia ancora `pendingDownloads` / outbox dettagliato, i contatori sono stimati o a zero e le callback legacy continuano a funzionare. Allineato semanticamente a Core **v8.0.0+** (Smart Upload) e **v7.9.66+** (Bunker/Magazzino).

   - ℹ️ **Perché è stato fatto:** aggiornamento drop-in del solo `SDK.js` senza ritoccare l’app host, salvo uso delle nuove API quando serve.

</details>

<br>

<details>
<summary><strong>🔌 Esempio minimo (struttura invariata + code)</strong></summary>

```js
import { PanzerSDK } from './SDK.js';

const sdk = new PanzerSDK({
  swPath: './ServiceWorker.js',
  scope: '/',
  onProgress: (d) => { /* come in v2.4 */ },
  onComplete: (d) => { /* come in v2.4 */ },
  onLogMessage: (level, msg) => console.log(level, msg)
  // enableObservability: true  // default
});

sdk.onObs('sync:progress', (p) => {
  ui.dl.textContent = String(p.queue.pendingDownloads);
  ui.bar.style.width = p.percent + '%';
});

sdk.onObs('outbox:changed', (o) => {
  ui.ul.textContent = String(o.pending); // ancora da inviare al server
});

// On-demand
sdk.getPendingDownloads();
sdk.getPendingUploads();
sdk.formatQueueLabel();
const health = await sdk.getHealthReport({ refresh: true });
```

</details>

<br>

<details>
<summary><strong>🏷️ Versione e file</strong></summary>

| Elemento | Valore |
|----------|--------|
| File | `SDK.js` (unico) |
| Versione SDK | **v2.5.0.0** |
| Base precedente | **v2.4.0.0** (100% preservata) |
| Core di riferimento | PANZER **v8.0.0+** (Smart Upload / `UPLOAD_PROGRESS`) |
| Licenza | EUPL-1.2 |

- ℹ️ **Policy versione:** patch 2.5.x = campi/eventi additivi; 2.6+ solo se si cambia il contratto `schemaVersion` dello snapshot operativo.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.4.0.0 & APP v2.4.7.0 (<code>🎨 Temi UI centralizzati, pipeline App→SDK→SW, blocker theme & offline unlock UX</code>)</strong></summary>

<br>

- 🎨📦 **Pipeline temi UI App → SDK → Service Worker (`SDK.js` `v2.4.0.0`):** <br> Il costruttore accetta `uiTheme` e `defPlaceHolderLogo`. In `initDB` il payload `INIT_DB` include `uiTheme` / `defPlaceHolderLogo` e, in seguito, viene emesso anche `SET_UI_THEME` verso il controller attivo, così le pagine generate dal SW (`generateUnlockPage`, `generateErrorPage`) e il logo di emergenza restano allineati al branding dell’Ente dopo sync o aggiornamento tema.

   - ℹ️ **Perché è stato fatto:** un solo punto di configurazione lato app alimenta Core, pagine autonome del SW e placeholder senza duplicare stringhe/colori nel Service Worker.

<br>

- 🎛️🧊 **Temi Dashboard e Blocker organizzati (`app.js` `v2.4.7.0`):** <br> Aggiunti `UNLOCK_PAGE_THEME`, `ERROR_PAGE_THEME`, `INCOGNITO_MODAL_THEME`, `CACHE_WIPE_MODAL_THEME`, `PURGE_SUCCESS_MODAL_THEME`, `DEF_PLACEHOLDER_LOGO` e `buildUiThemePayload()`, tutti sigillati con `deepFreeze` come `PIN_MODAL_THEME`. I blocker passati a `new PanzerSDK({...})` usano lo spread dei theme (`...INCOGNITO_MODAL_THEME`, ecc.) mantenendo solo le `buttonAction` locali.

   - ℹ️ **Perché è stato fatto:** personalizzazione testi/colori (sblocco, 503, Incognito, wipe, purga) in un unico file app, riducendo rischi di UI spoofing e divergenze tra modali.

<br>

- 🔑📴 **Coordinamento offline / restore sessione in avvio (`app.js` `v2.4.7.0`):** <br> `initVaultCheck` ritenta `checkStatus` fino a 5 volte con backoff prima di aprire `showPinModal`, evitando falsi “caveau bloccato” quando il Service Worker sta ancora ripristinando la session key da IndexedDB (tipico su refresh offline Android/Chrome).

   - ℹ️ **Perché è stato fatto:** elimina la richiesta PIN superflua quando la sessione è ancora valida ma non ancora ripristinata in RAM al primo paint.

<br>

- 🔄✅ **Auto-sync allo sblocco del caveau (`app.js` `v2.4.7.0`, preferenza `panzer_autosync_on_unlock_v1`):** <br> Toggle UI `#PA-autosync-on-unlock` persistito in `localStorage`. Se attivo, allo sblocco (o al completamento del caricamento manifesto se lo sblocco è già avvenuto) viene avviata la sincronizzazione stiva (`initDB`) con coda/retry se il manifesto non è ancora disponibile; se disattivo, nessun sync automatico.

   - ℹ️ **Perché è stato fatto:** consente all’operatore di tenere la stiva aggiornata al rientro senza un clic manuale su Sync, senza imporre il comportamento a chi preferisce il controllo manuale.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.9.5 & APP v2.4.6.5 (<code>🧬🔒 PRF Lock / Rate-Limit end-to-end con Service Worker</code>)</strong></summary>

<br>

- 🧬🔒 **Allineamento SDK PRF al Service Worker (`PanzerVaultManager` `v2.3.9.5`):** <br> `_getPrfConfigFromSW` propaga `prfLocked`; nuova API pubblica `getPrfConfig()` per l'UI; `_sendPrfUnlockToSW` inoltra `prfLocked`, `rateLimited`, `waitMs` e `prfAttemptsLeft` da `PRF_UNLOCK_RESULT`; nuovo `_reportPrfFailureToSW` (`REPORT_PRF_FAILURE`) su cancel WebAuthn, assenza output PRF o errore sensore. `unlockVaultWithFallback` restituisce un esito strutturato `{ success, unlocked, prfLocked, rateLimited, waitMs, error, fallbackToPin }` (compatibile con boolean legacy via normalizzazione in app), interrompe WebAuthn se la biometria è già sospesa e non apre un secondo modale PIN quando il chiamante fornisce un callback no-op (modale già aperto).

   - ℹ️ **Perché è stato fatto:** chiude il gap tra policy SW e client: lock non distruttivo, rate-limit 500 ms e conteggio fallimenti biometrici coerenti su tutti i percorsi.

<br>

- 🎛️🧬 **UI Passkey allineata (`app.js` `v2.4.6.5`):** <br> In `PIN_MODAL_THEME.messages` aggiunti `prfLocked` e `prfRateLimited` (emoji + testi PA). Nel flusso unlock: gate UI 500 ms anti doppio-click, `normalizePrfUnlockResult` (boolean o oggetto SDK), lettura opzionale `getPrfConfig()` per nascondere il bottone Passkey se `prfLocked`, feedback dedicato su rate-limit / sospensione e focus sul campo PIN. Il bottone Register PRF resta basato su `canUsePrf()`.

   - ℹ️ **Perché è stato fatto:** l'operatore vede messaggi coerenti con il Service Worker e non può martellare la biometria dopo il lockout soft.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ SANDBOX VIEWER v1.6.4.0 (<code>📝🛡️ Watermark Forense anche sui Contenuti Testuali</code>)</strong></summary>

<br>

- 📝🛡️ **Watermark forense pixel esteso ai contenuti testuali (`js/sandbox_viewer.js` `v1.6.4.0`):** <br> Introdotto `isTextLikeMime` e `renderTextBufferWithWatermark`: JSON, JavaScript, testo piano, XML e MIME affini vengono decodificati in UTF-8, disegnati su canvas (monospace, word-wrap, limiti prudenziali di lunghezza/altezza) e marchiati con lo **stesso carico forense 64×64** già usato per immagini e pagine PDF (`bakeForensicWatermark`, payload 32 byte con ECC `RS(28, 22)` + `CRC32`, DEV-ID, SID, timestamp e codice ente). Il risultato è esportato come PNG protetto e montato nel percorso immagine del visore.

   - ℹ️ **Perché è stato fatto:** rende estraibile e verificabile offline (tramite `PANZER_ANALISI_FORENSE_DEMO.html`) anche la consultazione di atti e allegati testuali, allineando il perimetro forense a ogni asset visualizzato nel sandbox.

<br>

- 🖼️🔒 **Politica unificata: watermark obbligatorio su ogni asset visuale:** <br> Immagini raster, SVG (rasterizzate), pagine PDF e ora anche i testi passano dal motore pixel forense. Il ramo generico `<object>` resta solo come fallback retrocompatibile per MIME non rasterizzabili in modo sicuro/usabile.

   - ℹ️ **Perché è stato fatto:** evita percorsi di visualizzazione senza impronta forense e mantiene coerente l’audit DEV-ID su qualsiasi contenuto consultato nel visore isolato.

<br>

- 🛡️🧹 **Sicurezza invariata del contenitore isolato:** <br> Nessuna esecuzione del contenuto testuale (`textContent` / canvas only), MessageChannel autenticato con nonce, kill-switch DOM, revoca Object URL e zeroization dei buffer restano invariati.

   - ℹ️ **Perché è stato fatto:** estendere il watermark non deve allargare la superficie di attacco dell’iframe sandbox.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SANDBOX VIEWER v1.6.3.0 (<code>🛡️🧮 Correzione Errori RS(28, 22) GF(256) nel Watermark 64×64</code>)</strong></summary>

<br>

- 🧮🛡️ **Codifica Reed-Solomon `RS(28, 22)` su `GF(256)` (`js/sandbox_viewer.js` `v1.6.3.0`):** <br> Integrato il calcolo di parità `computeEccParity6` su campo di Galois `GF(256)` (`polinomio primitivo 0x11d`) all'interno di `buildPayload32`: sui primi **22 byte** del payload vengono calcolati **6 byte di ridondanza ECC** (posizioni `22..27`), affiancati dal controllo di integrità **CRC32** finale (posizioni `28..31`), rendendo il watermark forense 64×64 resiliente fino a **3 byte corrotti** da compressione JPEG, ridimensionamento o rumore fotografico.

   - ℹ️ **Perché è stato fatto:** consente di recuperare il watermark forense anche quando compressione o acquisizione fotografica alterano alcuni byte del payload.

<br>

- 🪳🫆🔐 **Supporto Esteso Derivazione `DEV-ID` (`deriveProfileDevIdFromPin`):** <br> Affiancato al `deviceSalt` già precalcolato il supporto alla derivazione diretta da oggetto `{ pin, profile }` tramite **HMAC-SHA256** (`PANZER_PA_FORENSIC_WATERMARK_HMAC_V1`) con azzeramento dei buffer sensibili nel blocco `finally`.

   - ℹ️ **Perché è stato fatto:** permette di calcolare in modo coerente l'identificativo forense del profilo legandolo al PIN e bonificando i dati sensibili.
 
- 🪳💧🫆 **Watermark Forense Strategico a Blocchi 64×64 & Carico 32 Byte (`js/sandbox_viewer.js` `v1.6.3.0`):** <br> Aggiunta l'impressione del watermark forense (`bakeForensicWatermark` / `bakeImageBufferWithWatermark`) su immagini e pagine PDF rasterizzate tramite matrice ripetitiva 64×64 (`256` sub-celle 4×4 con peso a campana e ordinamento `Mulberry32`) modulata per blocco (luminanza, varianza, gradiente e prossimità al centro), con payload compatto da **32 byte** protetto da **CRC32 + Reed-Solomon ECC** (`versione 3`, `OS`, `Touch`, `core`, `DEV-ID` 4 byte, `SID` 3 byte, timestamp secondi dal `2020-01-01`, codice ente UTF-8 fino a 8 byte, `CRC32` big-endian e **6 byte** di parità `Reed-Solomon`) e zeroization del pattern in `finally`.

   - ℹ️ **Perché è stato fatto:** assicura la tracciabilità forense dei contenuti visualizzati distribuendo l'informazione in modo robusto e ripulendo i buffer usati per generarla.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.6.2 & SANDBOX VIEWER v1.6.2.3 (<code>🫆🔐 DEV-ID Forense HMAC, Watermark 64×64, MessageChannel & Anti-Tampering</code>)</strong></summary>

<br>

- 🫆🔐 **Derivazione & Persistenza DEV-ID Forense Legato al PIN (`app.js` `v2.4.6.2`):** <br> Introdotta `getOrCreateBrowserProfileSalt(pin)` che, alla creazione del caveau, calcola il `DEV-ID` deterministico a 4 byte (`8` caratteri hex) tramite **HMAC-SHA256** del PIN (con dominio `PANZER_PA_FORENSIC_WATERMARK_HMAC_V1`) combinato con i parametri fisici invarianti della postazione (`core`, `RAM`, `touch`, `schermo`, `colorDepth`, `platform`, `timeZone`), bonifica i buffer sensibili in `finally`, persiste il valore su `localStorage` e `OPFS` con riallineamento incrociato, stampa il `DEV-ID` nel registro IT e lo invia al visore (`deviceSalt`), affiancando tetto massimo di consultazione del visore (`VIEWER_MAX_SESSION_MS`) e avvisi dedicati di sessione/caveau.

   - ℹ️ **Perché è stato fatto:** lega l'identificativo forense al PIN e alla postazione con persistenza ridondante e limiti di durata per la consultazione nel visore.

<br>

- 💧🫆 **Watermark Forense Strategico a Blocchi 64×64 & Carico 32 Byte (`js/sandbox_viewer.js` `v1.6.2.3`):** <br> Aggiunta l'impressione del watermark forense (`bakeForensicWatermark` / `bakeImageBufferWithWatermark`) su immagini e pagine PDF rasterizzate tramite matrice ripetitiva 64×64 (`256` sub-celle 4×4 con peso a campana e ordinamento `Mulberry32`) modulata per blocco (luminanza, varianza, gradiente e prossimità al centro), con payload compatto da **32 byte** protetto da **CRC32** (`versione 2`, `OS`, `Touch`, `core`, `DEV-ID` 4 byte, `SID` 3 byte, timestamp secondi dal `2020-01-01`, codice ente UTF-8 fino a 14 byte e `CRC32` big-endian) e zeroization del pattern in `finally`.

   - ℹ️ **Perché è stato fatto:** incorpora un marcatore forense compatto e verificabile sulle immagini e sulle pagine PDF renderizzate.

<br>

- 🔌🛡️ **Canale `MessageChannel` Autenticato, PDF Ibrido & Kill-Switch DOM (`js/sandbox_viewer.js` `v1.6.2.3` & `app.js` `v2.4.6.2`):** <br> Introdotta la porta dedicata `MessageChannel` autenticata con `nonce` (`PANZER_ATTACH_CHANNEL` / `PANZER_CHANNEL_READY`), la modalità PDF ibrida con buffer completi in RAM e finestra attiva anti-salto sullo scroll, la segnalazione attività con throttle (`PANZER_ACTIVITY`) e il kill-switch anti-tampering sul DOM (`MutationObserver` su `#panzer-viewer-root` con segnalazione `PANZER_VIEWER_ERR: DOM_TAMPER_DETECTED` e bonifica immediata `sealAndWipeViewer`).

   - ℹ️ **Perché è stato fatto:** rende più sicuro lo scambio di messaggi con il visore, migliora la navigazione nei PDF e chiude/bonifica la vista in caso di manomissioni del DOM.

- 🪳 **BUG FIX: Generali...**

   - ℹ️ **Perché è stato fatto:** risolve piccole incongruenze di funzionamento tra dashboard e visore.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.6.0 (<code>❄️🛡️ Deep Freeze Ricorsivo & Intestazioni 📚✨ JSDoc con Emoji</code>)</strong></summary>

<br>

- ❄️🛡️ **Congelamento Ricorsivo con `deepFreeze` (`app.js` `v2.4.6.0`):** <br> Introdotta la funzione ricorsiva `deepFreeze(obj)` per sigillare a runtime l'oggetto di configurazione `PIN_MODAL_THEME` e tutte le sue proprietà/oggetti annidati, rafforzando l'immutabilità contro manomissioni UI e *prototype pollution*.

   - ℹ️ **Perché è stato fatto:** impedisce modifiche accidentali o malevole ai parametri del tema a runtime.

<br>

- 📚✨ **Documentazione JSDoc con Emoji sulle Funzioni (`app.js` `v2.4.6.0`):** <br> Aggiunte intestazioni JSDoc descrittive (con parametri, tipi di ritorno ed emoji identificative) sulle funzioni del controller per migliorare leggibilità e manutenibilità.

   - ℹ️ **Perché è stato fatto:** facilita la lettura del codice e la manutenzione da parte di chi interviene sul modulo.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.5.0 & SDK v2.3.9.3 (<code>🔔🔒 Avviso Chiusura Caveau, Avviso Inattività Visore, Isolamento PDF.js & Lifecycle Sessione</code>)</strong></summary>

<br>

- 🔒📄 **Isolamento Esecutivo di PDF.js nel Visore Sandbox (`app.js` `v2.4.5.0` & `js/sandbox_viewer.js` `v1.0.3.0`):** <br> Spostati caricamento ed esecuzione di **PDF.js 6.2.108** (`js/pdf_min.js`, `js/pdf_worker_min.js` e risorse `js/pdfjs/`) dal contesto principale di `app.js` direttamente all'interno del visore isolato `js/sandbox_viewer.js` (`iframe` `sandbox="allow-scripts"`): `app.js` invia i dati binari via `postMessage` con `nonce`, mentre il parsing PDF e il rendering pagina-per-pagina avvengono interamente nel perimetro sandboxato del visore senza esporre il DOM principale.

   - ℹ️ **Perché è stato fatto:** mantiene il parsing e il rendering dei PDF separati dal contesto principale dell'applicazione.

<br>

- 🔒🔔 **Avviso Dedicato per Chiusura del Caveau (`app.js` `v2.4.5.0` & `SDK.js` `v2.3.9.3` / `VaultManager v1.2.3`):** <br> Introdotto l'avviso dedicato quando il Caveau viene chiuso (per blocco/scadenza sessione, background lock o disattivazione), allineando notifica all'utente, apertura del modale di sblocco PIN/Passkey e pulizia dello stato senza doppi avvisi o ri-prompt spurii, includendo il generatore PIN a 32 caratteri in setup (conferma post-copia e bonifica temporanea) e la gestione coerente di refresh e cambio stato del Service Worker.

   - ℹ️ **Perché è stato fatto:** rende chiaro all'utente quando il caveau si chiude ed evita sovrapposizioni tra modali o notifiche duplicate.

<br>

- 👁️⏳ **Avviso Dedicato per Inattività del Visore (`app.js` `v2.4.5.0`, `SDK.js` `v2.3.9.3` & `js/sandbox_viewer.js` `v1.0.3.0`):** <br> Introdotto l'avviso dedicato quando il visore va in inattività (`VIEWER_IDLE_MS`), informando l'utente della chiusura/messa in sicurezza del visore e bonificando risorse, DOM (`replaceChildren()`) e buffer binari (`Uint8Array.fill(0)`) tramite `PANZER_CLEAR_VIEWER` con controllo rigoroso su `event.source === window.parent`, `event.origin` e `nonce` (`PANZER_VIEWER_ERR`).

   - ℹ️ **Perché è stato fatto:** chiude e ripulisce la vista quando il visore resta fermo oltre la soglia prevista, avvisando l'utente con un messaggio dedicato.

<br>

- 🔐🔄 **Coordinamento Sblocco PIN / Passkey PRF & Stato Caveau (`app.js` `v2.4.5.0` & `SDK.js` `v2.3.9.3`):** <br> Allineato il flusso di sblocco tra `onPromptPin`, `_promptUnlockIfLocked`, `initVaultCheck` e `handleForegroundVaultResume`, aggiornando coerentemente `_lastUnlockCompletedAt` e i flag di stato di blocco/visibilità per evitare doppi prompt o ri-blocchi spurii, sincronizzando i timer (`INACTIVITY_LIMIT_MS`, `BACKGROUND_LOCK_MS`, `VIEWER_IDLE_MS`), rafforzando il controllo origine sui messaggi SW con pulizia dei listener temporanei e consolidando `.fill(0)` e slicing esatto (`byteOffset` / `byteLength`) sui buffer sensibili (`prfOutputCopy`, `saltBytes` e copie/viste temporanee).

   - ℹ️ **Perché è stato fatto:** riduce conflitti tra i diversi punti di controllo dello sblocco e garantisce una gestione ordinata di timer, eventi e buffer.

<br>

- 🪳🎲️ Validazione Pattern sul Generatore PIN a 32 Caratteri e Cambio PIN (`app.js` `v2.4.5.0`)
   * ✅🎲 **Validazione in generazione (`generateRandomStrongPin32`):** integrata la verifica tramite `validateNonTrivialPinString(pinStr).valid` — con limite di tentativi e bonifica zero-byte dei buffer temporanei — affinché il PIN casuale generato rispetti i requisiti di robustezza già in fase di creazione.

     - ℹ️ **Perché è stato fatto:** assicura che anche i PIN generati automaticamente rispettino i criteri di complessità richiesti.
   * 📊♻️ **Riutilizzo nel cambio PIN:** la stessa logica di validazione viene impiegata anche durante il flusso di cambio PIN per garantire uniformità dei controlli di sicurezza.

     - ℹ️ **Perché è stato fatto:** applica gli stessi criteri di robustezza sia alla creazione iniziale sia alla modifica del PIN.

- 🪳 **BUG FIX: Generali...**

   - ℹ️ **Perché è stato fatto:** corregge piccole imperfezioni sui flussi di interfaccia e gestione stato.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.4.4.2 (<code>🎲🔑 Generatore PIN 32 Caratteri, Conferma Post-Copia & Bonifica Zero-Trust</code>)</strong></summary>

<br>

- 🪳 `app.js` (`🎲🔑 Generatore Random PIN (32) in Setup & Bonifica Zero-Trust`):

  <br>

  - 🎲🔐 **Generatore PIN a 32 Caratteri (`showPinModal` -> `mode === 'setup'`):** Aggiunto il pulsante `🎲 Genera random PIN (32)` sotto `Crea Caveau Cifrato` con pannello interno nella stessa card (campo `readOnly`, toggle `👁️`, `📋 Copia PIN (32)`, avviso con richiamo alla pulizia della clipboard su Android/iOS/Windows/macOS/Linux, checkbox `☑️` attivata solo dopo copia e `🧹 Pulisci e torna alla creazione` per precompilare i campi e bonificare il riquadro temporaneo).

    - ℹ️ **Perché è stato fatto:** aiuta a creare PIN lunghi in modo comodo incoraggiando la copia e la pulizia dei dati temporanei.

  <br>

  - 🧾 **Perché e benefici:** Riduce l'errore umano nella creazione di PIN lunghi e complessi, riduce le distrazioni bloccando la conferma finché il PIN non è stato copiato e bonifica i dati temporanei prima di proseguire.

    - ℹ️ **Perché è stato fatto:** accompagna il flusso di generazione con passaggi guidati per ridurre sviste durante l'inizializzazione.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ v2.4.4.0, SANDBOX VIEWER v1.0.3.0 & SDK v2.3.9.0 (<code>⏱️🔒 Blocco Background 60s, Refresh Integro, Hardening Visore & Sincronizzazione Sessione</code>)</strong></summary>

<br>

- 🔒👁️ **SANDBOX VIEWER v1.0.3.0 (`🛡️ Bonifica Risorse & Isolamento Eventi`):**

  <br>

  - 🧹 **Bonifica Completa Risorse e Buffer alla Chiusura (`PANZER_CLEAR_VIEWER`):** Rafforzata la pulizia dei contenitori DOM e il rilascio/azzeramento dei riferimenti binari (`Uint8Array.fill(0)`) prima di svuotare la vista del visore.

    - ℹ️ **Perché è stato fatto:** assicura che i contenuti visualizzati vengano ripuliti in modo completo quando il visore viene chiuso.

  <br>

  - 🔒 **Controllo Rigoroso Origine e Nonce:** Mantenuta la verifica stringente su `event.source === window.parent`, `event.origin` e `nonce` di sessione su ogni messaggio (`PANZER_RENDER_VIEWER`, `PANZER_CLEAR_VIEWER`), con segnalazione esplicita di errore (`PANZER_VIEWER_ERR`) in caso di payload non valido.

    - ℹ️ **Perché è stato fatto:** impedisce che messaggi privi di validazione o provenienti da origini non attese alterino il visore.

<br>

- 🪳 **APP v2.4.4.0 (`🔒🛡️ Sincronizzazione Stato Caveau, Sblocco, Refresh & Watchdog`):**

  <br>

  - 🔐 **Gestione Allineata dello Stato Caveau / Blocco & Refresh:** Aggiornato il coordinamento tra stato del caveau, apertura del modale PIN/Passkey e ciclo di vita della sessione all'avvio, al refresh (senza chiusure spurie) e al rientro in primo piano / cambio stato del Service Worker (`controllerchange` / `pageshow` / `visibilitychange`), evitando aperture duplicate o stalli quando il caveau risulta bloccato.

    - ℹ️ **Perché è stato fatto:** mantiene il comportamento dell'interfaccia allineato allo stato reale del caveau durante ricaricamenti e cambi di stato.

  <br>

  - 🐺 **Allineamento Watchdog Stiva & Risincronizzazione:** Perfezionata la reazione della Dashboard ai controlli di integrità su `PWA_Vault` e `Cache Storage`, mantenendo coerenti i badge di stato, i log e i flussi di ripristino/risincronizzazione.

    - ℹ️ **Perché è stato fatto:** evita disallineamenti visivi o operativi quando cambiano le condizioni di integrità o cache.

<br>

- 🔑🧬 **SDK v2.3.9.0 (`⏱️🛡️ Background Lock 60s su Chrome Mobile, Refresh Sicuro, Bridge IPC, Anti-Doppio Prompt PIN/Passkey & Fallback PRF`):**

  <br>

  - 🪳⏱️ **Blocco in Background Dopo 60s su Desktop e Mobile (`_initListeners`, `_handleForegroundResume`, `_lockForBackground`):** Rimossa la chiusura distruttiva su `pagehide` durante i normali refresh; introdotti il timestamp persistente in `localStorage` (`panzer_hidden_at_v1`, `panzer_vault_locked_v1`) e la combinazione `visibilitychange` + `pageshow` + `focus` con guardia anti-duplicato (`_lastResumeHandledAt`) e tracciamento reale dell'uscita in background (`_wentHiddenInSession`, `_lastHiddenAt`) per rilevare il rientro dopo almeno 60 secondi anche quando Chrome mobile congela i timer JS, attivando il blocco già al primo rientro.

    - ℹ️ **Perché è stato fatto:** consente di applicare il blocco dopo 60 secondi in background anche quando i timer in memoria vengono sospesi dal browser mobile, evitando blocchi indesiderati durante un normale refresh.

  <br>

  - 🪳🛡️ **Prevenzione Doppio Prompt PIN/Passkey Offline e al Rientro (`_promptUnlockIfLocked`, `_activeUnlockPromise`):** Introdotto un controllo preventivo sullo stato reale del caveau (`checkStatus`) e sullo sblocco appena completato (`_lastUnlockCompletedAt` vs `_lastHiddenAt`), abbinato a una guardia *single-flight* (`_isUnlockPromptActive`, `_activeUnlockPromise`) e al dispatcher centralizzato su `onPromptPin`, impedendo richieste duplicate o ri-blocchi accidentali tra Service Worker, `PanzerVaultManager` e UI dell'app (inclusa la gestione silenziosa dell'inattività a scheda nascosta).

    - ℹ️ **Perché è stato fatto:** evita che più eventi ravvicinati aprano più volte la richiesta di sblocco o ri-blocchino subito una sessione appena sbloccata.

  <br>

  - 🔄 **Allineamento Comandi IPC e Stato Caveau:** Aggiornato il bridge di `PanzerVaultManager` per gestire con maggiore precisione gli esiti di `CHECK_VAULT_STATUS`, `SUBMIT_PIN`, `CHANGE_PIN`, `LOCK_VAULT`, `UNLOCK_PRF` e `REGISTER_PRF` senza lasciare stati pendenti o chiavi/buffer non bonificati in caso di errore o annullamento, eliminando anche definizioni duplicate interne.

    - ℹ️ **Perché è stato fatto:** rende più ordinata la comunicazione con il Service Worker e riduce gli stati residui in caso di annullamento o errore.

  <br>

  - 🧹 **Bonifica Buffer Sensibili nei Percorsi di Errore/Fallback:** Rafforzato l'azzeramento preventivo (`fill(0)`) dei buffer PIN/PRF e dei dati temporanei nei blocchi `finally` e nei percorsi di fallback.

    - ℹ️ **Perché è stato fatto:** assicura la pulizia dei dati sensibili anche quando un'operazione termina con errore o ripiega su un percorso alternativo.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.3.5 & SDK v2.3.8.3 (<code>🛡️🔐 Controllo Stato Caveau & Bonifica RAM/PRF</code>)</strong></summary>

<br>

- 🔒👁️ NOVITÀ SANDBOX VIEWER v1.0.2.0 (`🚫 Blocco Interazioni`) :

  <br>

  - 🚫🖱️ **Blocco `contextmenu`, `dragstart`, `selectstart` via `addEventListener`:** <br> Gli attributi inline (`oncontextmenu`, `ondragstart`, `onselectstart`) sul `<body>` del `srcdoc` erano bloccati dalla CSP senza effetto. I listener sono ora registrati dentro il visore.

    - ℹ️ **Perché è stato fatto:** applica effettivamente il blocco delle interazioni all'interno del visore nel rispetto della CSP.

<br>

- 🪳 `app.js` (`🔒👁️ Visore Sandbox Offline`) :

  <br>

  - 🔒📥 **Script del Visore Letto dal Contesto Principale (`renderAndMountSandbox`):** <br> Con `sandbox="allow-scripts"` l'iframe ha origine opaca e non è controllato dal Service Worker: offline `js/sandbox_viewer.js` non si caricava e non arrivava alcun `PANZER_RENDER_ACK`. Lo script ora viene letto da `app.js` ( *quindi servito dal SW e decifrato dal Bunker* ) e incorporato nel `srcdoc` come `data:` URL, già ammesso da `script-src`. L'iframe resta **opaco**, senza `allow-same-origin` e senza hash CSP da rigenerare.

    - ℹ️ **Perché è stato fatto:** permette al visore di funzionare anche offline pur mantenendo l'isolamento dell'iframe.

<br>

- 🛡️ **Allineamento Controllo Stato Caveau all'Avvio (`app.js` `v2.4.3.5`):** <br> Introdotta la guardia anti-rientro `vaultCheckRunning` su `initVaultCheck()`, il controllo su `pageshow` (`event.persisted`) e l'ascolto di `controllerchange` sul Service Worker per aprire tempestivamente il modale di setup o sblocco PIN quando non già visibile.

   - ℹ️ **Perché è stato fatto:** evita verifiche sovrapposte all'avvio e intercetta prontamente i cambi di stato o di controller.

<br>

- 🔐🧬 **Hardening & Bonifica Buffer PRF (`SDK.js` `v2.3.8.3`):** <br> Rafforzata la bonifica dei buffer sensibili in `PanzerVaultManager` (`prfOutputCopy`, `challenge`, `userId`, `credIdCopy`, `saltCopy`, `prfCopy`, `pinBytes`, `prfSalt`) nei blocchi `try/finally` e garantito lo zero-out preventivo del `prfBuffer` in `_sendPrfUnlockToSW` in caso di mancata disponibilità del controller o buffer non valido.

   - ℹ️ **Perché è stato fatto:** riduce la permanenza in memoria dei dati usati per la verifica o registrazione PRF anche in caso di errore.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.3.4, SANDBOX VIEWER v1.0.1.0 & SDK v2.3.8.2 (<code>🧹🛡️ Bonifica DOM Senza innerHTML & Hardening Visore</code>)</strong></summary>

<br>

- 🧹 **Eliminazione Completa di `innerHTML` (`app.js` `v2.4.3.4` & `js/sandbox_viewer.js` `v1.0.1.0`):** <br> Sostituiti tutti gli svuotamenti e i montaggi HTML tramite `replaceChildren()` e `DocumentFragment` in `renderStorageTable` (riga vuota e badge di stato cache), `btnClearLog`, `showPinModal` / flusso PRF e nel visore `js/sandbox_viewer.js` (`PANZER_CLEAR_VIEWER`, `PANZER_RENDER_VIEWER` e montaggio pagine PDF).

   - ℹ️ **Perché è stato fatto:** evita l'inserimento di markup HTML tramite `innerHTML` e semplifica la pulizia dei nodi DOM.

<br>

- 🔒👁️ **Aggiornamento Visore Isolato `js/sandbox_viewer.js` (`v1.0.1.0`):** <br> Allineata la versione del modulo `js/sandbox_viewer.js` con bonifica DOM nativa (`replaceChildren()` / `DocumentFragment`) mantenendo invariati il controllo `nonce`, la verifica `event.source === window.parent`, la sigillatura `channelSealed`, la revoca degli Object URL e la gestione zoom/panning.

   - ℹ️ **Perché è stato fatto:** allinea il modulo del visore alle nuove modalità di pulizia DOM senza alterarne le regole di sicurezza e interazione.

<br>

- 🪳 **Bug Fix: SDK (`v2.3.8.2`)**

   - ℹ️ **Perché è stato fatto:** corregge alcune piccole anomalie del modulo SDK.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.3.3 & SANDBOX VIEWER v1.0.0.4 (<code>🔒👁️ Visore Sandbox CSP, Handshake Nonce, Zoom & Panning</code>)</strong></summary>

<br>

- 🔒👁️ **Visore Isolato con `srcdoc` e Modulo `js/sandbox_viewer.js` (`v1.0.0.4`):** <br> Separato il codice del visore nel file esterno `js/sandbox_viewer.js` (incluso in `getDefinedCoreAssets` in `app.js` `v2.4.3.3`) con `iframe` `sandbox="allow-scripts"` senza script inline.

   - ℹ️ **Perché è stato fatto:** separa il codice del visore in un modulo dedicato e mantiene l'esecuzione isolata.

<br>

- 🤝📩 **Handshake su `nonce` & Trasferimento `ArrayBuffer`:** <br> Sincronizzazione tramite `PANZER_VIEWER_READY`, `PANZER_RENDER_VIEWER`, `PANZER_RENDER_ACK`, `PANZER_VIEWER_ERR` e `PANZER_CLEAR_VIEWER` con invio di copie `ArrayBuffer` (`.slice(0)` e `pageBlob.arrayBuffer()`).

   - ℹ️ **Perché è stato fatto:** coordina il passaggio dei dati al visore verificando l'abbinamento di sessione tramite `nonce`.

<br>

- 🔭🖐️ **Zoom Stabile (`1.0`–`3.0`) e Panning Desktop/Mobile:** <br> Ripristino pulito al `100%`, trascinamento tramite pointer/touch quando `zoom > 1.0` e soglia minima di `currentZoom` fissata a `1.0` sui pulsanti `+`/`-`.

   - ℹ️ **Perché è stato fatto:** rende più agevole l'ispezione ravvicinata dei documenti su schermi touch e desktop.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.8.1 & APP v2.4.3.1 (<code>🔐🧬 WebAuthn PRF & Fallback Multilivello</code>)</strong></summary>

<br>

- 🔐🧬 **Sblocco e Registrazione WebAuthn PRF (`SDK v2.3.8.1`):** <br> Aggiunti in `PanzerVaultManager` i metodi `canUsePrf()`, `_getPrfConfigFromSW()`, `_sendPrfUnlockToSW()`, `unlockVaultWithFallback()` e `registerPrfCredential()` con fallback automatico su authenticator esterni (`USB/NFC/QR`), gestione dei casi senza `prf` in creazione, ripiego sicuro sul PIN e bonifica dei buffer in RAM.

   - ℹ️ **Perché è stato fatto:** permette di usare le passkey dove supportate con un ripiego ordinato verso il PIN quando necessario.

<br>

- 🎛️ **UI Passkey / Biometria & Gestione Scheda (`APP v2.4.3.1`):** <br> Aggiornato `showPinModal` con la modalità `register-prf`, il pulsante di sblocco rapido via Passkey/Biometria nella schermata `unlock`, il flusso post-setup per associare una Passkey e il controllo del ciclo di vita scheda (`panzer_tab_active` e blocco su `beforeunload`).

   - ℹ️ **Perché è stato fatto:** integra nella dashboard le opzioni di registrazione e sblocco con Passkey e il controllo del ciclo di vita della scheda.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.8 (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🪳🔑 **Bug fix, gestione chiave di sessione, allineata al SW.**

   - ℹ️ **Perché è stato fatto:** allinea la gestione della sessione tra SDK e Service Worker.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.7 & APP v2.4.2 ( <code>🔄📊 GUI DashBoard & PanzerVaultManager PIN Integration</code> )</strong></summary>

<br>

- 🔏🔒 **PanzerVaultManager & Gestione Sessione PIN ( SDK v2.3.7 ) :** <br> Implementazione del gestore di sicurezza per il timer di inattività a 10 minuti (con auto-lock della RAM), il bridge IPC asincrono e la gestione trasparente del wrapping della chiave basato su PIN (`wrapped_master_key`).

   - ℹ️ **Perché è stato fatto:** centralizza la gestione della sessione con PIN e il blocco automatico dopo un periodo di inattività.

<br>

- 🛡️ **Risoluzione Stallo Post-Refresh ( `initVaultCheck` & `app.js` v2.4.2 ) :** <br> Ottimizzazione del controllo dello stato del caveau all'avvio: se il sistema rileva che la stiva è configurata ma bloccata dopo un refresh ( `unlocked: false` ), forza l'apertura immediata del modale di sblocco PIN ( `showPinModal('unlock')` ), eliminando lo stallo indefinito sul log *"In attesa dell'avvio del modulo applicativo PA..."*.

   - ℹ️ **Perché è stato fatto:** evita che l'applicazione resti in attesa all'avvio quando il caveau risulta già configurato ma bloccato.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.4.0 (<code>🔄📊 GUI DashBoard</code>)</strong></summary>

<br>

- 🔒 **Visore Sandbox Protetto (`openInSandbox`):** *Fix, apertura immediata del visore con loader di attesa del caricamento del PDF rasterizato.*

   - ℹ️ **Perché è stato fatto:** offre un riscontro visivo immediato durante il caricamento e la rasterizzazione del PDF.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.8 (<code>🔄📊 GUI DashBoard & Sandbox</code>)</strong></summary>

<br>

- 🔒 **Visore Sandbox Protetto (`openInSandbox`):** <br> Isolamento tramite `iframe` (`sandbox="allow-scripts"`) e zoom universale istantaneo su Blob rasterizzato.

   - ℹ️ **Perché è stato fatto:** isola il visore e consente di ingrandire rapidamente le pagine rasterizzate.

<br>

- 💻 **Gestione Sicura RAM (`closeSandbox`):** <br> Controllo `!activeRawBuffer.detached` e sanitizzazione Heap con `Uint8Array.fill(0)` prima del rilascio definitivo.

   - ℹ️ **Perché è stato fatto:** ripulisce i buffer ancora attivi prima di chiudere il visore.

<br>

- ❄️ **Deep Freeze:** <br> Configurazioni e manifesto PA congelati in sola lettura all'avvio.

   - ℹ️ **Perché è stato fatto:** protegge le configurazioni iniziali da modifiche a runtime.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.6 (<code>🐺🗄️ Watchdog & Hardening</code>)</strong></summary>

<br>

- 🛡️ **Watchdog Integrità Stiva Anti-Wipe:** <br> Protezione intelligente contro lo svuotamento imprevisto della memoria, resilienza al riavvio e popup di ripristino guidato con un click.

   - ℹ️ **Perché è stato fatto:** aiuta a rilevare e gestire eventuali svuotamenti inattesi della cache o della stiva.

<br>

- 🪨 **Hardening GUI DashBoard (`app.js`):** <br> Aggiornamenti di sicurezza sull'interfaccia.

   - ℹ️ **Perché è stato fatto:** rafforza la gestione dei dati e dei controlli nell'interfaccia della dashboard.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.4 (<code>🪨 Hardening</code>)</strong></summary>

<br>

- 🔒 **Immutabilità Totale (`Object.freeze`):** <br> Sigillatura dei modali di blocco (`incognitoBlocker`, `cacheWipeBlocker`, `purgeSuccessBlocker`), dei Core Assets e del payload IPC (`safePayload`).

   - ℹ️ **Perché è stato fatto:** impedisce alterazioni a runtime delle strutture di blocco e dei dati scambiati.

<br>

- 💻 **Dashboard Client Hardening (`app.js`):** <br> Sanitizzazione input di ricerca (`filterQuery`) da caratteri di controllo ASCII e sostituzione di `innerHTML` con `document.createElement` e `textContent` in `renderStorageTable` per prevenire DOM-based XSS.

   - ℹ️ **Perché è stato fatto:** riduce il rischio di iniezioni DOM nella visualizzazione dei contenuti in cache.

</details>

<br>

<details>
<summary><strong>🪳 Bug Fix v2.3.3 (<code>app.js</code>)</strong></summary>

<br>

- ⚡ Ottimizzazione delle prestazioni visive di `renderStorageTable()` su dispositivi datati tramite `DocumentFragment`.

   - ℹ️ **Perché è stato fatto:** riduce i reflow durante l'aggiornamento della tabella su dispositivi meno potenti.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.2 (<code>➕🔄 Ciclo di Vita & Modali</code>)</strong></summary>

<br>

- ⚡ **Controllo Ciclo di Vita:** <br> Aggiunta opzione `autoInit` nel costruttore e metodo pubblico `destroy()` per la pulizia sicura di timer ed event listener.

   - ℹ️ **Perché è stato fatto:** consente di controllare l'inizializzazione e ripulire risorse e listener quando necessario.

<br>

- 🧱 **Motore Grafico Modale Unificato (`_renderModalBlocker`):** <br> Gestione centralizzata dei modali e ripristino automatico dello scroll.

   - ℹ️ **Perché è stato fatto:** uniforma la visualizzazione dei modali di blocco e ripristina correttamente lo scorrimento della pagina.

<br>

- 📚 **JSDoc Completo:** <br> Integrazione di `@typedef`, `@param`, `@returns` per supporto IntelliSense negli IDE.

   - ℹ️ **Perché è stato fatto:** migliora la documentazione delle interfacce e l'assistenza durante lo sviluppo.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3 (<code>➕🔄 Funzionalità</code>)</strong></summary>

<br>

- 🐺🗄️ **Watchdog Integrità Stiva:** <br> Monitoraggio periodico della cache con popup personalizzabile per purga volontaria o involontaria.

   - ℹ️ **Perché è stato fatto:** permette di verificare periodicamente la presenza dei dati e guidare l'utente in caso di svuotamento.

<br>

- 🕵️‍♂️ **Rilevamento Incognito Selettivo:** <br> Controllo mirato esclusivamente su motori Chromium/Blink.

   - ℹ️ **Perché è stato fatto:** applica il controllo solo sui browser per cui è previsto, riducendo falsi riscontri altrove.

<br>

- 🌐🔄 **Gestione Rete Resiliente:** <br> Badge dinamico On-line/Off-line e auto-risincronizzazione della stiva al ritorno della rete.

   - ℹ️ **Perché è stato fatto:** aggiorna lo stato di connessione e riprende l'allineamento quando torna la rete.

<br>

- 📌🗄️ **Prefisso Cache Parametrico:** <br> Gestione centralizzata (`PA_PANZER_ENGINE_v` / `user_PA_PANZER_ENGINE_v`).

   - ℹ️ **Perché è stato fatto:** semplifica l'aggiornamento e la distinzione dei nomi delle cache tra versioni.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.1 (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🔧 Fix generali su `SDK.js`, `ServiceWorker.js`, Sandbox Visore, Sync Stiva Bunker e aggiornamento GUI Dashboard (`app.js`).

   - ℹ️ **Perché è stato fatto:** allinea e stabilizza i diversi moduli dopo le modifiche introdotte nella versione.

</details>

</details>

<br>

<details>
<summary><strong>🧪🛠️ Espandi Changelog <br> TOOL SPERIMENTALE BREEAB ( <code>Break Tool — Sperimentale</code> )</strong></summary>

<br>

- 🧪 **Break Tool (Sperimentale):** <br> Introdotto uno strumento sperimentale di interruzione/breakpoint per test controllati, ispezione dello stato e verifica dei flussi di diagnostica.

   - ℹ️ **Perché è stato fatto:** consente di isolare e verificare in sicurezza stati intermedi senza alterare la catena forense principale.

- ⚠️ **Stato di rilascio & cautela:** <br> Comportamento, opzioni e formati di output sono soggetti a variazioni o rimozione nei rilasci futuri; da utilizzare esclusivamente in ambienti di test/collaudo.

</details>

<br>

<details>
<summary><strong>🔍🧪 Espandi Changelog <br> TOOL 🔬🧬 FORENSE OFFLINE & AUDIT BREAK-GLASS PIN ( <code>PANZER_ANALISI_FORENSE_DEMO.html</code> )</strong></summary>

<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v4.5 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code> — aggancio 🟦 «Zone piatte» per loghi complessi)</strong></summary>

<br>

- 🟦🔬 **Nuovo aggancio «Zone piatte» (<code>runFlatLock</code>, <code>flatPlanes</code>, <code>flatPeriods</code>, <code>flatFold</code>):** <br> Eseguito **prima** della griglia sullo screenshot originale. Esclude i bordi del disegno (maschera sul gradiente, soglie 30 e 60), stima il passo del reticolo con autocorrelazione FFT sulle sole zone uniformi (fino a 4 candidati, poi affinati) e ripiega in 64×64 la media di **tutti** i pixel piatti, senza ridurre prima l'immagine. Lavora sul canale **rosso** e poi sul **verde**; sugli screenshot verticali esclude le fasce alta e bassa (barre del telefono e del browser).

  - ℹ️ **Cosa fa:** recupera il watermark da screenshot di **loghi complessi** ingranditi, dove la trama a schermo diventa grande (circa 240–380 px nei casi provati) e il ripiegamento sull'immagine ridotta non bastava.

  - ℹ️ **Perché è stato fatto:** la riduzione dell'immagine scartava gran parte del segnale debole e vi mescolava i bordi del logo.

<br>

- 🧵⚡ **Un solo worker dedicato (<code>skipFlat</code>):** <br> In **🧭 Progressiva Completa** la ricerca «Zone piatte» gira solo nel primo dei 6 worker, per non ripetere lo stesso calcolo; gli altri proseguono con la catena consueta. Con un profilo singolo viene eseguita in testa alla catena.

<br>

- 🧪 **Esito di verifica (screenshot Android 1185×2576, browser desktop):** <br>

  | Screenshot | Esito | Tempo |
  |---|---|---|
  | Logo, zoom ridotto | ✅ CRC32 valido | 4 s |
  | Logo, zoom medio | ✅ CRC32 valido | 13 s |
  | Logo, zoom medio (seconda sessione) | ✅ CRC32 valido | 11 s |
  | Pagina di testo | ✅ CRC32 valido | 4 s |
  | Logo, zoom molto forte | ❌ non decodificato | — |

<br>

- ⚠️ **Limiti noti:** <br> A zoom molto forte nello schermo entrano troppo pochi quadri di trama e il segnale non basta. Quando la fase non trova nulla, aggiunge circa un minuto (misurato su desktop) prima delle ricerche precedenti; su telefono i tempi possono essere più lunghi.

<br>

- 🔒 **Retrocompatibilità:** <br> Formato payload 32 byte, ECC `RS(28, 22)`, CRC32, HMAC Break-Glass e profili di scansione restano invariati.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v4.4 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code> — Multi Web Worker parallelo &amp; UI stile Break-Glass)</strong></summary>

<br>

- 🧵⚡ **Multi Web Worker sulla scansione pesante (`forensicWorkerPool`, `runInForensicWorker`):** <br> L’interfaccia resta sul main thread; il carico forense gira in Worker. Con profilo **🧭 Progressiva Completa (`gradual_all`)** vengono avviati in parallelo fino a **6 worker** (⚡ Rapida, 🛰️ Robusta, 🧩 Segmentata, 📱 Schermo, 🧠 Adattiva, 📸 Fotografica), ciascuno con copia indipendente del buffer RGBA. Il **primo CRC32 valido vince** e gli altri worker vengono terminati subito (`finishAll` / `abortForensicWorker`). Gli altri profili restano su un singolo Worker con transfer del buffer (come in v4.3). Blob URL del motore (`forensicShared` + `forensicEngine`) riusato tra avvii; bonifica «Interrompi e bonifica» termina l’intero pool.

  - ℹ️ **Cosa fa:** sfrutta i multi-core del dispositivo per ridurre il tempo wall-clock della Progressiva Completa, specialmente quando l’hit non arriva al primo profilo.

  - ℹ️ **Perché è stato fatto:** un solo Worker saturava un solo core; le unità di lavoro (profili indipendenti con early-exit sul CRC) sono parallelizzabili senza alterare payload, ECC o CRC32.

<br>

- 🎨🖥️ **UI ispirata a Break-Glass Vault Extractor (solo stile):** <br> Riscrittura del foglio di stile del tool standalone con palette GitHub-dark (`#0d1117` / `#161b22`, accent `#58a6ff`, ok `#2ea043`), pannelli con ombra e hover, dropzone tratteggiata, bottoni primari a gradient, telemetry/timer su fondo terminale, tabella sticky e modali (tag 64×64 + Break-Glass) allineati allo stile del Vault Extractor. **Nessun cambio di ID, classi funzionali o flussi** (acquisizione, profili, tabella forense, audit log, PIN Break-Glass).

  - ℹ️ **Cosa fa:** rende l’interfaccia più leggibile e coerente con gli altri tool PANZER offline, senza toccare la logica di estrazione.

  - ℹ️ **Perché è stato fatto:** richiesta di modernizzazione grafica allineata al design del Break-Glass Vault, mantenendo il comportamento operativo identico.

<br>

- 🔒 **Retrocompatibilità:** <br> Formato payload 32 byte, RS/ECC, CRC32, HMAC Break-Glass, profili di scansione e catena di aggancio restano invariati. Il parallelismo è solo orchestrazione multi-worker sul main; il motore `forensicEngine` per profilo è lo stesso di v4.3.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v4.3 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code> — robustezza foto documenti testuali, velocità di scansione &amp; conferme anti-click accidentale)</strong></summary>

<br>

- 📄📱 **Robustezza su foto di documenti testuali (profilo 📸):** <br> Introdotte passate dedicate ai casi in cui il watermark 64×64 è presente ma sommerso da testo denso, moiré LCD e compressione JPEG/WhatsApp. Aggiunti: <code>suppressPaleMoiré(strength)</code> (livello 1 conservativo + livello 2 aggressivo solo sulle zone pale a basso gradiente), <code>orderRegionsByPaleCalm</code> interlacciato con l’ordinamento per attività, tentativo su **crop grezzo** (senza amplify di contrasto, che sui documenti può esaltare moiré/testo), scale più basse per ROI stretti (<code>0.30</code>/<code>0.38</code>), sweep da <code>lo: 0.12</code> e passata extra <code>{ rad: 10, clip: 5.2, flat: 0.14 }</code>. Telemetria: suffissi <code>+crop-grezzo</code>, <code>+anti-moiré-pale</code>, <code>+anti-moiré-doc</code>.

  - ℹ️ **Cosa fa:** cerca di recuperare ENTE / DATA-ORA / DEV-ID / SID anche su foto telefono di pagine a testo pieno (es. Allegato Tecnico), senza cambiare payload, ECC né CRC32.

  - ℹ️ **Perché è stato fatto:** nei test le immagini “facili” (ampi campi piatti + logo) passavano il CRC32, mentre documenti testuali fotografati dallo schermo fallivano nonostante margini bianchi visibili: il rumore high-pass nelle zone pale era circa doppio e mascherava il reticolo.

<br>

- ⚡🔭 **Velocità di elaborazione (<code>searchFolded</code>, sweep multi-scala, <code>tick</code>, rotazioni 📸):** <br> Decode ECC limitato alle **top-K fasi** (<code>FAST_PHASES = 80</code>, ranking parziale + early-exit al primo CRC valido; deep solo se serve). Sweep a **due stadi** (griglia grossolana ≥1.5% → raffinamento locale sui picchi) al posto della griglia monolitica densa (~10² scale in meno). Coalescing dei <code>await tick()</code> (&lt;28 ms → microtask; ridisegno max ~70 ms). Nel ramo fotografico, rotazioni progressive con meno regioni/passate; yield non ad ogni regione in <code>extractFromGray</code>.

  - ℹ️ **Cosa fa:** riduce in modo netto il tempo delle scansioni lunghe (Progressiva / foto senza hit precoce) e mantiene la UI più reattiva.

  - ℹ️ **Perché è stato fatto:** il costo dominante era il prodotto regioni × scale × 1024 fasi di decode; i casi già recuperabili restano sulla stessa strada “facile”, i fallimenti non devono pagare una griglia di ricerca eccessiva.

<br>

- ⚠️🧯 **Conferme prima delle azioni distruttive:** <br>
  - **Interrompi e bonifica** → *«Sei sicuro di interrompere e bonificare?»*
  - **Svuota** registro di audit → *«Sei sicuro di svuotare il registro di audit?»*
  - **Bonifica PIN** (Break-Glass) → *«Sei sicuro di bonificare il campo PIN?»* (solo se il campo non è vuoto)

  - ℹ️ **Cosa fa:** evita azzeramenti di immagine, buffer, log o PIN per click accidentale.

  - ℹ️ **Perché è stato fatto:** in uso operativo un tap involontario su bonifica interrompeva analisi e svuotava la memoria di lavoro senza possibilità di annullare.

<br>

- 🔒 **Retrocompatibilità:** <br> Nessuna modifica a formato payload 32 byte, RS/ECC, CRC32, HMAC Break-Glass o profili ⚡🛰️🧩📱🧠. Le nuove passate e i nuovi yield sono **additivi** sul ramo 📸 / path di fallimento; i casi già ok (es. pagine con ampi campi piatti) restano prioritari sul percorso anti-riflesso/contrasto preesistente.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v4.2 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code> — auto-calibrazione prospettica & allineamento branding — vista «Zone + bit», evidenziazione ECC &amp; azzeramento bit)</strong></summary>
<br>

- 🔢🟩 **Vista «Zone + bit» nel Popup del Tag 64×64 (<code>openTagModal</code>, <code>showFoundResidual</code>):** <br> Esteso il toggle del popup di ispezione del tag a **3 stati** (con passaggio tramite il pulsante in alto che mostra sempre la vista successiva, fino a <code>🔢 Zone + bit</code>) e legenda nascosta solo nella modalità <em>«Solo B/N»</em>. In <em>«Zone + bit»</em> ogni cella mostra centrato il bit decodificato (<code>0</code> o <code>1</code>) in glifo bianco con alone nero (monospace bold <code>13px</code>). I bit vengono letti direttamente dalla memoria già popolata in <code>foundTagHit</code>, quindi il cambio vista non ricalcola la decodifica.

  - ℹ️ **Cosa fa:** sovrappone alle celle del tag 64×64 i 256 bit effettivamente decodificati, permettendo di verificare a occhio nudo DEV-ID, SID ed ENTE (riordinando le celle azzurre con <code>INDICES_256</code>).

  - ℹ️ **Perché è stato fatto:** rende trasparente e controllabile visivamente la corrispondenza tra le celle del watermark e i valori mostrati nella tabella forense, senza basarsi sul solo livello di grigio del residuo.

<br>

- 🧮🔴 **Bit Post-ECC &amp; Evidenziazione Correzioni (<code>parsePayload32</code>, <code>searchFolded</code>):** <br> Aggiornata <code>parsePayload32</code> per restituire anche <code>fixedPayload</code> (il payload finale a 32 byte dopo la correzione ECC, lo stesso da cui viene popolata la tabella) e aggiornata <code>searchFolded</code> (dentro <code>decodePhase</code>) per salvare i 256 <code>bits</code> con la stessa regola dei voti (<code>votes[k] &gt;= 0</code> vale <code>1</code>, altrimenti <code>0</code>). I bit mostrati nel popup sono quelli <strong>post-ECC</strong>: se l'ECC ha corretto un bit rispetto al voto grezzo, il glifo viene colorato in <strong>rosso</strong> e la nota sotto il tag segnala il numero di bit corretti.

  - ℹ️ **Cosa fa:** allinea i bit visualizzati nel tag al risultato finale della tabella e mette immediatamente in evidenza i singoli bit riparati dall'algoritmo ECC.

  - ℹ️ **Perché è stato fatto:** evita discrepanze visive tra la griglia del tag e i campi decodificati e mostra chiaramente all'operatore dove è intervenuta la correzione degli errori.

<br>

- 🧹🔒 **Azzeramento Esplicito dei Bit in Memoria (<code>clearFoundTagHit</code>):** <br> Introdotta la funzione <code>clearFoundTagHit()</code> che azzera l'array <code>bits</code> prima di rimuovere il riferimento a <code>foundTagHit</code>, sostituendo i tre precedenti assegnamenti diretti <code>foundTagHit = null</code>.

  - ℹ️ **Cosa fa:** pulisce in modo ordinato i bit estratti del tag ogni volta che il riscontro viene scartato o bonificato.

  - ℹ️ **Perché è stato fatto:** mantiene coerente la politica di bonifica della RAM (zero-out esplicito) su tutte le strutture dati che conservano informazioni del watermark.

<br>

- 🧪 **Esito di verifica sul campo (test automatico su foto WhatsApp):** <br> Verificata su browser automatico con la foto 1 di WhatsApp: leggendo i glifi direttamente dal canvas si ottengono DEV-ID <code>67789E14</code>, SID <code>32A34A</code>, ente <code>PA (SR)</code> e data <code>17/12/2026 11:50:01</code>, tutti coincidenti con la tabella (con <strong>1 bit corretto dall'ECC</strong> evidenziato in rosso).

  - ℹ️ **Cosa fa:** documenta un caso reale di riscontro visivo bit-per-bit allineato al payload estratto.

  - ℹ️ **Perché è stato fatto:** fissa il comportamento atteso della nuova vista e conferma l'allineamento tra canvas, decoder ed ECC.

<br>

- 🎯📐 **Auto-Calibrazione Prospettica (`detectScreenQuad`, `calibratePerspective`, `buildCalibratedCandidates`, `gridStrengthSquare`, `warpQuadGray`, `unitToQuad`):** <br> Introdotto lo stadio di rettifica prospettica guidata dalla "forza della griglia" a celle quadrate (`gridStrengthSquare` su FFT 2D/autocorrelazione), con rilevamento automatico del quadrilatero schermo/documento (`detectScreenQuad`), discesa a coordinate sugli angoli e sulle proporzioni di uscita (`calibratePerspective`) e riprova immediata di `runGridLock` / `runPhotoLock` tramite `runCalStage` in `runExtraction`.

  - ℹ️ **Perché è stato fatto:** recupera il reticolo 64×64 anche su riprese fotografiche con distorsione trapezoidale o inclinazione marcata dove il solo crop/deskew lineare non chiude il `CRC32`.

<br>

- 🏷️📝 **Allineamento Branding & Metadati `v4.2`:** <br> Aggiornati intestazione commentata, `<title>` e meta-descrizione del tool standalone a `v4.2` mantenendo CSP restrittiva (`default-src 'none'`), assenza di dipendenze esterne e bonifica RAM (`fill(0)`).

  - ℹ️ **Perché è stato fatto:** mantiene coerenti identificativi di versione, documentazione interna e perimetro di sicurezza dell'ecosistema `Panzer-Core-Framework`.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v4.0 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code> — scorporo leggero + deskew soft)</strong></summary>
<br>

- ✂️📱 **Scorporo leggero stile scanner WhatsApp (<code>detectBrightDocumentBox</code>):** <br> Riscritto il rilevamento dell’area documento per lavorare come un crop “pulito” da telefono: preferisce l’area chiara *interna* (schermo/documento), unisce le run luminose spezzate dai riflessi, espande verso logo/testata in zone solo semi-luminose ed esclude con più precisione chrome browser e barre di navigazione. Padding ridotto ai bordi per non mangiare il reticolo 64×64.

  - ℹ️ **Cosa fa:** isola la pagina da foto grezze di schermo (mani, cornice, URL bar, riflessi) senza un riquadro troppo stretto o quasi full-frame.

  - ℹ️ **Perché è stato fatto:** nei test su foto WhatsApp di schermo, un crop automatico troppo aggressivo o troppo largo cambiava il periodo del reticolo (~28–56 px invece di ~105 px) e faceva fallire il CRC32; un ritaglio manuale della sola pagina invece estraeva correttamente ENTE, DATA/ORA, POSTAZIONE, DEV-ID e SID.

<br>

- 📱🪟 **Crop profilo fotografico meno invasivo (<code>detectPhotoScreenCropWindow</code>):** <br> Il profilo *📸 Acquisizione Fotografica* usa in priorità il box luminoso interno di <code>detectBrightDocumentBox</code>; gli inset fissi di fallback sono stati alleggeriti (meno taglio su lati/alto/basso).

  - ℹ️ **Cosa fa:** riduce il rischio di tagliare via parte del watermark o di alterare la scala effettiva del segnale.

  - ℹ️ **Perché è stato fatto:** inset troppo forti sulla foto di schermo degradavano l’aggancio del reticolo anche quando il documento era già visibile.

<br>

- 📐🔄 **Deskew soft a soglia più alta (<code>buildAutoDeskewedDocument</code>):** <br> Flusso invariato nella logica (prima crop AABB, poi rotazione), ma la rotazione bilineare scatta solo se <code>|angolo| ≥ 0.5°</code> (prima 0.4°). Se il crop c’è e l’angolo è sotto soglia, si analizza il ritaglio *senza* ricampionare.

  - ℹ️ **Cosa fa:** evita micro-rotazioni inutili che ricalcolano ogni pixel del residuo High-Pass.

  - ℹ️ **Perché è stato fatto:** il watermark forense vive sulle alte frequenze; ogni warp/rotazione non necessaria abbassa le probabilità di CRC32 valido su foto già quasi allineate.

<br>

- 📝 UI **Istruzioni crop e branding v3.10:** <br> Aggiornati titolo/header (<code>v3.10 · scorporo leggero + deskew soft + prospettiva</code>), la nota automatica nei profili Fotografica / Progressiva / Adattiva e il suggerimento pratico nel pannello istruzioni (priorità al ritaglio della sola pagina senza barre browser).

  - ℹ️ **Cosa fa:** allinea la documentazione in-app al nuovo comportamento.

  - ℹ️ **Perché è stato fatto:** rende esplicito all’operatore cosa fa l’auto-crop e quando conviene ancora un ritaglio manuale.

<br>

- 🧪 **Esito di verifica sul campo (sessione demo):** <br> Sulla foto di schermo pre-ritagliata manualmente (stile scanner), profilo *📸 Fotografica*, watermark verificato con CRC32 OK — esempio di payload letto: Ente <code>PA (SR)</code>, data/ora <code>17/12/2026 11:50:01</code>, postazione <code>Android Touch 8c</code>, DEV-ID <code>67789E14</code>, SID <code>32A34A</code>, tag 64×64 rilevato con ingrandimento ~2.49×. Sulla stessa scena *senza* ritaglio adeguato i profili rapidi/automatici precedenti non chiudevano il CRC32.

  - ℹ️ **Cosa fa:** documenta il comportamento atteso e il caso d’uso “foto di schermo”.

  - ℹ️ **Perché è stato fatto:** ancorare le modifiche a un caso reale di successo/fallimento, non solo a una stima teorica.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.9 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>
<br>

- ✂️📱 **Auto-Crop Consapevole delle Barre Scure (<code>detectBrightDocumentBox</code>):** <br> Esteso il rilevamento automatico dell'area documento per riconoscere non solo la zona chiara del foglio, ma anche le transizioni dalle barre scure del browser e di navigazione dello smartphone (es. barra URL e barra inferiore), ritagliando cornice, mani e sfondo anche quando il piano o il pavimento attorno al telefono è chiaro.

  - ℹ️ **Cosa fa:** isola con maggiore precisione il documento nelle foto grezze scattate dallo schermo dello smartphone escludendo elementi di interfaccia e sfondo.

  - ℹ️ **Perché è stato fatto:** evita che sfondi chiari o barre di sistema falsino il riquadro di analisi, migliorando l'aggancio del watermark nelle foto non pre-ritagliate.

<br>

- 📐🔄 **Auto-Deskew Esteso (<code>estimateDocumentSkewAngle</code>):** <br> Ampliato il raggio di ricerca dell'inclinazione da <code>±12°</code> a <code>±18°</code> con raffinamento fine a <code>0.25°</code> e soglia minima di attivazione abbassata a <code>0.4°</code>.

  - ℹ️ **Cosa fa:** individua e compensa con maggiore granularità anche inclinazioni più marcate o leggere rotazioni residue negli scatti manuali.

  - ℹ️ **Perché è stato fatto:** aumenta la probabilità di riallineare correttamente il reticolo 64×64 su foto leggermente storte prima della decodifica.

<br>

- 🧊📏 **Correzione Prospettica / Trapezio Leggera (<code>applyKeystoneBilinear</code>):** <br> Aggiunta in puro Vanilla JS (interpolazione bilineare con azzeramento esplicito del buffer nel blocco <code>finally</code>) come fallback sui profili <em>📸 Fotografica</em>, <em>🧭 Progressiva Completa</em> e <em>🧠 Adattiva Totale</em> qualora <em>auto-crop</em> e <em>auto-deskew</em> non bastino a ottenere un <code>CRC32</code> valido. Esegue una piccola griglia di correzioni keystone X/Y (<code>±0.03</code>, <code>±0.04</code>) seguita da <code>runGridLock</code> e <code>runPhotoLock</code>.

  - ℹ️ **Cosa fa:** compensa lievi distorsioni trapezoidali dovute all'angolazione della fotocamera mantenendo intatta la bonifica RAM e la logica forense esistente.

  - ℹ️ **Perché è stato fatto:** recupera i riscontri validi su foto inclinate prospetticamente senza rallentare i casi già dritti o già agganciati al primo passaggio.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.8 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>
<br>

- 🟩🔎 **Popup Dettaglio Tag Forense 64×64 sul Riquadro Verde (<code>showFoundResidual</code>, <code>openTagModal</code>, <code>foundTagHit</code>):** <br> Mantenuta pulita la panoramica del <em>Residuo High-Pass</em> con il solo bordo verde sul blocco 64×64 valido e introdotto il modale dedicato <code>openTagModal</code> all'apertura su clic del riquadro verde, con visualizzazione ingrandita del tag allineato alla fase del decoder, chiusura tramite <code>Esc</code> / pulsante / clic esterno e ripristino del focus.

  - ℹ️ **Cosa fa:** consente di ispezionare nel dettaglio il tag 64×64 rilevato senza sovrapporre scritte all'anteprima del residuo.

  - ℹ️ **Perché è stato fatto:** permette di leggere con chiarezza il tag estratto senza ingombrare la vista d'insieme del residuo.

<br>

- 🖼️🛡️ **Validazione Formati Immagine, Magic Bytes & Fallback Decodifica (<code>isSupportedImageBlob</code>, <code>matchesKnownImageMagicBytes</code>, <code>loadImageBlob</code>):** <br> Aggiunto il controllo dimensionale (tetto a 64 MB), l'esclusione di <code>SVG</code>, la verifica delle firme binarie (<em>magic bytes</em>) e dell'estensione, oltre al blocco temporaneo dei controlli di acquisizione e al ripiego su <code>FileReader</code> (DataURL) in caso di errore di decodifica da <em>Object URL</em>.

  - ℹ️ **Cosa fa:** previene l'acquisizione di file non supportati o sovradimensionati e rende più affidabile il caricamento locale delle immagini.

  - ℹ️ **Perché è stato fatto:** evita analisi su file non adatti o troppo pesanti e gestisce eventuali limiti di decodifica locale.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.7 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🛡️🚫 **Hardening Anti-XSS Senza <code>innerHTML</code> (<code>el</code>, <code>setStatus</code>, <code>appendForensicRow</code>, <code>__paAppendAuditLog</code>):** <br> Consolidato il rendering DOM tramite <code>document.createElement</code>, <code>DocumentFragment</code>, <code>replaceChildren()</code> e <code>textContent</code> senza <code>innerHTML</code>, bloccando nella funzione <code>el()</code> gli attributi evento <code>on*</code> e gli schemi <code>javascript:</code> / <code>data:text/html</code> su <code>href</code>, <code>src</code>, <code>action</code> e <code>xlink:href</code>, e sostituendo <code>cssText</code> nella copia di riserva con assegnazioni di stile tipizzate.

  - ℹ️ **Cosa fa:** riduce la superficie di attacco DOM-based XSS mantenendo l'esecuzione autonoma <em>offline</em> (zero dipendenze esterne) e la bonifica esplicita dei buffer in RAM.

  - ℹ️ **Perché è stato fatto:** previene l'iniezione di codice tramite attributi o schemi pericolosi nella generazione dinamica degli elementi.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.6 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🧭🧲 **Catena di Aggancio Reticolo & Profili (<code>runGridLock</code>, <code>runPhotoLock</code>, <code>runPhotoTiles</code>, <code>runExtraction</code>):** <br> Prima dell'esecuzione dei profili (inclusa la <em>Progressiva Completa</em>), il motore esegue l'aggancio diretto della griglia sulle pagine rilevate (<code>runGridLock</code>), quindi l'aggancio fotografico multi-area con piramide/sub-armoniche e pre-classifica energetica (<code>runPhotoLock</code>, su tutti i profili tranne <em>Acquisizione Schermo/Visore</em>) e, sui profili robusti, le tessere indipendenti con allineamento di fase e mosaico a celle (<code>runPhotoTiles</code>), fermandosi al primo riscontro con <code>CRC32</code> valido.

  - ℹ️ **Cosa fa:** riduce i tempi sui riscontri a reticolo o inclinazione nota e aumenta il recupero su foto sfocate, inclinate o danneggiate localmente prima di passare alle ricerche a scala.

  - ℹ️ **Perché è stato fatto:** accelera l'individuazione del watermark quando la geometria è nota o recuperabile localmente, evitando ricerche lunghe non necessarie.

<br>

- 🟩🔬 **Panoramica con Riquadro Verde & Dettaglio alla Scala Vincente (<code>showFoundResidual</code>, <code>renderFoundDetail</code>):** <br> Aggiornata la visualizzazione finale del <em>Residuo High-Pass</em> mostrando la panoramica dell'immagine con rettangolo verde (o poligono ruotato per le finestre fotografiche) sull'area vincente e miniatura del residuo alla scala rilevata.

  - ℹ️ **Cosa fa:** rende immediata l'individuazione visiva della porzione d'immagine in cui è stato estratto il watermark verificato.

  - ℹ️ **Perché è stato fatto:** aiuta a verificare visivamente dove è stato trovato il segnale all'interno dell'immagine analizzata.

<br>

- 🏋️📐 **Riduzione Risoluzione su Foto Pesanti & Telemetria di Sessione (<code>runExtraction</code>, <code>__paAppendAuditLog</code>):** <br> Introdotto il ridimensionamento proporzionale oltre i 16 megapixel (<code>MAX_WORK_PIXELS = 16000000</code>), il registro automatico di avvio/esito nel <em>Registro di Audit Forense</em> e l'indicazione della fase/stadio vincente nell'esito.

  - ℹ️ **Cosa fa:** mantiene fluida l'analisi su immagini ad altissima risoluzione e traccia in modo coerente fase, regione e ingrandimento di ciascun riscontro.

  - ℹ️ **Perché è stato fatto:** impedisce rallentamenti o saturazioni di memoria sulle foto molto grandi e conserva una traccia chiara dell'esito.

<br>

- 🪟🎛️ **Chiusura Modale Break-Glass con <code>ESC</code>, Blocco Scroll Sfondo & Aggiornamento Automatico (<code>openModal</code>, <code>closeModal</code>, <code>syncAuditWithExtracted</code>):** <br> Aggiunta la chiusura tramite tasto <code>Escape</code>, il blocco dello scorrimento esterno durante l'apertura del modale, il ripristino del focus sul pulsante di apertura e l'allineamento automatico del confronto <code>DEV-ID</code> calcolato vs estratto al mutare della tabella forense o all'inserimento di un nuovo PIN.

  - ℹ️ **Cosa fa:** migliora l'ergonomia e la sicurezza della verifica <em>Break-Glass</em> evitando scroll accidentali e mantenendo sincronizzato l'esito del confronto.

  - ℹ️ **Perché è stato fatto:** rende più agevole la chiusura del modale e mantiene aggiornato il riscontro al cambiare dei dati o del PIN.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.4 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🪳🧮 **Recupero ECC Mirato sul Blocco da 28 Byte (`recoverBlock28WithEcc`, `solveEccAt`, `parsePayload32`):** <br> Introdotta la correzione su sindrome a 6 byte (`ECC_COLUMNS`) per i byte `0..27` del payload da 32 byte, con recupero a 1 byte nella decodifica standard e tentativo su 2 byte in posizione ignota o fino a 4 byte tra gli 8 meno affidabili (`weakBytes`) in decodifica profonda prima della validazione strutturale e del controllo `CRC32`.

  - ℹ️ **Cosa fa:** aumenta la tolleranza ai byte alterati durante l'estrazione del payload forense mantenendo la verifica finale d'integrità `CRC32`.

  - ℹ️ **Perché è stato fatto:** permette di recuperare il payload anche in presenza di piccoli errori sui byte codificati.

<br>

- 🛑🎛️ **Controllo Ciclo di Scansione, Blocco Input & Stima Scale Periodiche (`isScanCancelled`, `scanToken`, `setScanProfileLock`, `syncScanButtonState`, `estimatePeriodicScaleHints`):** <br> Introdotti il token progressivo di sessione per l'interruzione pulita delle routine asincrone, il blocco/sblocco coerente di caricamento immagine e selettore profilo, la stima periodica delle scale candidate e il raggruppamento degli aggiornamenti di stato/cronometro per mantenere fluida l'interfaccia.

  - ℹ️ **Cosa fa:** evita sovrapposizioni tra scansioni o modifiche accidentali durante l'analisi e riduce i ridisegni UI durante il calcolo.

  - ℹ️ **Perché è stato fatto:** impedisce interferenze tra cicli di scansione e mantiene reattiva l'interfaccia durante l'elaborazione.

<br>

- 📋🗂️ **Copia Log Visibile & Sincronizzazione Titolo (`copyLogBtn`, `syncHeadingFromDocumentTitle`):** <br> Aggiunta la copia del registro di audit in ordine cronologico sulle sole righe visibili (`📋 Copia`) e l'allineamento automatico dell'intestazione `<h1>` al `<title>` del documento tramite `MutationObserver`.

  - ℹ️ **Cosa fa:** permette di esportare rapidamente il log filtrato di sessione e mantiene sincronizzati titolo scheda e intestazione principale.

  - ℹ️ **Perché è stato fatto:** facilita la condivisione delle sole voci visibili e tiene allineati titolo e intestazione della pagina.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.3 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 📷🧲 **Aggancio Fotografico Multi-Area & Multi-Reticolo (`runPhotoLock`, `estimateLattice`, `samplePlane`):** <br> Stima passo e inclinazione del reticolo 64×64 tramite autocorrelazione FFT 2D pesata contro testo e bordi su più aree dell'immagine ( **inclusa piramide ridotta per zoom estremi, sottomultipli `P/2` e `P/3`, raffinamento locale di scala/angolo e finestre raddrizzate crescenti** ).

  - ℹ️ **Cosa fa:** aggancia il reticolo anche su foto grandi, inclinate, compresse ( **come quelle inviate tramite WhatsApp** ) o con ingrandimenti marcati.

  - ℹ️ **Perché è stato fatto:** consente di ritrovare il reticolo anche quando l'immagine è ruotata, compressa o ritagliata.

<br>

- 🧩🔀 **Tessere Indipendenti & Incrocio di Fase su Aree Degradate (`runPhotoTiles`, `enhanceLocalContrast`, `rotateBilinear`, `runPhonePhotoStage`):** <br> Valuta e ordina le finestre del reticolo per energia, raffina scala e inclinazione sulle tessere migliori, applica filtro fine per immagini molto compresse/sfocate/sovraesposte, allinea per fase le finestre coerenti (`foto·incrocio`) e affianca contrasto locale anti-riflesso e rotazioni angolari.

  - ℹ️ **Cosa fa:** recupera il payload anche quando porzioni dell'immagine sono sfocate, sovraesposte, con riflessi o compresse, isolando le finestre sane o sommando solo quelle coerenti.

  - ℹ️ **Perché è stato fatto:** migliora la lettura su porzioni degradate dell'immagine evitando che le aree danneggiate coprano quelle leggibili.

<br>

- 🔬🎯 **Stima Periodica Scale, Residuo Mirato & Gestione Foto Pesanti (`estimatePeriodicScaleHints`, `showFoundResidual`):** <br> Affianca suggerimenti di scala basati sulla periodicità del residuo, mostra nel riquadro High-Pass il residuo dell'area e della scala effettivamente vincenti e riduce la risoluzione di lavoro oltre i 16 MP per mantenere fluida la scansione sulle foto ad alta risoluzione.

  - ℹ️ **Cosa fa:** velocizza la ricerca delle scale probabili, rende leggibile il residuo del riscontro trovato e previene blocchi o lentezze sulle foto molto grandi.

  - ℹ️ **Perché è stato fatto:** riduce i tempi d'attesa e mantiene l'analisi gestibile anche su file fotografici molto pesanti.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.0 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🚀🧲 **Scansione Rapida con Aggancio Diretto del Reticolo & Stima Periodica (`runGridLock`, `detectPageBoxes`, `estimateGridPeriods`, `fftInPlace`, `estimatePeriodicScaleHints`):** <br> Accelerata la ricerca del watermark 64×64 tramite aggancio preventivo del reticolo, FFT radix-2 e affinamento sulle scale più probabili prima dei profili completi.

  - ℹ️ **Cosa fa:** trova prima il passo del reticolo sull'immagine riducendo drasticamente i tempi sulle scansioni standard.

  - ℹ️ **Perché è stato fatto:** evita di percorrere tutte le scale quando il reticolo è già individuabile rapidamente.

<br>

- 🖋️🔇 **Ripiegamento Pesato sui Bordi & Cessione Fluida (`foldEdgeWeighted`, `tick`, `scanProgress`):** <br> Introdotto il ripiegamento pesato inversamente all'energia locale insieme a barra di avanzamento, timer con stima residua (`ETA`) e cessione non bloccante tramite `MessageChannel` / `requestAnimationFrame`.

  - ℹ️ **Cosa fa:** attenua l'effetto di testo e bordi sui documenti e mantiene reattiva l'interfaccia durante il calcolo.

  - ℹ️ **Perché è stato fatto:** riduce l'interferenza dei bordi/testi e impedisce che il calcolo blocchi l'interfaccia.

<br>

- 🗂️🔏 **Registro di Audit di Sessione, Filtro Verificati & Espansione Viste:** <br> Aggiunto il pannello `Registro di Audit Forense` con filtro tra tutti i riscontri e soli watermark verificati (`toggleValidOnlyBtn`), copia del log visibile (`copyLogBtn`), svuotamento (`clearLogBtn`) e toggle di espansione per tabella e riquadri `Origine` / `Residuo High-Pass`.

  - ℹ️ **Cosa fa:** tiene traccia dei riscontri della sessione e permette di filtrare, copiare o espandere risultati e anteprime.

  - ℹ️ **Perché è stato fatto:** aiuta a consultare meglio i risultati e a isolare quelli validati.

<br>

- 🧯🔓 **Interruzione Sicura & Sblocco Pulsanti (`wipeRam`, `setScanProfileLock`, `syncScanButtonState`):** <br> Aggiornata l'interruzione/bonifica con `🧯 Interrompi e bonifica`, riabilitando subito caricamento immagine e selezione profilo a fine scansione e mantenendo l'avviso su cambio PIN quando un `DEV-ID` Break-Glass è già calcolato.

  - ℹ️ **Cosa fa:** ferma e pulisce la memoria in sicurezza e sblocca i controlli senza lasciare lo stato bloccato.

  - ℹ️ **Perché è stato fatto:** evita che i pulsanti restino disabilitati dopo un'interruzione o il completamento del ciclo.

</details>

<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v2.0 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🧮🛡️ **Decodifica & Correzione Errori Reed-Solomon `RS(28, 22)` su `GF(256)` :** <br> Integrato il motore matematico `recoverBlock28WithEcc` su campo di Galois `GF(256)` (sindromi `GF_EXP`, algoritmo di *Berlekamp-Massey*, ricerca radici di *Chien* e correzione ampiezza errori di *Forney*) in `parsePayload32`, consentendo di riparare automaticamente fino a **3 byte alterati** nel blocco da 28 byte prima della verifica finale **CRC32** (`bytes 28..31`), aumentando drasticamente il tasso di recupero su foto di schermo, screenshot compressi e ritagli parziali.

  - ℹ️ **Cosa fa:** aumenta la probabilità di ricostruire il payload anche su acquisizioni parziali o compresse.

  - ℹ️ **Perché è stato fatto:** compensa le piccole alterazioni introdotte da fotocamere, schermi o compressioni.

<br>

- 📊🗂️ **Tabella Risultati Multi-Riga & Esportazione :** <br> Aggiornato `setFoundTable` per accodare progressivamente ogni nuovo ritrovamento valido nella tabella forense, sincronizzando dinamicamente i riferimenti all'ultima riga (`syncLatestRowRefs` / `getLatestRowFormattedLine`) con numero riga, badge di stato e data/ora locale di rilevamento.

  - ℹ️ **Cosa fa:** conserva l'elenco dei ritrovamenti validi della sessione mantenendo aggiornati i riferimenti all'ultimo esito.

  - ℹ️ **Perché è stato fatto:** consente di tenere traccia di più riscontri consecutivi senza sovrascrivere i precedenti.

<br>

- 🔒🖼️ **Lock Controlli Immagine & Sblocco Su Bonifica :** <br> Introdotto il blocco preventivo dei controlli di caricamento (`isImageLocked` / `setImageInputLock`) durante ed al termine della scansione per proteggere i risultati estratti da sovrascritture accidentali fino all'esecuzione di `Bonifica e stop`.

  - ℹ️ **Cosa fa:** impedisce di sostituire l'immagine durante o subito dopo una scansione prima della bonifica.

  - ℹ️ **Perché è stato fatto:** evita di perdere per distrazione i risultati appena estratti.

</details>

<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v1.6 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🔍🧪 **Analisi Forense Offline & Audit Break-Glass PIN (`PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Introdotta la pagina HTML funzionante anche offline per estrarre il carico forense protetto da CRC32 da immagini, foto o screenshot tramite profili multipli, con bonifica RAM e **Audit Forense Break-Glass PIN** dotato di rilevamento hardware/OS della postazione (`💻 Rileva PC`), selettori manuali, calcolo del `DEV-ID` dal PIN (`🧮 Calcola e Verifica DEV-ID`) e riscontro automatico con il `DEV-ID` estratto.

  - 👉📥 [PANZER_ANALISI_FORENSE_DEMO.html](/PANZER_ANALISI_FORENSE_DEMO.html)

  - ℹ️ **Perché è stato fatto:** fornisce uno strumento autonomo per verificare l'identificativo forense anche offline a partire dal PIN.

<br>

- 📋🛡️ **Intestazione Documentale & Metadati Istituzionali (`PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Aggiunta l'intestazione commentata a inizio file con quadro d'insieme dell'ecosistema, nota sperimentale, riferimenti di licenza (**EUPL v1.2** / **Linee Guida AgID Art. 68–69 CAD**), descrizione operativa e sintesi dei 4 moduli principali (acquisizione/parsing multi-profilo, estrazione watermark 64×64 con CRC32, audit Break-Glass `DEV-ID` e bonifica RAM).

  - ℹ️ **Perché è stato fatto:** chiarisce finalità, perimetro e riferimenti del tool direttamente nel file.

<br>

- 📚✨ **Documentazione JSDoc con Emoji sugli Script (`PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Integrate intestazioni **JSDoc** complete (`@param`, `@returns`, `@async` ed emoji identificative) su tutte le funzioni e routine degli script inline (motore di decodifica High-Pass/fold 64×64, profili di scansione graduale/Robot/foto, gestione cronometro/UI, calcolo `HMAC-SHA256` per il `DEV-ID` Break-Glass e bonifica buffer `Uint8Array.fill(0)`).

  - ℹ️ **Perché è stato fatto:** rende più semplice comprendere e aggiornare le funzioni del tool.

<br>

- 🪳 **BUG FIX: Generali...**

  - ℹ️ **Perché è stato fatto:** sistema piccole anomalie iniziali del tool.

<br>

- 🪳🚀 **BUG FIX: Velocità Scansione Forense.**

  - ℹ️ **Perché è stato fatto:** riduce i tempi di elaborazione durante l'analisi delle immagini.

</details>


</details>