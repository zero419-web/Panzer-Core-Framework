## 📜 Changelog & Storico Versioni

<details>
<summary><strong>⚙️🪖 Espandi Changelog <br> CORE PANZER ( <code>v7.6+ → v7.9.62+</code> )</strong></summary>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.62+ (<code>🪳🔬 SW Forensics v5.1</code>)</strong></summary>

<br>

- 🌊🔬 **Scansione & Decompressione Streaming Multi-Chunk PDF (`isValidBlob` v5.1 & `scanPdfStreamStreaming`):** <br> Risolto il limite nella FASE 3 (Analisi Profonda PDF) per cui uno stream `/FlateDecode` superiore a `1 MB` (`CHUNK_SIZE`) che chiudeva in un blocco successivo non veniva decompresso né ispezionato. Introdotto l'helper interno `scanPdfStreamStreaming` basato su `TransformStream` + `DecompressionStream` che legge il `Blob` PDF a blocchi da `1 MB` senza caricarlo integralmente in RAM, decomprime progressivamente i frammenti fino al marcatore `endstream` (rispettando il tetto `MAX_DECOMPRESSED_STREAM_SIZE` di **50 MB**), mantiene un overlap testuale di **64 caratteri** tra frammenti decompressi per rilevare pattern spezzati a cavallo dei chunk, verifica il carattere precedente al token `stream` (evitando falsi positivi come `downstream`), riallinea l'offset principale subito dopo `endstream` e respinge il PDF come malformato (`MalformedPdfStream`) se `endstream` manca fino a `EOF`.

   - ℹ️ **Perché è stata fatta :** chiude il vettore di evasione su stream `/FlateDecode` multi-megabyte che potevano occultare payload attivi (`/javascript`, `/js`, `/launch`, `/submitform`, `/importdata`, `/uricall`) oltre il confine del singolo blocco da `1 MB`, mantenendo bassa l'impronta RAM, la cessione all'Event Loop (`waitTillIdle`), il rumore temporale anti-profiling (`injectTimingNoise`) e la bonifica binaria `.fill(0)` nei blocchi `finally`.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.60+ (<code>🔑📥 Continuità Chiave di Sync su Download Massivo</code>)</strong></summary>

<br>

- 🔑📥 **Riferimento Dedicato di Chiave durante il Sync (`performSync`, `smartDownload` & `encryptBlob`):** <br> All'avvio di `performSync` (`INIT_DB`), se il caveau è verificato e sbloccato, il riferimento alla chiave attiva viene acquisito in una variabile locale dedicata (`syncEncryptionKey`), passata a `smartDownload` (`syncKey`) e `encryptBlob` (`overrideKey`) così che i download massivi in corso possano completarsi anche se il TTL della sessione standard (`SESSION_TTL_MS`) scade durante il ciclo, restando vincolata al segnale di abort del sync e azzerata (`clearSyncKey()`) su uscita anticipata, errore/`catch` e `finally` senza alterare `encryptionKey` globale o `sessionKeyStore` fuori dal sync.

   - ℹ️ **Perché è stata fatta :** evita che un download massivo di documenti si interrompa a metà per scadenza del timer di sessione mentre è già in corso, **senza allungare il TTL globale del caveau** né esporre la chiave fuori dal perimetro del sync.

</details>
<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.57+ (<code>🔐🔄 Lifecycle Sessione, Filtro Caveau Chiuso & Hardening SW/RAM</code>)</strong></summary>

<br>

- 🌐🔐 **Filtro Online Selettivo a Caveau Chiuso (`CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`):** <br> Quando il caveau è chiuso (`!encryptionKey`), sul traffico online viene applicato il controllo `isVaultClosedCodeOnlineOnly` che lascia transitare via rete (`NetworkFirst` / `SWR_SAVE` con `checkRealOnline('fetch')`) **esclusivamente le estensioni dichiarate in `CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`** (`['html', 'htm', 'js', 'mjs', 'css', 'json', 'webmanifest']`), mentre le risorse non ammesse a caveau chiuso restano bloccate/negate.

<br>

- ⏳🔑 **Ciclo di Vita Chiave, Sessione & Ripristino Caveau (`sessionKeyStore` / `SESSION_TTL_MS`):** <br> Rafforzati il ripristino della chiave di sessione dopo sospensione del Service Worker (`getStoredKey` / `sessionKeyStore` entro `SESSION_TTL_MS` di 10 minuti), la verifica di integrità del caveau (`verifyVaultIntegrity`), l'azzeramento di `vaultLocked = false` su reset/wipe o riapertura caveau e la sincronizzazione con `LOCK_VAULT`, `VAULT_LOCKED` e `CHECK_VAULT_STATUS`.

<br>

- 🕰️🔑 **Protezione Rollback Orologio in `sessionKeyStore`:** <br> Introdotta la gestione del rollback dell'orologio di sistema nella persistenza/verifica della chiave di sessione (`sessionKeyStore`), bloccando o invalidando la sessione in caso di retrodatazione/incoerenza temporale.

<br>

- 🪳🔐🖥️ **Pagina di Sblocco HTML (`generateUnlockPage`), `navigationPreload` & Messaggistica IPC:** <br> Disattivata `navigationPreload` in `activate`, introdotta la generazione della pagina di sblocco HTML (`generateUnlockPage`) con nonce CSP casuale (`default-src 'none'`) e impostazione di `panzer_tab_active`, e rafforzata la verifica dell'origine sui messaggi in ingresso (`ALLOWED_IPC_TYPES`).

<br>

- 🪳🧹🔐 **Bonifica RAM, Integrità Cache, Slicing Viste & Hardening Fallback (`ServiceWorker.js`):** <br> Consolidato l'azzeramento sistematico con `.fill(0)` nei blocchi `finally` per buffer sensibili (incluso il test canarino `vaultCanaryText: 'KANARY_OK_PANZER_KEY'`, buffer decifrati e intermedi, varianti immagine e placeholder), lo slicing esatto (`byteOffset` / `byteLength`) per `ArrayBuffer` e `ArrayBufferView`, la verifica d'integrità (`isValidBlob`, `getHash` con impronta contestuale/salt `PANZER_USERCACHE_SALT_V1` e header `X-PWA-Hash`, `sessionKeyStore`), la discriminazione mirata `isVaultError` (`VAULT_LOCKED_NO_KEY`), il controllo anticipato `MAX_ALLOWED_ASSETS = 500` con emissione `SYNC_RETRY`, l'allineamento `UNLOCK_PRF` / `REGISTER_PRF` (`PRF_UNLOCK_RESULT`) e l'hardening su `generateErrorPage`, `createCleanError`, `await CoreAssets_Destroy_Caches()`, `HEAD` su `503` e `injectSecurityHeaders`.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.55+ (<code>🧹🛡️ Bonifica RAM Garantita, Slicing Viste & Hardening Cache Hit / Fallback</code>)</strong></summary>

<br>

- 🧹🔐 **Bonifica RAM Garantita & Slicing Viste (`wrapMasterKeyWithPrf`, `wrapMasterKey`, `unwrapMasterKey`, `encryptBlob`, `getStoredKey`, `CHANGE_PIN`):** <br> Introdotto l'azzeramento sistematico con `.fill(0)` nei blocchi `finally` per i buffer sensibili temporanei (incluso il test canarino e i buffer cifrati/in chiaro intermedi) e lo slicing esatto (`byteOffset` / `byteLength`) per `ArrayBuffer` e viste `ArrayBufferView`.

<br>

- 🗄️🛡️ **Hardening Cache Hit Layer, Varianti & Placeholder (`fetch`):** <br> Evitata la sovrascrittura prematura dei buffer decifrati prima della creazione dei `Blob`/`Response` dedicati, aggiunta la bonifica in `finally` anche su varianti immagine e placeholder, allineato il fallback `generateErrorPage` sulle richieste HTML non cifrate e sostituito il lancio di oggetti plain non-`Error` con risposte HTTP coerenti e log sterilizzati (`createCleanError`).

<br>

- 📡🚧 **Hardening Sezione V (Critical Fallback Block):** <br> Aggiunta l'attesa esplicita (`await`) su `CoreAssets_Destroy_Caches()`, distinta la segnalazione tra risorsa critica non recuperabile con rete attiva e rete offline, gestito il corpo `null` per richieste `HEAD` su risposta `503` e applicata `injectSecurityHeaders` sul fallback finale.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.53+ (<code>🛡️🔏 Allineamento Stato Blocco Caveau, IPC & Rilevamento Blocco Post-Reset</code>)</strong></summary>

<br>

- 🔓🛡️ **Allineamento Stato Blocco Caveau & `LOCK_VAULT` (`ServiceWorker.js`):** <br> Aggiornata la verifica di integrità del caveau e il comando `LOCK_VAULT` per azzerare in modo coerente `encryptionKey`, `lastVaultCheck` e `sessionKeyStore`, notificando `VAULT_LOCKED` ai client ed evitando che una sessione bloccata o invalidata risulti erroneamente sbloccata.

<br>

- 🔐🧬 **Allineamento `UNLOCK_PRF` & `REGISTER_PRF` con `sessionKeyStore`:** <br> Uniformata la risposta `PRF_UNLOCK_RESULT` (`success`, `fallbackToPin`, `error`), il salvataggio della chiave di sessione cifrata tramite `sessionKeyStore.set(...)` dopo la verifica canarino e la bonifica sistematica dei buffer sensibili in RAM (`finally`).

<br>

- 🧹🔐 **Pulizia Stato Blocco su Reset / Wipe & Riapertura Caveau:** <br> Allineato l'azzeramento del flag di blocco (`vaultLocked = false`) e delle chiavi in memoria durante il reset/purga o la riapertura del caveau, impedendo stati residui incoerenti tra `ServiceWorker.js` e il client SDK/App.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.52+ (<code>🗄️⚠️ Integrità userCache, Resilienza Sync & Hardening Blocker/Key Store</code>)</strong></summary>

<br>

- 🪖🪳 ( `🔓🖥️ Pagina di Sblocco Caveau & Resilienza Offline` ) :

  <br>

  - 🔓🖥️ **Pagina di Sblocco del Caveau (`generateUnlockPage`):** <br> Quando una navigazione HTML trova il Caveau bloccato (chiave assente in RAM o sessione scaduta), il Service Worker genera una pagina di sblocco PIN / Passkey PRF con lo stesso aspetto del modale dell'SDK, al posto della risposta `403` "Vault Error". Lo script inline è autorizzato da un **nonce CSP casuale per ogni risposta** (`default-src 'none'`). A sblocco avvenuto imposta `panzer_tab_active` e ricarica la pagina.

    <br>

    - **A cosa serve:** garantisce l'avvio offline dell'app senza rinunciare alla cifratura di tutti i file, core compresi. Le risorse non HTML restano negate (`403`) finché il Caveau è chiuso.

  <br>

  - 🔑♻️ **Ripristino Chiave dopo Sospensione del SW (`verifyVaultIntegrity`):** <br> Se `encryptionKey` è `null` viene richiamato `getStoredKey()`, che ripristina la Master Key da `sessionKeyStore` ( *se il TTL di 10 minuti non è scaduto* ). Prima la chiave andava persa a ogni riavvio del Service Worker (~30 s di inattività) anche con sessione valida.

  <br>

  - 🚫🛰️ **Navigation Preload Disattivata (`activate`):** <br> Sostituito `navigationPreload.enable()` con `disable()` e rimossa la lettura di `event.preloadResponse`. Offline la promise veniva rifiutata e la PWA mostrava `ERR_FAILED` prima di raggiungere la cache; inoltre il preload bypassava `processAndStore`, `isValidBlob` e la cifratura.

  <br>

  - 🎯🔐 **Discriminazione Errori di Caveau (`isVaultError`):** <br> Ora riconosce solo `VAULT_LOCKED_NO_KEY`. Prima ogni errore contenente "VAULT" ( *decrittazione fallita,* `VAULT_PLAINTEXT_DNA_CORRUPTED` ) era trattato come Caveau bloccato, rendendo irraggiungibile il ramo di eliminazione delle risorse corrotte nel Bunker.

<br>

- 🧬🗄️ **Impronta Vincolata a Contesto & Salt su `userCache` (`getHash`, `processAndStore` & `fetch`):** <br> Estesa `getHash` con supporto retrocompatibile alle modalità `'sign'` e `'verify'` legate a `path`, `type`, `date`, `lastMod` e a un salt deterministico derivato dalla `encryptionKey` in RAM (`PANZER_USERCACHE_SALT_V1` con IV fisso dedicato), salvato nell'header `X-PWA-Hash` in scrittura (`processAndStore`) e verificato in lettura/varianti a Caveau sbloccato con fallback a `isValidBlob` a Caveau bloccato e rimozione protetta (`try/catch`) delle risorse manomesse o corrotte.

  <br>

  - **A cosa serve:** accelera l'erogazione da `userCache` evitando di rieseguire `isValidBlob` a ogni hit a Caveau sbloccato, blocca file alterati/sostituiti o trapiantati su altro path/MIME e mantiene la scansione forense anti-avvelenamento quando il Caveau è bloccato.

<br>

- 🔄🛑 **Validazione Anticipata del Limite Core Assets & Ripristino Stato Sync:** <br> Spostato il controllo `MAX_ALLOWED_ASSETS = 500` su `overrideCoreAssets` prima della mutazione dello stato globale (`isSyncing`), evitando che un payload fuori limite lasci `isSyncing = true`, e allineata la propagazione degli errori di caveau bloccato/bloccato-durante-sync (`VAULT_LOCKED_NO_KEY` / `VAULT`) verso il `catch` e il `finally` con emissione di `SYNC_RETRY`.

<br>

- 🔑⏳ **Gestione Esplicita Byte Grezzi in `sessionKeyStore`:** <br> Aggiornato `sessionKeyStore.set()` per richiedere esplicitamente `rawBytes` e bonificare con `.fill(0)` sia i buffer temporanei in scrittura che quelli decifrati in lettura (`sessionKeyStore.get()`).

<br>

- 💉🔰️ **Hardening `injectSecurityHeaders` su Risposte Vuote/Non Consumabili:** <br> Gestione esplicita delle risposte `204` e `304` (corpo `null`) e guardia su `response.bodyUsed` per evitare eccezioni in fase di riscrittura degli header difensivi.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.47+ (<code>🧬🗄️ Integrità userCache & Hardening Lettura/Varianti</code>)</strong></summary>

<br>

- 🧬🗄️ Introduzione iniziale della verifica d'impronta vincolata a contesto e salt su `userCache` (`getHash` in modalità `'sign'`/`'verify'`, header `X-PWA-Hash` e fallback su `isValidBlob`).

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.42+ (<code>🔐🧬 Fallback Passkey / PIN</code>)</strong></summary>

<br>

- 🔐🧬 **Correzioni Flusso Passkey con Fallback su PIN:** <br> Rifinito il flusso Passkey/WebAuthn PRF introdotto nella `v7.9.40+` con ripiego automatico su authenticator esterno o su solo PIN quando la Passkey non è disponibile, non funziona o non supporta PRF, mantenendo invariato il canale IPC (`UNLOCK_PRF` con `fallbackToPin: true` e `REGISTER_PRF`).

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.40+ (<code>🔐🧬 WebAuthn PRF Vault & Hardening</code>)</strong></summary>

<br>

- 🔐🧬 **Supporto WebAuthn PRF nel Caveau:** <br> Introdotti i comandi IPC `GET_PRF_CONFIG`, `UNLOCK_PRF` e `REGISTER_PRF` con derivazione KEK tramite `HKDF-SHA256` (`deriveKeyFromPrfBytes`), wrapping dedicato della Master Key (`wrapMasterKeyWithPrf`), verifica canarino e bonifica sistematica di tutti i buffer sensibili in RAM.

<br>

- ⏳🔑 **Persistenza Chiave di Sessione con TTL (`sessionKeyStore`):** <br> Rafforzato il salvataggio e il ripristino della chiave di sessione (`SESSION_TTL_MS = 10 min`) in IndexedDB tramite chiave simmetrica dedicata con azzeramento dei buffer grezzi.

<br>

- 🛡️🔬 **DNA Check Post-Decrittazione & Bonifica:** <br> Aggiunta la verifica forense sul plaintext decifrato estratto dal Bunker (`VAULT_PLAINTEXT_DNA_CORRUPTED`) e il reset dello stato/sessione nelle routine di emergenza (`Destroy_ALL_Caches`).

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.30+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🔬🧬 **Bug fix, scansione ( 🪵 Corpo ) modificata per escludere falsi positivi...**

<br>

- 🪳🔑 **Creata Key sessione con scadenza 10min, per argirare il riposo del ServiceWorker dopo 30s.**

<br>

- 🪳📥 **Bug fix, Sync Download.**

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.16+ ( <code>🪨🔑 PIN Key Wrapping</code> )</strong></summary>

<br>

- 🔑🎁 **Key Wrapping Nativo con PBKDF2 :** <br> Introduzione del meccanismo di protezione a riposo della Master Key tramite cifratura AES-GCM (256-bit) derivata dai byte del PIN inserito dall'utente ( *100.000 iterazioni PBKDF2* ).

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.11+ ( <code>🪨 Hardening</code> )</strong></summary>

<br>

- 🧬🔬 **DNA Forensic** `IsvalidBlob` : migliore, bug fix, Hardening, e sbarramenti per decompressione fino a 50mb di PDF.

<br>

- 💉🔰️ **Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser, esteso anche alle risorse in cache.**

<br>

- 🪳 **Bug fixed generali e minori...**

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.9+ ( <code>🪨 Hardening</code> )</strong></summary>

<br>

- 🛡️ **Validazione Forense Estesa al Magazzino (`userCache`) :**

  <br>

  - Il controllo rigoroso tramite `isValidBlob` è stato esteso simmetricamente anche alle risorse non cifrate estratte dal Magazzino, con eliminazione automatica (`cache.delete`) e rilascio di risposta `404` in caso di file corrotti o manomessi sul disco.

<br>

- 🧹 **Bonifica RAM :**

  <br>

  - Rafforzato l'azzeramento aggressivo con zeri (`fill(0)`) su tutti i buffer binari e sulle copie `.slice()` dedicate alla compatibilità con 🧭 **Safari**, gestito in modo sicuro sia nei flussi di successo che nei blocchi d'errore (`catch`).

<br>

- 🧠 **Mitigazione Heap per Stringhe (`TextDecoder`):**

  <br>

  - Introdotta la nullificazione immediata (`= null`) di tutte le stringhe temporanee generate durante le ispezioni forensi e all'interno dei blocchi `finally`, forzando il rilascio tempestivo dei riferimenti da parte del Garbage Collector di V8.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.8+ (<code>🪨 Hardening</code>)</strong></summary>

<br>

- 🛡️ **Validazione Ingressi IPC rigorosa 🚧 (`validateAndSanitizeAssetPath`):**

  <br>

  - 🌐 **Same-Origin Check:** Controllo stringente per azzerare qualsiasi rischio di *Server-Side Request Forgery (SSRF)* verso domini esterni.

  <br>

  - 🛑 **Anti-Path Traversal:** Blocco tassativo e preventivo di sequenze di risalita directory (`../`, `..\`, `\0`).

<br>

- 🛑 **Protezione Anti-DoS & Memory Exhaustion:** <br> Introduzione di un tetto massimo rigoroso (`MAX_ALLOWED_ASSETS = 500`) sul numero di risorse accettate dal manifesto e dai core assets.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.7+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🪳 **Bug Fixed su Evento Fetch del SW:** <br> Ottimizzazione di *NetWorkFirst*, *SWR (Stale-While-Revalidate)*, *Regolatore di Flusso Polimorfo* e *Universal-Scan*.

<br>

- 🖼️🩹 **Gestione Placeholder:** <br> Risolto il comportamento sulle richieste `HEAD` per le risorse immagine (restituisce `404 Error` ❌ invece del placeholder).

<br>

- ➕ **🧭 Safari:** <br> Avviato supporto in sperimentazione (escluso il Watchdog Anti-Incognito).

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.6+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🪳 **Evento Fetch:** <br> Aggiunto calcolo e invio corretto dell'header `Content-Length` nelle risposte servite dal Service Worker.

<br>

- 🐺️🐤 **Watchdog di Sicurezza:** <br> Introdotta tolleranza a **3 tentativi** prima di dichiarare compromessa la chiave di cifratura della stiva (`🔑🗄️`).

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9.5+ (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🚀 **SWR & Reti Degradate:** <br> Strategia migliorata e perfezionamento del *Regolatore di Flusso Polimorfo* per adattarsi dinamicamente alle connessioni instabili.

<br>

- 🎯 **Riorganizzazione Fetch:** <br> Ottimizzazione dei flussi *NetworkFirst/SaveBackground*, *SWR* e *CacheFirst (Off-line)*.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.9+ (<code>🪨 Hardening contro il Red-Team 🔴</code>)</strong></summary>

<br>

- 🔍 **1. Validazione Forense Blob (`isValidBlob`):**

  <br>

  - 🧹 **SVG & Anti-Polyglot:** Blocco tag ostili (`<script>`, `<iframe>`), event handler inline (`onload=`) e signature di script in immagini raster (`PNG`, `WEBP`, `JPEG`).

  <br>

  - 📄 **PDF, PAdES & CAdES De-Obfuscated:** Finestra di analisi estesa a **4096 byte** per header e footer (supporto firme digitali e buste `.p7m`), soglia minima a **2 KB**, decodifica esadecimale, strip commenti/spazi, blocco stream compressi (`/flatedecode`, `/lzwdecode`) e isolamento pattern malevoli.

  <br>

  - 🧠 **RAM Zero-Out:** Bonifica della memoria con `.fill(0)` sui buffer attivi gestita tramite blocchi `finally` sicuri.

<br>

- 🧠 **2. Deep Scanner IPC (`universalScanner`):**

  <br>

  - 🛑 **Cap Nodi & Profilo:** Limite massimo di **999 nodi per albero** e vincolo a **12 livelli** di profondità (*Anti-JSON-Bomb*).

  <br>

  - 🛡️ **Anti-Path Traversal:** Sanitizzazione e scarto di chiavi e percorsi con risalite directory (`../`, `..\`) o null byte (`\0`).

  <br>

  - ⚡ **CPU Yielding:** Pausa non-blocking dell'Event Loop ogni 10 nodi per preservare la reattività del thread worker.

<br>

- 🔒 **3. Iniezione Security Headers (`injectSecurityHeaders`):** <br> Riscrittura automatica in-flight degli header HTTP (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, `same-origin`) su ogni risposta intercettata.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.7+ / v7.8+ (<code>🪨 Hardening Totale</code>)</strong></summary>

<br>

- 🔬🧬 **SW Forensics (DNA Check & Binary Validation):** <br> Verifica dei Magic Bytes nei primi 512 byte (*Testa*), controllo terminatore finale via `blob.slice(-5).arrayBuffer()` (*Coda*) e scansione anti-offuscamento del corpo PDF (`/JS`, `/JavaScript`, `/OpenAction`, `/Launch`) con azzeramento memoria (`wipeRAM()`) in caso di fallimento.

</details>

<br>

<details>
<summary><strong>🪖 NOVITÀ v7.6+ (<code>➕ Funzionalità</code>)</strong></summary>

<br>

- 🏴‍☠️ **Protocolli Anti-Profiling:** <br> Conversione dei punti di errore in *Black Hole* informatici, sterilizzazione degli stack trace e iniezione di rumore temporale (`💉⏱️`) contro attacchi *side-channel*.

</details>

</details>

<br>

<details>
<summary><strong>⚙️📦 Espandi Changelog <br> <code>SDK.js</code> ( last. <code>v2.3.9.3</code> ), <code>sandbox_viewer.js</code> ( last. <code>v1.6.3.0</code> ) & DASHBOARD <code>app.js</code> ( last. <code>v2.4.6.2</code> )</strong></summary>

<br>

<details>
<summary><strong>📣 NOVITÀ SANDBOX VIEWER v1.6.3.0 (<code>🛡️🧮 Correzione Errori RS(28, 22) GF(256) nel Watermark 64×64</code>)</strong></summary>

<br>

- 🧮🛡️ **Codifica Reed-Solomon `RS(28, 22)` su `GF(256)` (`js/sandbox_viewer.js` `v1.6.3.0`):** <br> Integrato il calcolo di parità `computeEccParity6` su campo di Galois `GF(256)` (`polinomio primitivo 0x11d`) all'interno di `buildPayload32`: sui primi **22 byte** del payload vengono calcolati **6 byte di ridondanza ECC** (posizioni `22..27`), affiancati dal controllo di integrità **CRC32** finale (posizioni `28..31`), rendendo il watermark forense 64×64 resiliente fino a **3 byte corrotti** da compressione JPEG, ridimensionamento o rumore fotografico.

<br>

- 🪳🫆🔐 **Supporto Esteso Derivazione `DEV-ID` (`deriveProfileDevIdFromPin`):** <br> Affiancato al `deviceSalt` già precalcolato il supporto alla derivazione diretta da oggetto `{ pin, profile }` tramite **HMAC-SHA256** (`PANZER_PA_FORENSIC_WATERMARK_HMAC_V1`) con azzeramento dei buffer sensibili nel blocco `finally`.
 
- 🪳💧🫆 **Watermark Forense Strategico a Blocchi 64×64 & Carico 32 Byte (`js/sandbox_viewer.js` `v1.6.3.0`):** <br> Aggiunta l'impressione del watermark forense (`bakeForensicWatermark` / `bakeImageBufferWithWatermark`) su immagini e pagine PDF rasterizzate tramite matrice ripetitiva 64×64 (`256` sub-celle 4×4 con peso a campana e ordinamento `Mulberry32`) modulata per blocco (luminanza, varianza, gradiente e prossimità al centro), con payload compatto da **32 byte** protetto da **CRC32 + Reed-Solomon ECC** (`versione 3`, `OS`, `Touch`, `core`, `DEV-ID` 4 byte, `SID` 3 byte, timestamp secondi dal `2020-01-01`, codice ente UTF-8 fino a 8 byte, `CRC32` big-endian e **6 byte** di parità `Reed-Solomon`) e zeroization del pattern in `finally`.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.6.2 & SANDBOX VIEWER v1.6.2.3 (<code>🫆🔐 DEV-ID Forense HMAC, Watermark 64×64, MessageChannel & Anti-Tampering</code>)</strong></summary>

<br>

- 🫆🔐 **Derivazione & Persistenza DEV-ID Forense Legato al PIN (`app.js` `v2.4.6.2`):** <br> Introdotta `getOrCreateBrowserProfileSalt(pin)` che, alla creazione del caveau, calcola il `DEV-ID` deterministico a 4 byte (`8` caratteri hex) tramite **HMAC-SHA256** del PIN (con dominio `PANZER_PA_FORENSIC_WATERMARK_HMAC_V1`) combinato con i parametri fisici invarianti della postazione (`core`, `RAM`, `touch`, `schermo`, `colorDepth`, `platform`, `timeZone`), bonifica i buffer sensibili in `finally`, persiste il valore su `localStorage` e `OPFS` con riallineamento incrociato, stampa il `DEV-ID` nel registro IT e lo invia al visore (`deviceSalt`), affiancando tetto massimo di consultazione del visore (`VIEWER_MAX_SESSION_MS`) e avvisi dedicati di sessione/caveau.

<br>

- 💧🫆 **Watermark Forense Strategico a Blocchi 64×64 & Carico 32 Byte (`js/sandbox_viewer.js` `v1.6.2.3`):** <br> Aggiunta l'impressione del watermark forense (`bakeForensicWatermark` / `bakeImageBufferWithWatermark`) su immagini e pagine PDF rasterizzate tramite matrice ripetitiva 64×64 (`256` sub-celle 4×4 con peso a campana e ordinamento `Mulberry32`) modulata per blocco (luminanza, varianza, gradiente e prossimità al centro), con payload compatto da **32 byte** protetto da **CRC32** (`versione 2`, `OS`, `Touch`, `core`, `DEV-ID` 4 byte, `SID` 3 byte, timestamp secondi dal `2020-01-01`, codice ente UTF-8 fino a 14 byte e `CRC32` big-endian) e zeroization del pattern in `finally`.

<br>

- 🔌🛡️ **Canale `MessageChannel` Autenticato, PDF Ibrido & Kill-Switch DOM (`js/sandbox_viewer.js` `v1.6.2.3` & `app.js` `v2.4.6.2`):** <br> Introdotta la porta dedicata `MessageChannel` autenticata con `nonce` (`PANZER_ATTACH_CHANNEL` / `PANZER_CHANNEL_READY`), la modalità PDF ibrida con buffer completi in RAM e finestra attiva anti-salto sullo scroll, la segnalazione attività con throttle (`PANZER_ACTIVITY`) e il kill-switch anti-tampering sul DOM (`MutationObserver` su `#panzer-viewer-root` con segnalazione `PANZER_VIEWER_ERR: DOM_TAMPER_DETECTED` e bonifica immediata `sealAndWipeViewer`).

- 🪳 **BUG FIX: Generali...**

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.6.0 (<code>❄️🛡️ Deep Freeze Ricorsivo & Intestazioni 📚✨ JSDoc con Emoji</code>)</strong></summary>

<br>

- ❄️🛡️ **Congelamento Ricorsivo con `deepFreeze` (`app.js` `v2.4.6.0`):** <br> Introdotta la funzione ricorsiva `deepFreeze(obj)` per sigillare a runtime l'oggetto di configurazione `PIN_MODAL_THEME` e tutte le sue proprietà/oggetti annidati, rafforzando l'immutabilità contro manomissioni UI e *prototype pollution*.

<br>

- 📚✨ **Documentazione JSDoc con Emoji sulle Funzioni (`app.js` `v2.4.6.0`):** <br> Aggiunte intestazioni JSDoc descrittive (con parametri, tipi di ritorno ed emoji identificative) sulle funzioni del controller per migliorare leggibilità e manutenibilità.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.5.0 & SDK v2.3.9.3 (<code>🔔🔒 Avviso Chiusura Caveau, Avviso Inattività Visore, Isolamento PDF.js & Lifecycle Sessione</code>)</strong></summary>

<br>

- 🔒📄 **Isolamento Esecutivo di PDF.js nel Visore Sandbox (`app.js` `v2.4.5.0` & `js/sandbox_viewer.js` `v1.0.3.0`):** <br> Spostati caricamento ed esecuzione di **PDF.js 6.2.108** (`js/pdf_min.js`, `js/pdf_worker_min.js` e risorse `js/pdfjs/`) dal contesto principale di `app.js` direttamente all'interno del visore isolato `js/sandbox_viewer.js` (`iframe` `sandbox="allow-scripts"`): `app.js` invia i dati binari via `postMessage` con `nonce`, mentre il parsing PDF e il rendering pagina-per-pagina avvengono interamente nel perimetro sandboxato del visore senza esporre il DOM principale.

<br>

- 🔒🔔 **Avviso Dedicato per Chiusura del Caveau (`app.js` `v2.4.5.0` & `SDK.js` `v2.3.9.3` / `VaultManager v1.2.3`):** <br> Introdotto l'avviso dedicato quando il Caveau viene chiuso (per blocco/scadenza sessione, background lock o disattivazione), allineando notifica all'utente, apertura del modale di sblocco PIN/Passkey e pulizia dello stato senza doppi avvisi o ri-prompt spurii, includendo il generatore PIN a 32 caratteri in setup (conferma post-copia e bonifica temporanea) e la gestione coerente di refresh e cambio stato del Service Worker.

<br>

- 👁️⏳ **Avviso Dedicato per Inattività del Visore (`app.js` `v2.4.5.0`, `SDK.js` `v2.3.9.3` & `js/sandbox_viewer.js` `v1.0.3.0`):** <br> Introdotto l'avviso dedicato quando il visore va in inattività (`VIEWER_IDLE_MS`), informando l'utente della chiusura/messa in sicurezza del visore e bonificando risorse, DOM (`replaceChildren()`) e buffer binari (`Uint8Array.fill(0)`) tramite `PANZER_CLEAR_VIEWER` con controllo rigoroso su `event.source === window.parent`, `event.origin` e `nonce` (`PANZER_VIEWER_ERR`).

<br>

- 🔐🔄 **Coordinamento Sblocco PIN / Passkey PRF & Stato Caveau (`app.js` `v2.4.5.0` & `SDK.js` `v2.3.9.3`):** <br> Allineato il flusso di sblocco tra `onPromptPin`, `_promptUnlockIfLocked`, `initVaultCheck` e `handleForegroundVaultResume`, aggiornando coerentemente `_lastUnlockCompletedAt` e i flag di stato di blocco/visibilità per evitare doppi prompt o ri-blocchi spurii, sincronizzando i timer (`INACTIVITY_LIMIT_MS`, `BACKGROUND_LOCK_MS`, `VIEWER_IDLE_MS`), rafforzando il controllo origine sui messaggi SW con pulizia dei listener temporanei e consolidando `.fill(0)` e slicing esatto (`byteOffset` / `byteLength`) sui buffer sensibili (`prfOutputCopy`, `saltBytes` e copie/viste temporanee).

<br>

- 🪳🎲️ Validazione Pattern sul Generatore PIN a 32 Caratteri e Cambio PIN (`app.js` `v2.4.5.0`)
   * ✅🎲 **Validazione in generazione (`generateRandomStrongPin32`):** integrata la verifica tramite `validateNonTrivialPinString(pinStr).valid` — con limite di tentativi e bonifica zero-byte dei buffer temporanei — affinché il PIN casuale generato rispetti i requisiti di robustezza già in fase di creazione.
   * 📊♻️ **Riutilizzo nel cambio PIN:** la stessa logica di validazione viene impiegata anche durante il flusso di cambio PIN per garantire uniformità dei controlli di sicurezza.

- 🪳 **BUG FIX: Generali...**

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.4.2 (<code>🎲🔑 Generatore PIN 32 Caratteri, Conferma Post-Copia & Bonifica Zero-Trust</code>)</strong></summary>

<br>

- 🪳 `app.js` (`🎲🔑 Generatore Random PIN (32) in Setup & Bonifica Zero-Trust`):

  <br>

  - 🎲🔐 **Generatore PIN a 32 Caratteri (`showPinModal` -> `mode === 'setup'`):** Aggiunto il pulsante `🎲 Genera random PIN (32)` sotto `Crea Caveau Cifrato` con pannello interno nella stessa card (campo `readOnly`, toggle `👁️`, `📋 Copia PIN (32)`, avviso con richiamo alla pulizia della clipboard su Android/iOS/Windows/macOS/Linux, checkbox `☑️` attivata solo dopo copia e `🧹 Pulisci e torna alla creazione` per precompilare i campi e bonificare il riquadro temporaneo).

  <br>

  - 🧾 **Perché e benefici:** Riduce l'errore umano nella creazione di PIN lunghi e complessi, riduce le distrazioni bloccando la conferma finché il PIN non è stato copiato e bonifica i dati temporanei prima di proseguire.

</details>
<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.4.0, SANDBOX VIEWER v1.0.3.0 & SDK v2.3.9.0 (<code>⏱️🔒 Blocco Background 60s, Refresh Integro, Hardening Visore & Sincronizzazione Sessione</code>)</strong></summary>

<br>

- 🔒👁️ **SANDBOX VIEWER v1.0.3.0 (`🛡️ Bonifica Risorse & Isolamento Eventi`):**

  <br>

  - 🧹 **Bonifica Completa Risorse e Buffer alla Chiusura (`PANZER_CLEAR_VIEWER`):** Rafforzata la pulizia dei contenitori DOM e il rilascio/azzeramento dei riferimenti binari (`Uint8Array.fill(0)`) prima di svuotare la vista del visore.

  <br>

  - 🔒 **Controllo Rigoroso Origine e Nonce:** Mantenuta la verifica stringente su `event.source === window.parent`, `event.origin` e `nonce` di sessione su ogni messaggio (`PANZER_RENDER_VIEWER`, `PANZER_CLEAR_VIEWER`), con segnalazione esplicita di errore (`PANZER_VIEWER_ERR`) in caso di payload non valido.

<br>

- 🪳 **APP v2.4.4.0 (`🔒🛡️ Sincronizzazione Stato Caveau, Sblocco, Refresh & Watchdog`):**

  <br>

  - 🔐 **Gestione Allineata dello Stato Caveau / Blocco & Refresh:** Aggiornato il coordinamento tra stato del caveau, apertura del modale PIN/Passkey e ciclo di vita della sessione all'avvio, al refresh (senza chiusure spurie) e al rientro in primo piano / cambio stato del Service Worker (`controllerchange` / `pageshow` / `visibilitychange`), evitando aperture duplicate o stalli quando il caveau risulta bloccato.

  <br>

  - 🐺 **Allineamento Watchdog Stiva & Risincronizzazione:** Perfezionata la reazione della Dashboard ai controlli di integrità su `PWA_Vault` e `Cache Storage`, mantenendo coerenti i badge di stato, i log e i flussi di ripristino/risincronizzazione.

<br>

- 🔑🧬 **SDK v2.3.9.0 (`⏱️🛡️ Background Lock 60s su Chrome Mobile, Refresh Sicuro, Bridge IPC, Anti-Doppio Prompt PIN/Passkey & Fallback PRF`):**

  <br>

  - 🪳⏱️ **Blocco in Background Dopo 60s su Desktop e Mobile (`_initListeners`, `_handleForegroundResume`, `_lockForBackground`):** Rimossa la chiusura distruttiva su `pagehide` durante i normali refresh; introdotti il timestamp persistente in `localStorage` (`panzer_hidden_at_v1`, `panzer_vault_locked_v1`) e la combinazione `visibilitychange` + `pageshow` + `focus` con guardia anti-duplicato (`_lastResumeHandledAt`) e tracciamento reale dell'uscita in background (`_wentHiddenInSession`, `_lastHiddenAt`) per rilevare il rientro dopo almeno 60 secondi anche quando Chrome mobile congela i timer JS, attivando il blocco già al primo rientro.

  <br>

  - 🪳🛡️ **Prevenzione Doppio Prompt PIN/Passkey Offline e al Rientro (`_promptUnlockIfLocked`, `_activeUnlockPromise`):** Introdotto un controllo preventivo sullo stato reale del caveau (`checkStatus`) e sullo sblocco appena completato (`_lastUnlockCompletedAt` vs `_lastHiddenAt`), abbinato a una guardia *single-flight* (`_isUnlockPromptActive`, `_activeUnlockPromise`) e al dispatcher centralizzato su `onPromptPin`, impedendo richieste duplicate o ri-blocchi accidentali tra Service Worker, `PanzerVaultManager` e UI dell'app (inclusa la gestione silenziosa dell'inattività a scheda nascosta).

  <br>

  - 🔄 **Allineamento Comandi IPC e Stato Caveau:** Aggiornato il bridge di `PanzerVaultManager` per gestire con maggiore precisione gli esiti di `CHECK_VAULT_STATUS`, `SUBMIT_PIN`, `CHANGE_PIN`, `LOCK_VAULT`, `UNLOCK_PRF` e `REGISTER_PRF` senza lasciare stati pendenti o chiavi/buffer non bonificati in caso di errore o annullamento, eliminando anche definizioni duplicate interne.

  <br>

  - 🧹 **Bonifica Buffer Sensibili nei Percorsi di Errore/Fallback:** Rafforzato l'azzeramento preventivo (`fill(0)`) dei buffer PIN/PRF e dei dati temporanei nei blocchi `finally` e nei percorsi di fallback.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.3.5 & SDK v2.3.8.3 (<code>🛡️🔐 Controllo Stato Caveau & Bonifica RAM/PRF</code>)</strong></summary>

<br>

- 🔒👁️ NOVITÀ SANDBOX VIEWER v1.0.2.0 (`🚫 Blocco Interazioni`) :

  <br>

  - 🚫🖱️ **Blocco `contextmenu`, `dragstart`, `selectstart` via `addEventListener`:** <br> Gli attributi inline (`oncontextmenu`, `ondragstart`, `onselectstart`) sul `<body>` del `srcdoc` erano bloccati dalla CSP senza effetto. I listener sono ora registrati dentro il visore.

<br>

- 🪳 `app.js` (`🔒👁️ Visore Sandbox Offline`) :

  <br>

  - 🔒📥 **Script del Visore Letto dal Contesto Principale (`renderAndMountSandbox`):** <br> Con `sandbox="allow-scripts"` l'iframe ha origine opaca e non è controllato dal Service Worker: offline `js/sandbox_viewer.js` non si caricava e non arrivava alcun `PANZER_RENDER_ACK`. Lo script ora viene letto da `app.js` ( *quindi servito dal SW e decifrato dal Bunker* ) e incorporato nel `srcdoc` come `data:` URL, già ammesso da `script-src`. L'iframe resta **opaco**, senza `allow-same-origin` e senza hash CSP da rigenerare.

<br>

- 🛡️ **Allineamento Controllo Stato Caveau all'Avvio (`app.js` `v2.4.3.5`):** <br> Introdotta la guardia anti-rientro `vaultCheckRunning` su `initVaultCheck()`, il controllo su `pageshow` (`event.persisted`) e l'ascolto di `controllerchange` sul Service Worker per aprire tempestivamente il modale di setup o sblocco PIN quando non già visibile.

<br>

- 🔐🧬 **Hardening & Bonifica Buffer PRF (`SDK.js` `v2.3.8.3`):** <br> Rafforzata la bonifica dei buffer sensibili in `PanzerVaultManager` (`prfOutputCopy`, `challenge`, `userId`, `credIdCopy`, `saltCopy`, `prfCopy`, `pinBytes`, `prfSalt`) nei blocchi `try/finally` e garantito lo zero-out preventivo del `prfBuffer` in `_sendPrfUnlockToSW` in caso di mancata disponibilità del controller o buffer non valido.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.3.4, SANDBOX VIEWER v1.0.1.0 & SDK v2.3.8.2 (<code>🧹🛡️ Bonifica DOM Senza innerHTML & Hardening Visore</code>)</strong></summary>

<br>

- 🧹 **Eliminazione Completa di `innerHTML` (`app.js` `v2.4.3.4` & `js/sandbox_viewer.js` `v1.0.1.0`):** <br> Sostituiti tutti gli svuotamenti e i montaggi HTML tramite `replaceChildren()` e `DocumentFragment` in `renderStorageTable` (riga vuota e badge di stato cache), `btnClearLog`, `showPinModal` / flusso PRF e nel visore `js/sandbox_viewer.js` (`PANZER_CLEAR_VIEWER`, `PANZER_RENDER_VIEWER` e montaggio pagine PDF).

<br>

- 🔒👁️ **Aggiornamento Visore Isolato `js/sandbox_viewer.js` (`v1.0.1.0`):** <br> Allineata la versione del modulo `js/sandbox_viewer.js` con bonifica DOM nativa (`replaceChildren()` / `DocumentFragment`) mantenendo invariati il controllo `nonce`, la verifica `event.source === window.parent`, la sigillatura `channelSealed`, la revoca degli Object URL e la gestione zoom/panning.

<br>

- 🪳 **Bug Fix: SDK (`v2.3.8.2`)**

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ APP v2.4.3.3 & SANDBOX VIEWER v1.0.0.4 (<code>🔒👁️ Visore Sandbox CSP, Handshake Nonce, Zoom & Panning</code>)</strong></summary>

<br>

- 🔒👁️ **Visore Isolato con `srcdoc` e Modulo `js/sandbox_viewer.js` (`v1.0.0.4`):** <br> Separato il codice del visore nel file esterno `js/sandbox_viewer.js` (incluso in `getDefinedCoreAssets` in `app.js` `v2.4.3.3`) con `iframe` `sandbox="allow-scripts"` senza script inline.

<br>

- 🤝📩 **Handshake su `nonce` & Trasferimento `ArrayBuffer`:** <br> Sincronizzazione tramite `PANZER_VIEWER_READY`, `PANZER_RENDER_VIEWER`, `PANZER_RENDER_ACK`, `PANZER_VIEWER_ERR` e `PANZER_CLEAR_VIEWER` con invio di copie `ArrayBuffer` (`.slice(0)` e `pageBlob.arrayBuffer()`).

<br>

- 🔭🖐️ **Zoom Stabile (`1.0`–`3.0`) e Panning Desktop/Mobile:** <br> Ripristino pulito al `100%`, trascinamento tramite pointer/touch quando `zoom > 1.0` e soglia minima di `currentZoom` fissata a `1.0` sui pulsanti `+`/`-`.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.8.1 & APP v2.4.3.1 (<code>🔐🧬 WebAuthn PRF & Fallback Multilivello</code>)</strong></summary>

<br>

- 🔐🧬 **Sblocco e Registrazione WebAuthn PRF (`SDK v2.3.8.1`):** <br> Aggiunti in `PanzerVaultManager` i metodi `canUsePrf()`, `_getPrfConfigFromSW()`, `_sendPrfUnlockToSW()`, `unlockVaultWithFallback()` e `registerPrfCredential()` con fallback automatico su authenticator esterni (`USB/NFC/QR`), gestione dei casi senza `prf` in creazione, ripiego sicuro sul PIN e bonifica dei buffer in RAM.

<br>

- 🎛️ **UI Passkey / Biometria & Gestione Scheda (`APP v2.4.3.1`):** <br> Aggiornato `showPinModal` con la modalità `register-prf`, il pulsante di sblocco rapido via Passkey/Biometria nella schermata `unlock`, il flusso post-setup per associare una Passkey e il controllo del ciclo di vita scheda (`panzer_tab_active` e blocco su `beforeunload`).

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.8 (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🪳🔑 **Bug fix, gestione chiave di sessione, allineata al SW.**

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ SDK v2.3.7 & APP v2.4.2 ( <code>🔄📊 GUI DashBoard & PanzerVaultManager PIN Integration</code> )</strong></summary>

<br>

- 🔏🔒 **PanzerVaultManager & Gestione Sessione PIN ( SDK v2.3.7 ) :** <br> Implementazione del gestore di sicurezza per il timer di inattività a 10 minuti (con auto-lock della RAM), il bridge IPC asincrono e la gestione trasparente del wrapping della chiave basato su PIN (`wrapped_master_key`).

<br>

- 🛡️ **Risoluzione Stallo Post-Refresh ( `initVaultCheck` & `app.js` v2.4.2 ) :** <br> Ottimizzazione del controllo dello stato del caveau all'avvio: se il sistema rileva che la stiva è configurata ma bloccata dopo un refresh ( `unlocked: false` ), forza l'apertura immediata del modale di sblocco PIN ( `showPinModal('unlock')` ), eliminando lo stallo indefinito sul log *"In attesa dell'avvio del modulo applicativo PA..."*.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.4.0 (<code>🔄📊 GUI DashBoard</code>)</strong></summary>

<br>

- 🔒 **Visore Sandbox Protetto (`openInSandbox`):** *Fix, apertura immediata del visore con loader di attesa del caricamento del PDF rasterizato.*

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.8 (<code>🔄📊 GUI DashBoard & Sandbox</code>)</strong></summary>

<br>

- 🔒 **Visore Sandbox Protetto (`openInSandbox`):** <br> Isolamento tramite `iframe` (`sandbox="allow-scripts"`) e zoom universale istantaneo su Blob rasterizzato.

<br>

- 💻 **Gestione Sicura RAM (`closeSandbox`):** <br> Controllo `!activeRawBuffer.detached` e sanitizzazione Heap con `Uint8Array.fill(0)` prima del rilascio definitivo.

<br>

- ❄️ **Deep Freeze:** <br> Configurazioni e manifesto PA congelati in sola lettura all'avvio.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.6 (<code>🐺🗄️ Watchdog & Hardening</code>)</strong></summary>

<br>

- 🛡️ **Watchdog Integrità Stiva Anti-Wipe:** <br> Protezione intelligente contro lo svuotamento imprevisto della memoria, resilienza al riavvio e popup di ripristino guidato con un click.

<br>

- 🪨 **Hardening GUI DashBoard (`app.js`):** <br> Aggiornamenti di sicurezza sull'interfaccia.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.4 (<code>🪨 Hardening</code>)</strong></summary>

<br>

- 🔒 **Immutabilità Totale (`Object.freeze`):** <br> Sigillatura dei modali di blocco (`incognitoBlocker`, `cacheWipeBlocker`, `purgeSuccessBlocker`), dei Core Assets e del payload IPC (`safePayload`).

<br>

- 💻 **Dashboard Client Hardening (`app.js`):** <br> Sanitizzazione input di ricerca (`filterQuery`) da caratteri di controllo ASCII e sostituzione di `innerHTML` con `document.createElement` e `textContent` in `renderStorageTable` per prevenire DOM-based XSS.

</details>

<br>

<details>
<summary><strong>🪳 Bug Fix v2.3.3 (<code>app.js</code>)</strong></summary>

<br>

- ⚡ Ottimizzazione delle prestazioni visive di `renderStorageTable()` su dispositivi datati tramite `DocumentFragment`.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3.2 (<code>➕🔄 Ciclo di Vita & Modali</code>)</strong></summary>

<br>

- ⚡ **Controllo Ciclo di Vita:** <br> Aggiunta opzione `autoInit` nel costruttore e metodo pubblico `destroy()` per la pulizia sicura di timer ed event listener.

<br>

- 🧱 **Motore Grafico Modale Unificato (`_renderModalBlocker`):** <br> Gestione centralizzata dei modali e ripristino automatico dello scroll.

<br>

- 📚 **JSDoc Completo:** <br> Integrazione di `@typedef`, `@param`, `@returns` per supporto IntelliSense negli IDE.

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.3 (<code>➕🔄 Funzionalità</code>)</strong></summary>

<br>

- 🐺🗄️ **Watchdog Integrità Stiva:** <br> Monitoraggio periodico della cache con popup personalizzabile per purga volontaria o involontaria.

<br>

- 🕵️‍♂️ **Rilevamento Incognito Selettivo:** <br> Controllo mirato esclusivamente su motori Chromium/Blink.

<br>

- 🌐🔄 **Gestione Rete Resiliente:** <br> Badge dinamico On-line/Off-line e auto-risincronizzazione della stiva al ritorno della rete.

<br>

- 📌🗄️ **Prefisso Cache Parametrico:** <br> Gestione centralizzata (`PA_PANZER_ENGINE_v` / `user_PA_PANZER_ENGINE_v`).

</details>

<br>

<details>
<summary><strong>📣 NOVITÀ v2.1 (<code>🐛 BUG Fix</code>)</strong></summary>

<br>

- 🔧 Fix generali su `SDK.js`, `ServiceWorker.js`, Sandbox Visore, Sync Stiva Bunker e aggiornamento GUI Dashboard (`app.js`).

</details>

</details>
<br>

<details>
<summary><strong>🔍🧪 Espandi Changelog <br> TOOL 🔬🧬 FORENSE OFFLINE & AUDIT BREAK-GLASS PIN ( <code>PANZER_ANALISI_FORENSE_DEMO.html</code> )</strong></summary>

<br>
<details>
<summary><strong>🔬🧬 NOVITÀ v3.8 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>
<br>

- 🟩🔎 **Popup Dettaglio Tag Forense 64×64 sul Riquadro Verde (<code>showFoundResidual</code>, <code>openTagModal</code>, <code>foundTagHit</code>):** <br> Mantenuta pulita la panoramica del <em>Residuo High-Pass</em> con il solo bordo verde sul blocco 64×64 valido e introdotto il modale dedicato <code>openTagModal</code> all'apertura su clic del riquadro verde, con visualizzazione ingrandita del tag allineato alla fase del decoder, chiusura tramite <code>Esc</code> / pulsante / clic esterno e ripristino del focus.

  - ℹ️ **Cosa fa:** consente di ispezionare nel dettaglio il tag 64×64 rilevato senza sovrapporre scritte all'anteprima del residuo.

<br>

- 🖼️🛡️ **Validazione Formati Immagine, Magic Bytes & Fallback Decodifica (<code>isSupportedImageBlob</code>, <code>matchesKnownImageMagicBytes</code>, <code>loadImageBlob</code>):** <br> Aggiunto il controllo dimensionale (tetto a 64 MB), l'esclusione di <code>SVG</code>, la verifica delle firme binarie (<em>magic bytes</em>) e dell'estensione, oltre al blocco temporaneo dei controlli di acquisizione e al ripiego su <code>FileReader</code> (DataURL) in caso di errore di decodifica da <em>Object URL</em>.

  - ℹ️ **Cosa fa:** previene l'acquisizione di file non supportati o sovradimensionati e rende più affidabile il caricamento locale delle immagini.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.7 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🛡️🚫 **Hardening Anti-XSS Senza <code>innerHTML</code> (<code>el</code>, <code>setStatus</code>, <code>appendForensicRow</code>, <code>__paAppendAuditLog</code>):** <br> Consolidato il rendering DOM tramite <code>document.createElement</code>, <code>DocumentFragment</code>, <code>replaceChildren()</code> e <code>textContent</code> senza <code>innerHTML</code>, bloccando nella funzione <code>el()</code> gli attributi evento <code>on*</code> e gli schemi <code>javascript:</code> / <code>data:text/html</code> su <code>href</code>, <code>src</code>, <code>action</code> e <code>xlink:href</code>, e sostituendo <code>cssText</code> nella copia di riserva con assegnazioni di stile tipizzate.

  - ℹ️ **Cosa fa:** riduce la superficie di attacco DOM-based XSS mantenendo l'esecuzione autonoma <em>offline</em> (zero dipendenze esterne) e la bonifica esplicita dei buffer in RAM.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.6 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🧭🧲 **Catena di Aggancio Reticolo & Profili (<code>runGridLock</code>, <code>runPhotoLock</code>, <code>runPhotoTiles</code>, <code>runExtraction</code>):** <br> Prima dell'esecuzione dei profili (inclusa la <em>Progressiva Completa</em>), il motore esegue l'aggancio diretto della griglia sulle pagine rilevate (<code>runGridLock</code>), quindi l'aggancio fotografico multi-area con piramide/sub-armoniche e pre-classifica energetica (<code>runPhotoLock</code>, su tutti i profili tranne <em>Acquisizione Schermo/Visore</em>) e, sui profili robusti, le tessere indipendenti con allineamento di fase e mosaico a celle (<code>runPhotoTiles</code>), fermandosi al primo riscontro con <code>CRC32</code> valido.

  - ℹ️ **Cosa fa:** riduce i tempi sui riscontri a reticolo o inclinazione nota e aumenta il recupero su foto sfocate, inclinate o danneggiate localmente prima di passare alle ricerche a scala.

<br>

- 🟩🔬 **Panoramica con Riquadro Verde & Dettaglio alla Scala Vincente (<code>showFoundResidual</code>, <code>renderFoundDetail</code>):** <br> Aggiornata la visualizzazione finale del <em>Residuo High-Pass</em> mostrando la panoramica dell'immagine con rettangolo verde (o poligono ruotato per le finestre fotografiche) sull'area vincente e miniatura del residuo alla scala rilevata.

  - ℹ️ **Cosa fa:** rende immediata l'individuazione visiva della porzione d'immagine in cui è stato estratto il watermark verificato.

<br>

- 🏋️📐 **Riduzione Risoluzione su Foto Pesanti & Telemetria di Sessione (<code>runExtraction</code>, <code>__paAppendAuditLog</code>):** <br> Introdotto il ridimensionamento proporzionale oltre i 16 megapixel (<code>MAX_WORK_PIXELS = 16000000</code>), il registro automatico di avvio/esito nel <em>Registro di Audit Forense</em> e l'indicazione della fase/stadio vincente nell'esito.

  - ℹ️ **Cosa fa:** mantiene fluida l'analisi su immagini ad altissima risoluzione e traccia in modo coerente fase, regione e ingrandimento di ciascun riscontro.

<br>

- 🪟🎛️ **Chiusura Modale Break-Glass con <code>ESC</code>, Blocco Scroll Sfondo & Aggiornamento Automatico (<code>openModal</code>, <code>closeModal</code>, <code>syncAuditWithExtracted</code>):** <br> Aggiunta la chiusura tramite tasto <code>Escape</code>, il blocco dello scorrimento esterno durante l'apertura del modale, il ripristino del focus sul pulsante di apertura e l'allineamento automatico del confronto <code>DEV-ID</code> calcolato vs estratto al mutare della tabella forense o all'inserimento di un nuovo PIN.

  - ℹ️ **Cosa fa:** migliora l'ergonomia e la sicurezza della verifica <em>Break-Glass</em> evitando scroll accidentali e mantenendo sincronizzato l'esito del confronto.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.4 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🪳🧮 **Recupero ECC Mirato sul Blocco da 28 Byte (`recoverBlock28WithEcc`, `solveEccAt`, `parsePayload32`):** <br> Introdotta la correzione su sindrome a 6 byte (`ECC_COLUMNS`) per i byte `0..27` del payload da 32 byte, con recupero a 1 byte nella decodifica standard e tentativo su 2 byte in posizione ignota o fino a 4 byte tra gli 8 meno affidabili (`weakBytes`) in decodifica profonda prima della validazione strutturale e del controllo `CRC32`.

  - ℹ️ **Cosa fa:** aumenta la tolleranza ai byte alterati durante l'estrazione del payload forense mantenendo la verifica finale d'integrità `CRC32`.

<br>

- 🛑🎛️ **Controllo Ciclo di Scansione, Blocco Input & Stima Scale Periodiche (`isScanCancelled`, `scanToken`, `setScanProfileLock`, `syncScanButtonState`, `estimatePeriodicScaleHints`):** <br> Introdotti il token progressivo di sessione per l'interruzione pulita delle routine asincrone, il blocco/sblocco coerente di caricamento immagine e selettore profilo, la stima periodica delle scale candidate e il raggruppamento degli aggiornamenti di stato/cronometro per mantenere fluida l'interfaccia.

  - ℹ️ **Cosa fa:** evita sovrapposizioni tra scansioni o modifiche accidentali durante l'analisi e riduce i ridisegni UI durante il calcolo.

<br>

- 📋🗂️ **Copia Log Visibile & Sincronizzazione Titolo (`copyLogBtn`, `syncHeadingFromDocumentTitle`):** <br> Aggiunta la copia del registro di audit in ordine cronologico sulle sole righe visibili (`📋 Copia`) e l'allineamento automatico dell'intestazione `<h1>` al `<title>` del documento tramite `MutationObserver`.

  - ℹ️ **Cosa fa:** permette di esportare rapidamente il log filtrato di sessione e mantiene sincronizzati titolo scheda e intestazione principale.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.3 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 📷🧲 **Aggancio Fotografico Multi-Area & Multi-Reticolo (`runPhotoLock`, `estimateLattice`, `samplePlane`):** <br> Stima passo e inclinazione del reticolo 64×64 tramite autocorrelazione FFT 2D pesata contro testo e bordi su più aree dell'immagine ( **inclusa piramide ridotta per zoom estremi, sottomultipli `P/2` e `P/3`, raffinamento locale di scala/angolo e finestre raddrizzate crescenti** ).

  - ℹ️ **Cosa fa:** aggancia il reticolo anche su foto grandi, inclinate, compresse ( **come quelle inviate tramite WhatsApp** ) o con ingrandimenti marcati.

<br>

- 🧩🔀 **Tessere Indipendenti & Incrocio di Fase su Aree Degradate (`runPhotoTiles`, `enhanceLocalContrast`, `rotateBilinear`, `runPhonePhotoStage`):** <br> Valuta e ordina le finestre del reticolo per energia, raffina scala e inclinazione sulle tessere migliori, applica filtro fine per immagini molto compresse/sfocate/sovraesposte, allinea per fase le finestre coerenti (`foto·incrocio`) e affianca contrasto locale anti-riflesso e rotazioni angolari.

  - ℹ️ **Cosa fa:** recupera il payload anche quando porzioni dell'immagine sono sfocate, sovraesposte, con riflessi o compresse, isolando le finestre sane o sommando solo quelle coerenti.

<br>

- 🔬🎯 **Stima Periodica Scale, Residuo Mirato & Gestione Foto Pesanti (`estimatePeriodicScaleHints`, `showFoundResidual`):** <br> Affianca suggerimenti di scala basati sulla periodicità del residuo, mostra nel riquadro High-Pass il residuo dell'area e della scala effettivamente vincenti e riduce la risoluzione di lavoro oltre i 16 MP per mantenere fluida la scansione sulle foto ad alta risoluzione.

  - ℹ️ **Cosa fa:** velocizza la ricerca delle scale probabili, rende leggibile il residuo del riscontro trovato e previene blocchi o lentezze sulle foto molto grandi.

</details>
<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v3.0 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🚀🧲 **Scansione Rapida con Aggancio Diretto del Reticolo & Stima Periodica (`runGridLock`, `detectPageBoxes`, `estimateGridPeriods`, `fftInPlace`, `estimatePeriodicScaleHints`):** <br> Accelerata la ricerca del watermark 64×64 tramite aggancio preventivo del reticolo, FFT radix-2 e affinamento sulle scale più probabili prima dei profili completi.

  - ℹ️ **Cosa fa:** trova prima il passo del reticolo sull'immagine riducendo drasticamente i tempi sulle scansioni standard.

<br>

- 🖋️🔇 **Ripiegamento Pesato sui Bordi & Cessione Fluida (`foldEdgeWeighted`, `tick`, `scanProgress`):** <br> Introdotto il ripiegamento pesato inversamente all'energia locale insieme a barra di avanzamento, timer con stima residua (`ETA`) e cessione non bloccante tramite `MessageChannel` / `requestAnimationFrame`.

  - ℹ️ **Cosa fa:** attenua l'effetto di testo e bordi sui documenti e mantiene reattiva l'interfaccia durante il calcolo.

<br>

- 🗂️🔏 **Registro di Audit di Sessione, Filtro Verificati & Espansione Viste:** <br> Aggiunto il pannello `Registro di Audit Forense` con filtro tra tutti i riscontri e soli watermark verificati (`toggleValidOnlyBtn`), copia del log visibile (`copyLogBtn`), svuotamento (`clearLogBtn`) e toggle di espansione per tabella e riquadri `Origine` / `Residuo High-Pass`.

  - ℹ️ **Cosa fa:** tiene traccia dei riscontri della sessione e permette di filtrare, copiare o espandere risultati e anteprime.

<br>

- 🧯🔓 **Interruzione Sicura & Sblocco Pulsanti (`wipeRam`, `setScanProfileLock`, `syncScanButtonState`):** <br> Aggiornata l'interruzione/bonifica con `🧯 Interrompi e bonifica`, riabilitando subito caricamento immagine e selezione profilo a fine scansione e mantenendo l'avviso su cambio PIN quando un `DEV-ID` Break-Glass è già calcolato.

  - ℹ️ **Cosa fa:** ferma e pulisce la memoria in sicurezza e sblocca i controlli senza lasciare lo stato bloccato.

</details>

<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v2.0 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🧮🛡️ **Decodifica & Correzione Errori Reed-Solomon `RS(28, 22)` su `GF(256)` :** <br> Integrato il motore matematico `recoverBlock28WithEcc` su campo di Galois `GF(256)` (sindromi `GF_EXP`, algoritmo di *Berlekamp-Massey*, ricerca radici di *Chien* e correzione ampiezza errori di *Forney*) in `parsePayload32`, consentendo di riparare automaticamente fino a **3 byte alterati** nel blocco da 28 byte prima della verifica finale **CRC32** (`bytes 28..31`), aumentando drasticamente il tasso di recupero su foto di schermo, screenshot compressi e ritagli parziali.

<br>

- 📊🗂️ **Tabella Risultati Multi-Riga & Esportazione :** <br> Aggiornato `setFoundTable` per accodare progressivamente ogni nuovo ritrovamento valido nella tabella forense, sincronizzando dinamicamente i riferimenti all'ultima riga (`syncLatestRowRefs` / `getLatestRowFormattedLine`) con numero riga, badge di stato e data/ora locale di rilevamento.

<br>

- 🔒🖼️ **Lock Controlli Immagine & Sblocco Su Bonifica :** <br> Introdotto il blocco preventivo dei controlli di caricamento (`isImageLocked` / `setImageInputLock`) durante ed al termine della scansione per proteggere i risultati estratti da sovrascritture accidentali fino all'esecuzione di `Bonifica e stop`.

</details>

<br>

<details>
<summary><strong>🔬🧬 NOVITÀ v1.6 (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

- 🔍🧪 **Analisi Forense Offline & Audit Break-Glass PIN (`PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Introdotta la pagina HTML funzionante anche offline per estrarre il carico forense protetto da CRC32 da immagini, foto o screenshot tramite profili multipli, con bonifica RAM e **Audit Forense Break-Glass PIN** dotato di rilevamento hardware/OS della postazione (`💻 Rileva PC`), selettori manuali, calcolo del `DEV-ID` dal PIN (`🧮 Calcola e Verifica DEV-ID`) e riscontro automatico con il `DEV-ID` estratto.

  - 👉📥 [PANZER_ANALISI_FORENSE_DEMO.html](/PANZER_ANALISI_FORENSE_DEMO.html)

<br>

- 📋🛡️ **Intestazione Documentale & Metadati Istituzionali (`PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Aggiunta l'intestazione commentata a inizio file con quadro d'insieme dell'ecosistema, nota sperimentale, riferimenti di licenza (**EUPL v1.2** / **Linee Guida AgID Art. 68–69 CAD**), descrizione operativa e sintesi dei 4 moduli principali (acquisizione/parsing multi-profilo, estrazione watermark 64×64 con CRC32, audit Break-Glass `DEV-ID` e bonifica RAM).

<br>

- 📚✨ **Documentazione JSDoc con Emoji sugli Script (`PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Integrate intestazioni **JSDoc** complete (`@param`, `@returns`, `@async` ed emoji identificative) su tutte le funzioni e routine degli script inline (motore di decodifica High-Pass/fold 64×64, profili di scansione graduale/Robot/foto, gestione cronometro/UI, calcolo `HMAC-SHA256` per il `DEV-ID` Break-Glass e bonifica buffer `Uint8Array.fill(0)`).

<br>

- 🪳 **BUG FIX: Generali...**

- 🪳🚀 **BUG FIX: Velocità Scansione Forense.**

</details>


</details>