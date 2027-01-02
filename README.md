## 🇮🇹🇪🇺 Cataloghi Ufficiali :

* 🇮🇹 **[👉 Scheda Ufficiale <br> Developers Italia](https://catalogo-software.developers.italia.it/software/97277934-47b7-4310-92fc-e13927026f4e)**

* 🇪🇺 **[👉 Scheda Ufficiale <br> EU OSS Catalogue](https://interoperable-europe.ec.europa.eu/it/eu-oss-catalogue/solutions/panzer-core-framework)**

  <details>
    <summary><strong>🏛️ Logo ( PWA - Demo ):</strong></summary>

    <p align="center">
      <img src="/Panzer-Core-Framework_Logo_PA.svg" width="180" alt="Panzer-Core-Framework Logo PA">
    </p>
  </details>

***

![LOGO](https://img.shields.io/badge/Logo-⚙️🪖_CORE_PANZER_v8.x+-1f4e79)

<p align="center">
  <img src="https://raw.githubusercontent.com/zero419-web/Panzer-Core-Framework/main/sw_logo.svg" width="180" alt="Core Logo - Panzer v8.1.1+">
</p>

<h1 align="center">🏗️ PANZER SDK & CORE FRAMEWORK</h1>

<p align="center">
  <img src="https://img.shields.io/badge/🌀_PANZER_SDK-v2.5.0.0-1f4e79" alt="SDK Badge">
  <img src="https://img.shields.io/badge/📊_PANZER_APP-v2.4.7.0-2563eb" alt="App Badge">
  <img src="https://img.shields.io/badge/🔒👁️_SANDBOX_VIEWER-v1.6.4.0-6d28d9" alt="Sandbox Viewer Badge">
  <img src="https://img.shields.io/badge/🔬🧬_TOOL_FORENSE_PANZER-v4.5-0f766e" alt="Panzer Forensic Tool Badge">
  <img src="https://img.shields.io/badge/⚙️🪖_CORE_PANZER-v8.1.1+-4f4f00" alt="Core Badge">
  <img src="https://img.shields.io/badge/RefArch-📱_PWA_x_PA-af0000" alt="RefArch Badge">
  <img src="https://img.shields.io/badge/Licenza-🇪🇺_EUPL_v1.2-0055a5" alt="License Badge">
</p>

<details>
  <summary>💡 <strong>Cosa puoi testare nella demo live</strong></summary>
<br>

* **🌐 La demo live permette di testare immediatamente:** la Resilienza di rete, la Modalità Bunker 🗄️, la simulazione Lie-Fi 🤥🛜, lo **Smart Upload / `RET_DB_UPLOAD`** (coda cifrata `PANZER_Outbox`, handshake con chiave di sessione effimera verso `api/gateway.php`, invio anche a caveau chiuso tramite lasciapassare in RAM e cancellazione solo con ricevuta `X-PWA-Ack` del server), lo sblocco tramite **PIN o WebAuthn PRF / Passkey** 🔐🧬 (con contatore biometrico dedicato non distruttivo da 9 tentativi, intervallo minimo anti-hammering di 500 ms, gestione `prfLocked` e sospensione temporanea senza distruzione del caveau), la preferenza **auto-sync allo sblocco**, gli avvisi dedicati di **chiusura Caveau**, **inattività / limite massimo di consultazione del visore**, la consultazione isolata dei documenti nel visore sandbox 🔒👁️ (con **PDF.js** confinato nell'`iframe` sandboxato, canale `MessageChannel` autenticato, **watermark forense 64×64** con ECC `RS(28, 22)` + `CRC32` ancorato al `DEV-ID` e kill-switch anti-tampering DOM), il Download 📥 simultaneo delle risorse dal Manifesto, il **Break Tool (sperimentale)** per test controllati di interruzione/breakpoint e la **verifica forense offline** ([`PANZER_ANALISI_FORENSE_DEMO.html`](/PANZER_ANALISI_FORENSE_DEMO.html) `v4.5` ) con **auto-calibrazione prospettica** (`detectScreenQuad` / `calibratePerspective` / `gridStrengthSquare`), catena di aggancio reticolo/foto/tessere, residuo *High-Pass* con riquadro verde e modale dettaglio tag `openTagModal`, validazione formati/magic bytes/fallback decodifica e calcolo/confronto del `DEV-ID` da PIN + parametri dispositivo (`🖥️ Rileva PC` o selezione manuale).

</details>

> [!TIP]
> 📜 **Storico Versioni :** 
>
> **[👉 CHANGELOG.md](https://github.com/zero419-web/Panzer-Core-Framework/blob/main/CHANGELOG.md)**.
>

<details>
  <summary>🔐 <strong>Requisiti PIN per provare la Demo</strong></summary>

* **🔐 PIN per provare la `Demo`**

  * 📏 **Lunghezza** <br> **( `16–32 caratteri` ) :**
    * Password a **15 caratteri** `Generate da alcuni gestori` vengono rifiutate.

  * 🎲 **Regole base <br> ( `entropia >= 2.35, min. 6 caratteri distinti` ) :**
    * niente sequenze continue o invertite di 6+ caratteri, niente ripetizioni banali o parole/sequenze comuni.

</details>

<h2 align="center">
  <a href="https://zero419-web.github.io/Panzer-Core-Framework/">
    <strong>👁️‍🗨️ PROVA LA DEMO LIVE ON-LINE 🌐</strong>
  </a>
</h2>

<br>

- 🧪 **Esempio PIN conforme da 32 caratteri :**
```text
K9#mP2$vL8@xQ4!zR7&wN3*tY6^bH1+j
```

<details>
<summary><b>📖 Approfondimento: perché il PIN è così rigoroso, difesa anti-brute-force offline</b></summary>

* ⚙️ **Costo di derivazione <br> ( `PBKDF2_PIN_Iterations` — `900.000` iterazioni, fallback `100.000` ) :**
   * Alza il lavoro computazionale per derivare la chiave di wrapping ( `KEK` ) con `PBKDF2-SHA256`, rallentando i tentativi di brute-force offline su eventuale materiale cifrato/avvolto estratto localmente; se la variabile manca o ha valori non validi nel config viene applicato il fallback a **100.000 iterazioni** ( **aumentarlo accresce la difesa ma allunga i tempi di sblocco/setup/cambio PIN** ).

* 📏 **Lunghezza <br> ( `16–32 caratteri` ) :**
   * Amplia lo spazio delle chiavi candidabili e scarta stringhe corte ( **come password generate a 15 caratteri dai gestori** ), rendendo più onerosi gli attacchi offline.

* 🎲 **Complessità ed entropia <br> ( `>= 2.35, min. 6 caratteri distinti` ) :**
   * Contrasta **PIN deboli** o ripetitivi; vietate sequenze continue o invertite di 6+ caratteri, ripetizioni di pattern/blocchi ( **3–8 caratteri** ) e parole o sequenze comuni bloccate ( *bersagli tipici di dizionari e attacchi offline* ).

* 🛡️ **Buone Pratiche Operative <br> ( Generatore Integrato / Gestore Password `32 caratteri` + `Passkey` ) :**
   * Evita PIN mnemonici legati all'Ente ( *es. nome Comune, reparto o anno* ), vulnerabili ad attacchi a dizionario mirati; puoi usare il generatore integrato a **32 caratteri** in fase di setup (`🎲 Genera random PIN (32)` con conferma post-copia, bonifica temporanea e pulizia della clipboard) oppure un gestore protetto da blocco schermo/2FA come **Google Password Manager** ( *già nativo su Chrome/Chromium e Android* ), e abbina subito una **Passkey / Biometria** ( `WebAuthn PRF` ) per lo sblocco rapido quotidiano sul campo.

* 🔄 **Cambio PIN :**
   * In fase di cambio il nuovo PIN deve essere **diverso** dall'attuale.

* ℹ️ **Soglia di sicurezza :**
   * Durante lo sblocco, ogni PIN errato impone un'attesa crescente (**1, 5, 15, 30 e 60 minuti**) e **⚠️ il 6° errore** comporta la distruzione della stiva (`WIPED`) tramite percorso unificato `registerPinFailure`. I fallimenti biometrici/PRF dispongono invece di un contatore separato e non distruttivo (`MAX_PRF_ATTEMPTS = 9`, `getMaxPrfAttempts()`) con rate-limit (`PRF_MIN_INTERVAL_MS = 500 ms` / `touchPrfAttemptGate` e `REPORT_PRF_FAILURE`), che sospende la sola via Passkey (`prfLocked`) richiedendo il PIN senza azzerare il caveau.

</details>

<details>
<summary><strong>🔍🧪 TOOL 🔬🧬 ANALISI FORENSE OFFLINE &amp; VERIFICA DEV-ID PIN (<code>PANZER_ANALISI_FORENSE_DEMO.html</code>)</strong></summary>

<br>

**ℹ️ In parole semplici:** È una pagina web (`utilizzabile anche offline`) che legge da un'immagine o da una foto di schermo la marcatura forense impressa dal Visore PANZER 🔒👁️, corregge eventuali alterazioni tramite **ECC su 28 byte / RS(28, 22) su GF(256)**, controlla che i dati siano integri (**tramite CRC32**) e permette di verificare se il codice dispositivo (`DEV-ID`) corrisponde a un PIN Break-Glass e a una specifica postazione.

- 🔍🧪 **Catena di aggancio, profili e lettura marcatura forense ( `PANZER_ANALISI_FORENSE_DEMO.html` v4.5 ):**<br>
  Analizza un'immagine caricata, trascinata o incollata (`anche senza connessione`, con controllo dimensionale fino a 64 MB, esclusione SVG, verifica magic bytes/estensione, fallback `FileReader` DataURL e riduzione proporzionale oltre i 16 MP) avviando prima l'aggancio **🟦 Zone piatte** (`runFlatLock`: esclude i bordi del disegno e media i soli pixel uniformi, per i **loghi complessi** ingranditi), poi l'aggancio diretto della griglia sulle pagine rilevate (`runGridLock`), poi l'aggancio fotografico multi-area con piramide, sub-armoniche e pre-classifica energetica (`runPhotoLock` su tutti i profili tranne *Acquisizione Schermo/Visore*), lo stadio di **auto-calibrazione prospettica** (`detectScreenQuad`, `calibratePerspective`, `gridStrengthSquare`, `runCalStage` per distorsioni trapezoidali o inclinazioni marcate) e, sui profili robusti, le tessere indipendenti con allineamento di fase e mosaico a celle (`runPhotoTiles`), per poi proseguire con i profili di scansione (*dal controllo rapido a quello graduale completo, parti, zoom, scala, contrasto e inclinazioni*) fermandosi al primo `CRC32` valido. Da **v4.4** la scansione pesante gira in **Multi Web Worker**: con profilo 🧭 Progressiva Completa i sei profili partono in parallelo (dalla **v4.5** le Zone piatte sono cercate solo dal primo worker) e il primo CRC32 valido termina gli altri; l’UI (stile Break-Glass / GitHub-dark) resta sul main thread. Estrae i dati impressi a blocchi `64×64` (**🏛️ ENTE**, **🕒 DATA E ORA**, **🖥️ POSTAZIONE**, **🪪 DEV-ID** e **🔖 SID**), mostra il residuo *High-Pass* con panoramica, bordo verde sull'area vincente e modale dettaglio tag `openTagModal` (chiusura con `Esc` / pulsante / clic esterno e ripristino focus), traccia la sessione nel *Registro di Audit Forense* (con filtro verificati e copia log visibile) e azzera i buffer in memoria tramite **Bonifica RAM 🧹**.

- 🔨🔐 **Verifica Break-Glass PIN (`🧮 Calcola e Verifica DEV-ID`):**<br>
  Consente di rilevare i dati della postazione (`🖥️ Rileva PC`) o selezionarli manualmente. Se non eseguito sul dispositivo che ha creato il tag 🏷️, inserisci il PIN Break-Glass (`16–32 caratteri`), ⚙️ calcola il `DEV-ID` corrispondente a PIN e postazione e confrontalo con il `DEV-ID` letto dall'immagine, con chiusura tramite `Escape`, blocco dello scorrimento esterno, ripristino del focus e sincronizzazione automatica al variare della tabella o del PIN.

  - 👉📥 [PANZER_ANALISI_FORENSE_DEMO.html](/PANZER_ANALISI_FORENSE_DEMO.html)

<details>
<summary>🖼️ Mostra screenshot dell'interfaccia</summary>

<br>

<img src="/Panzer_Simple_DOC_for_PA/Tool_screenshot.webp" alt="UI di PANZER FORENSE DEMO" width="760">

</details>
</details>

---

## 🎯 A chi è rivolto: Blueprint di Sicurezza per gli Operatori PA sul Campo

**⚙️🪖 Panzer-Core-Framework** non è un framework per realizzare comuni siti web istituzionali, ma un **🎖️ Blueprint architetturale di difesa attiva** progettato per proteggere gli operatori della Pubblica Amministrazione che lavorano in mobilità, su dispositivi in scenari critici:

<details>
<summary><strong>👇 Espandi i Casi d'Uso...</strong></summary>
<br>

* **🚓 Polizia Locale :** Consultazione protetta di prontuari, ordinanze e planimetrie operative su tablet di servizio ( **assegnati o di squadra** ) con autodistruzione rapida dei dati locali (*Tabula Rasa*) in caso di smarrimento o manomissione.

* **🏕 Protezione Civile :** Accesso garantito a piani di emergenza, mappe e procedure di intervento in assenza totale di rete ( *Bunker Mode* ) o con connettività degradata ( *Lie-Fi* ).

* **🏥 Sanità Territoriale :** Consultazione cifrata di protocolli clinici, linee guida e modulistica operativa su dispositivi assegnati, evitando la persistenza di file in chiaro nella memoria del terminale.

* **🌿 Controlli Ambientali :** Ispezione sicura di allegati tecnici, schede e planimetrie acquisite sul campo tramite **Visore Sandbox isolato**, proteggendo il browser da file PDF o immagini malevole ( *polyglot* ).

**⚠️⚖️ Nota Operativa & GDPR <br> ( `Dispositivi Condivisi vs. Assegnati` ) :** Sui terminali condivisi da una squadra o su più turni, il caveau cifrato ( *single-vault* ) è raccomandato per la consultazione di documentazione tecnica, normativa e operativa priva di dati personali (es. prontuari, modulistica in bianco, mappe e procedure). Qualora l'operatività richieda l'accesso offline a dati personali sensibili o soggetti a tracciamento individuale, si raccomanda l'assegnazione nominativa del terminale oppure l'uso di profili utente separati a livello di sistema operativo ( `Android/Windows` ) per garantire l'accountability prevista dal GDPR.


| 💡 **Per RTD e CISO** |
| :--- |
| Questo repository dimostra come ottenere resilienza offline, cifratura client-side e protezione *Zero-Trust* utilizzando esclusivamente standard nativi del browser nel **Core Engine e nell'SDK** (**Core Engine e SDK 100% Zero-Dependency su Vanilla JS nativo**, mentre **PDF.js 6.2.108** è integrato ed eseguito esclusivamente in isolamento dentro l'iframe del Visore Sandbox), riducendo al minimo i rischi di *supply chain* e azzerando i costi di licenza. |

| 🏛️ **Contesto d'Adozione (`Piccoli Comuni & Scudo di Emergenza` 🛡️)** |
| :--- |
| Questo progetto nasce per offrire agli **👨‍💻 Istruttori Informatici** di piccoli enti locali e realtà PA a **budget ridotto o zero ❌💰** una soluzione immediata per proteggere l'operatività sul campo e mettere in sicurezza applicativi web 🏚️ *legacy* (anti *Vendor Lock-in*), senza dover acquistare costose licenze MDM o sviluppare app native. Funge da **presidio tattico di continuità operativa e mitigazione rapida del rischio**, ideale come *ponte transitorio* mentre l'ente pianifica o completa la migrazione verso infrastrutture cloud qualificate. |

* 📊 Tabella Comparativa di Posizionamento

| Dimensione Operativa | 🌐 PWA / Web App Standard | ⚙️🪖 Panzer-Core-Framework | 🏢 Soluzioni MAM / Container Enterprise |
| :--- | :--- | :--- | :--- |
| **Protezione Dati Offline** | ❌ Nessuna (dati in chiaro in Cache/IndexedDB) | ✅ **AES-GCM 256-bit** (`PWA_Vault`) con Key Wrapping | ✅ Cifratura container a livello applicativo/OS |
| **Autenticazione & Sblocco** | ⚠️ Token di sessione standard | ✅ **PIN (PBKDF2)** + **Passkey/Biometria (WebAuthn PRF)** | ✅ SSO / Biometria / Certificati MDM |
| **Difesa da Manomissione Locale** | ❌ Nessuna ( fiducia cieca nel disco 💾 ) | ✅ **Firma contestuale (`X-PWA-Hash`)**, Canary, **DEV-ID HMAC** & *Thermal Shield* | ✅ Controlli di integrità / Jailbreak-Root detection |
| **Apertura Documenti Sensibili** | ⚠️ Viewer nativo del browser (rischio exploit) | ✅ **SW Forensics v5.7 + Policy DNA PDF & PAdES/CAdES/P7M** + **Sandbox `iframe` opaco** con **PDF.js isolato nel visore**, **Watermark 64×64 (ECC + CRC32)** & **Kill-Switch DOM** | ✅ Viewer isolato proprietario / CDR |
| **Reazione a Inattività / Accessi Forzati** | ❌ Sessione persistente | ✅ **Auto-lock (60s)**, rate-limit PRF + lock non distruttivo, avvisi Caveau/Visore, tetto sessione visore, zero-out RAM e **Wipe locale atomico ( *Tabula Rasa* ☢️💣 )** | ✅ Remote Wipe / Blocco selettivo app |
| **Tracciamento & Wipe Dispositivo** | ❌ Nessuno | 🟡 **Modello Ibrido** (via funzioni native gratuite Android/Windows) + **Audit Forense `DEV-ID` offline** | ✅ Controllo hardware centralizzato |
| **Indipendenza & Supply Chain** | ⚠️ Spesso legata a framework e pacchetti esterni | ✅ **Core Engine e SDK 100% Zero-Dependency (Vanilla JS nativo)**; **PDF.js 6.2.108** isolato nell'iframe del Visore Sandbox | ❌ Codice proprietario chiuso (*Vendor Lock-in*) |
| **Costo Licenze & Riuso PA** | 🟢 Variabile | 🟢 **Gratuito — Licenza aperta EUPL v1.2 e metadati `publiccode.yml` secondo Linee Guida AgID sull'acquisizione e il riuso di software per le PA (Art. 68 e 69 del CAD)** | 🔴 Canoni annuali per singolo dispositivo/utente |

* **ℹ️💡 Nota per RUP, RTD e CISO :** *Panzer-Core-Framework* non sostituisce un sistema **MDM** completo nella gestione hardware del dispositivo ( es. `policy di sistema operativo, blocco fotocamera o installazione pacchetti OS` ), ma **pareggia le garanzie di sicurezza sul perimetro applicativo e documentale**, *offrendo un presidio tattico immediato a costo zero per gli Enti Locali.* 🏛️

| 🛡️💡 **Strategia Consigliata per RTD e CISO: Il "Modello Ibrido" a Costo Zero (`OS Nativo + Panzer`)** |
| :--- |
| Per chiudere anche il perimetro hardware senza acquistare licenze MDM commerciali, l'Ente può abbinare **Panzer-Core-Framework** agli strumenti di sicurezza già inclusi gratuitamente nei sistemi operativi (**Android** e **Windows**):<br><br>• **📍 Tracciamento GPS e Remote Wipe (`Lato OS`) :** Tramite i servizi nativi gratuiti (*Trova il mio dispositivo* di Google o *Trova il mio dispositivo* di Microsoft) l'amministratore può localizzare, bloccare o formattare da remoto l'intero terminale in caso di furto o smarrimento.<br><br>• **🔒 Modalità Chiosco / App Pinning (`Lato OS`) :** Attivando il blocco su singola app (*Fissa schermo* su Android o *Accesso assegnato* su Windows), si impedisce l'uso improprio del tablet sul campo.<br><br>• **🔐 Caveau Cifrato e Difesa Attiva (`Lato Panzer`) :** Mentre l'OS protegge l'hardware, *Panzer-Core* blinda i singoli atti con cifratura **AES-GCM 256-bit** con **AAD su percorso e Content-Type** (`bunkerAad` / `X-PWA-AAD`), controllo forense dei file, **watermark forense 64×64** ancorato al `DEV-ID` derivato dal PIN/hardware e autodistruzione locale (*Tabula Rasa*).<br><br>• **🆘 Continuità Operativa & Break-Glass (`Lato Ente`) :** Per evitare blocchi in caso di guasto al sensore biometrico o indisponibilità dell'account sul campo, il PIN casuale da **32 caratteri** (o il relativo QR code) viene custodito in una **busta sigillata nominativa** presso la Centrale Operativa / Comando (*da aprire solo in emergenza e con rotazione immediata del PIN*), consentendo anche la verifica forense offline (`PANZER_ANALISI_FORENSE_DEMO.html`) tramite calcolo e riscontro del `DEV-ID`.<br><br>👉 **Risultato per l'Ente :** *Copertura completa (* `Hardware + Dati + Rete + Emergenza + Tracciabilità Forense` *) a budget zero, come supporto tecnico alle misure di sicurezza e resilienza operativa previste dal D.Lgs. 138/2024 (* `recepimento NIS2` *) e dal GDPR Art. 32, documentabile in sede di valutazione d'impatto ( DPIA / GDPR ).* |

| 🎯 Ambito Operativo | ⚙️ Cosa Configurare ( 👨‍💻 `Istruttore Informatico / Reparto IT` ) | ✅ Controllo / Verifica Rapida |
| :--- | :--- | :--- |
| **📱 Blocco Dispositivo / App** | Attivare la modalità chiosco / blocco su singola app (*Fissa schermo* su Android o *Accesso assegnato* su Windows) sui terminali di servizio. | L'operatore non può uscire dalla PWA o modificare le impostazioni di sistema senza credenziali del dispositivo. |
| **📍 Recupero e Wipe Hardware** | Associare l'account istituzionale del dispositivo ai servizi nativi di localizzazione e blocco remoto del sistema operativo (*Trova il mio dispositivo*). | La funzione di individuazione o blocco/ripristino del terminale risulta attiva e verificata prima della consegna. |
| **🔐 Accesso al Caveau (`Panzer`)** | Impostare l'accesso tramite **PIN** e/o **Passkey / WebAuthn PRF** e verificare che la PWA giri in **HTTPS** (o `localhost` in test) fuori dalla navigazione in incognito. | All'avvio viene richiesto PIN o Passkey e il caveau non resta sbloccato in incognito o su origine non sicura. |
| **⏱️ Inattività, Limite Visore e Background** | Verificare il blocco automatico in background dopo **60 secondi** (anche su Chrome mobile), l'avviso di chiusura Caveau, l'avviso di inattività e il tetto massimo di consultazione del visore. | Dopo oltre 60s in background o inattività/limite sessione, vengono mostrati gli avvisi dedicati, chiusa la sessione/visore con bonifica RAM e richiesto il ri-sblocco. |
| **📄 Consultazione Atti, Watermark & Audit** | Far aprire i documenti sensibili tramite il **Visore Sandbox** (`PDF.js` eseguito dentro l'iframe isolato, watermark forense 64×64 con ECC `RS(28, 22)` + `CRC32` su immagini/PDF/testi e kill-switch DOM) e annotare/verificare il `DEV-ID` tramite `PANZER_ANALISI_FORENSE_DEMO.html`. | I file vengono renderizzati con watermark 64×64 (payload 32 byte con ECC `RS(28, 22)` + `CRC32`) senza esporre il contesto principale e il `DEV-ID` calcolato dal PIN Break-Glass coincide con quello estratto dall'immagine/foto. |
| **🛡️ Hardening e Audit** | Eseguire i test in ambiente di collaudo e applicare le misure di blindatura/telemetria previste per l'esercizio in produzione. | Nessun dato sensibile o log superfluo esposto e comportamento coerente offline e in rete degradata (*Lie-Fi*). |

</details>
<br>

<details>
<summary><strong>📐 Espandi Diagramma Architetturale (Flusso Zero-Trust)</strong></summary>
<br>

```mermaid
flowchart TD
    User([👮‍♂️ Operatore PA]) -->|PIN / Passkey PRF| UI[🖥️ Dashboard App & SDK<br/>app.js v2.4.7.0 / SDK.js v2.5.0.0]
    UI -->|PostMessage IPC<br/>Origin & Path Guard| SW{⚙️ Core Engine<br/>ServiceWorker.js v8.1.1+}
    
    SW -->|Fetch Interception| Net{🌐 Rete / Lie-Fi}
    Net -->|Online| Server[(🏛️ Server / Repository Ente)]
    Net -->|Offline / Degradata| Bunker
    
    subgraph Storage [Stiva Locale Protetta]
        Bunker[(🔐 PWA_Vault IndexedDB<br/>AES-GCM 256-bit)]
        Cache[(📦 Cache Storage<br/>DNA Forensics & Salt)]
    end
    
    SW <-->|Decrittazione & Validazione| Bunker
    SW <-->|Check Integrità| Cache
    
    UI -->|MessageChannel + Nonce + DEV-ID| Sandbox[🔒 Visore Sandbox v1.6.4.0<br/>iframe allow-scripts + PDF.js + Watermark 64x64 RS 28,22 + CRC32 + testo]
    Sandbox -->|Parsing, Watermark & Kill-Switch DOM| User
```

</details>

<details>
<summary><strong>🚀 Espandi Quick Start (Deploy, Generatore Manifesto & Configurazione Server)</strong></summary>
<br>

- 📋 Prerequisiti
   
   * 🌐 Un server web standard (Apache, Nginx, IIS o GitHub Pages) con **HTTPS attivo** (obbligatorio per Service Worker e WebAuthn/Passkey).

   * 🌍 Browser basato su motore Chromium (Chrome, Edge, Brave, Opera, Vivaldi) o Safari (in sperimentazione).

---

- 📥 1. Clona il repository
```bash
git clone https://github.com/zero419-web/Panzer-Core-Framework.git
cd Panzer-Core-Framework
```

---

- 📝 2. Configura e Genera il Manifesto (`Res-PA-manifest.json`)

   - Il sistema sincronizza le risorse elencate in `Res-PA-manifest.json` (fino a un massimo di **500 asset**). Puoi compilarlo manualmente oppure generarlo in automatico dalla cartella `RES_DATAS/`.

- 🗂️ Struttura attesa del file:
```json
{
  "version": "1.2.0.0",
  "ente": "Comune Generico - Area Amministrativa e Digitale",
  "description": "Manifesto Ufficiale Documenti, Modulistica e Asset Istanza PWA",
  "last_updated": "2026-07-30T00:00:00Z",
  "assets": [
    {
      "url": "./RES_DATAS/pdf/delibera_2026_001.pdf",
      "type": "application/pdf",
      "size": 1048576,
      "category": "delibere",
      "hash": "a1b2c3d4e5f67890123456789abcdef0"
    }
  ]
}
```

- 🤖 Generatore Automatico ( `Python 3` )

   - Esegui questo comando dalla root del progetto per scansionare automaticamente tutte le sottocartelle di `RES_DATAS/` e aggiornare `Res-PA-manifest.json`:

```bash
python3 - << 'EOF'
import os, json, hashlib, mimetypes
from datetime import datetime, timezone

assets = []
for root, _, files in os.walk("./RES_DATAS"):
    for f in sorted(files):
        if f.startswith("."):
            continue
        path = os.path.join(root, f).replace("\\", "/")
        cat = os.path.basename(root) if root != "./RES_DATAS" else "generale"
        mime, _ = mimetypes.guess_type(path)
        with open(path, "rb") as fp:
            h = hashlib.sha256(fp.read()).hexdigest()
        assets.append({
            "url": path,
            "type": mime or "application/octet-stream",
            "size": os.path.getsize(path),
            "category": cat,
            "hash": h
        })

manifest = {
    "version": "1.2.0.0",
    "ente": "Ente Pubblico - Istanza PWA",
    "description": "Manifesto Ufficiale Documenti, Modulistica e Asset Istanza PWA",
    "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "assets": assets[:500]
}

with open("Res-PA-manifest.json", "w", encoding="utf-8") as out:
    json.dump(manifest, out, indent=2, ensure_ascii=False)

print(f"Generato Res-PA-manifest.json con {len(manifest['assets'])} risorse.")
EOF
```

---

- 🧪 3. Avvio e Test in Locale.

   - Avvia un server locale su `localhost` ( **contesto sicuro per i browser** ):

```bash
python3 -m http.server 8080
# Oppure con Node.js (npx)
npx serve .
```
  - Apri `http://localhost:8080`, imposta il **PIN** o una **Passkey/Biometria** e avvia la sincronizzazione.

---

- 🛠️ 4. Configurazione Server in Produzione ( **Apache & Nginx** )
<br> ⚙️ Configurazioni consigliate per Apache e Nginx:

   - 🪶 Apache 2.4+ ( `.htaccess` )
```apache
<IfModule mod_headers.c>
    <FilesMatch "ServiceWorker\.js$">
        Header set Service-Worker-Allowed "/"
        Header set Cache-Control "no-cache, no-store, must-revalidate"
    </FilesMatch>
    <FilesMatch "\.(webmanifest|js)$">
        Require all granted
        Header set Access-Control-Allow-Origin "*"
    </FilesMatch>
</IfModule>
```
   - ⚡ Nginx ( Blocco `server` ) 
```nginx
location = /ServiceWorker.js {
    add_header Service-Worker-Allowed "/";
    add_header Cache-Control "no-cache, no-store, must-revalidate";
    try_files $uri =404;
}

location ~* \.(webmanifest|js)$ {
    add_header Access-Control-Allow-Origin "*";
    try_files $uri =404;
}
```

</details>

<details>
<summary><strong>🔌 Espandi Quick Start SDK & Visore Sandbox ( Guida Concettuale all'Integrazione )</strong></summary>
<br>

   - 🧩 Sintesi sull'integrazione di **PanzerSDK (`js/SDK.js` `v2.5.0.0`, con `VaultManager v1.2.3`)**, **App Controller (`js/app.js` `v2.4.7.0`)**, **Visore Sandbox (`js/sandbox_viewer.js` `v1.6.4.0`)** e modulo di analisi forense offline (`PANZER_ANALISI_FORENSE_DEMO.html` `v4.5`). Per i dettagli su chiamate e payload, consulta `js/app.js` (`v2.4.7.0`) nella demo.

---

- 📦 1. Componenti da Includere nello Scope

   * **`ServiceWorker.js`** (`v8.1.1+`): intercetta il traffico, gestisce il caveau cifrato, lo **Smart Upload / `RET_DB_UPLOAD`** (`CONFIG.outbox.handshake: true`, `sendSecure`, coda cifrata `PANZER_Outbox`, handshake con chiave di sessione effimera verso `api/crypto-handshake` / `api/secure-upload` con `X-PWA-Transfer-Token`, ID autenticato nel tag GCM/AAD, rifiuto redirect, cancellazione solo con ricevuta `X-PWA-Ack`, gateway `api/gateway.php` verso `api/index.php` con token monouso 300–420 s, lasciapassare in RAM `grant`/`arm`/`forget` per invio a caveau chiuso e telemetria `UPLOAD_PROGRESS`), la verifica forense `SW Forensics v5.7` con decodifica streaming multi-chunk PDF, catene di filtri ordinate (`ASCIIHexDecode`, `ASCII85Decode`, `RunLengthDecode`, `LZWDecode`, `FlateDecode` con gestione alias/offuscamenti e limite `MAX_OUTPUT_BYTES`), controllo token-safe (`/js` tramite `isPdfNameToken` / `pdfShortPatterns`), normalizzazione MIME `svg+xml` → `svg` e override su firma `%PDF-`, la politica DNA PDF configurabile (`CONFIG.minSizeMap.pdf` con `rejectUndecodableFilters`, `rejectOnDecompressFailure`, `rejectSignedIfUndecodable` e `rejectOnInspectionLimit`), il ramo firma digitale `PAdES / CAdES / P7M`, gli helper PRF centralizzati con anti-hammering (`CONFIG.PRF_MIN_INTERVAL_MS`, `getMaxPrfAttempts`, `getPrfMinIntervalMs`, `touchPrfAttemptGate`, `GET_PRF_CONFIG` con `prfLocked`, `REPORT_PRF_FAILURE`), l'unificazione del lockout PIN via `registerPinFailure` in `getStoredKey`, l'epoca atomica di sync (`activeSyncId`), la serializzazione critica (`enqueuePinOperation`, `globalPlaceholderPromise`), la separazione errori PIN/PRF con contatore biometrico dedicato (`MAX_PRF_ATTEMPTS = 9`), il timer attivo `sessionExpiryTimer` + `vaultLockEpoch` e verifiche anti-CSRF su `fetch`, il filtro online selettivo a caveau chiuso (`CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`), la pagina di sblocco con nonce CSP, il ripristino chiave via `sessionKeyStore` e la continuità della chiave dedicata durante i download massivi di sync (`performSync` / `smartDownload` / `encryptBlob`).

   * **`js/SDK.js`** (`v2.5.0.0` / `VaultManager v1.2.3`): bridge client (ES6) per la registrazione del Service Worker, i timer/lock lato client (`INACTIVITY_LIMIT_MS`, `BACKGROUND_LOCK_MS`, `VIEWER_IDLE_MS`), l'allineamento PRF end-to-end (`_getPrfConfigFromSW`, `getPrfConfig`, `_sendPrfUnlockToSW`, `_reportPrfFailureToSW` e esito strutturato `unlockVaultWithFallback`), la gestione delle sessioni e il **layer di osservabilità** (`getPendingDownloads` / `getPendingUploads` / `getQueueSummary` / `getOperationalState` / `onObs`, code download e outbox upload verso qualsiasi UI).

   * **`js/sandbox_viewer.js`** (`v1.6.4.0`), **`js/pdf_min.js`**, **`js/pdf_worker_min.js`** e **`js/pdfjs/`**: per il parsing e la rasterizzazione dei PDF **direttamente dentro l'`iframe` isolato del visore sandbox** via **PDF.js 6.2.108** senza esporre il contesto principale di `app.js`, con canale `MessageChannel` autenticato, **watermark forense 64×64** (payload 32 byte con ECC `RS(28, 22)` + `CRC32`, anche su contenuti testuali) e kill-switch anti-tampering DOM.

---

- 🔄 2. Ciclo di Vita e Inizializzazione ( `PanzerSDK` )
   - Gestisce i percorsi, i `coreAssets` e le callback di interfaccia:

      * **Hook UI PIN (`onPromptPin`)**: per avvio, sblocco o timeout inattività, coordinato con `_promptUnlockIfLocked`, `initVaultCheck` e `handleForegroundVaultResume`.

      * **Avvisi Caveau & Visore**: notifiche dedicate alla chiusura del Caveau, all'inattività del visore (`VIEWER_IDLE_MS`) e al limite massimo di consultazione del visore (`VIEWER_MAX_SESSION_MS`).

      * **Telemetria e Rete**: callback come `onSyncStart`, `onProgress`, `onComplete`, `onError`, `onOnline`, `onOffline`.

      * **Blocker Automatici**: modali integrati per incognito, manomissione cache e purga.

      * **Pulizia (`destroy`)**: rilascio risorse per Single Page Application e pulizia dei listener temporanei.

---

- 🔐 3. Gestione del Caveau: PIN e Passkey ( `panzer.vaultManager` `v1.2.3` )

   * **Verifica Stato (`checkStatus`)**: verifica la presenza della Master Key in RAM o il ripristino tramite `sessionKeyStore` entro `SESSION_TTL_MS` (`10` minuti) sul Service Worker (`CHECK_VAULT_STATUS` / `VAULT_LOCKED`).
   
   * **Setup, Sblocco e Cambio PIN (`submitPin`, `changePin`)**: derivazione chiave via PBKDF2 (`900.000` iterazioni di default, 6 tentativi errati di PIN, con attese crescenti tramite `registerPinFailure`, attivano la *Tabula Rasa* di IndexedDB e Cache Storage; separazione esplicita degli errori PIN/PRF, protezione anti-sovrascrittura su setup già configurato e validazione robustezza PIN `validateNonTrivialPin` tra 16 e 32 caratteri), supporto al generatore PIN a 32 caratteri in setup, derivazione del `DEV-ID` forense (`getOrCreateBrowserProfileSalt` tramite HMAC-SHA256 del PIN e parametri hardware invarianti, persistito su `localStorage` e `OPFS`) e bonifica RAM in `finally` con slicing esatto (`byteOffset` / `byteLength`).

   * **Passkey / Biometria (`canUsePrf`, `getPrfConfig`, `registerPrfCredential`, `unlockVaultWithFallback`)**: autenticazione WebAuthn con estensione PRF (`PRF_UNLOCK_RESULT` con `prfLocked`, `rateLimited`, `waitMs`, `prfAttemptsLeft`, `fallbackToPin`, `error`), helper centralizzati e anti-hammering (`PRF_MIN_INTERVAL_MS = 500 ms`, `getMaxPrfAttempts()`, `getPrfMinIntervalMs()`, `touchPrfAttemptGate`, `REPORT_PRF_FAILURE`), contatore tentativi PRF dedicato (`MAX_PRF_ATTEMPTS = 9`) con sospensione temporanea della sola via Passkey (`prfLocked`) senza distruzione del caveau, feedback dedicato nell'UI (`PIN_MODAL_THEME.messages.prfLocked` / `prfRateLimited` e gate anti doppio-click in `app.js` `v2.4.7.0`), sincronizzazione con `sessionKeyStore` e fallback su PIN.

   * **Blocco Manuale (`lockSession`)**: rimozione immediata della Master Key dalla RAM, azzeramento di `sessionKeyStore` e `vaultLockEpoch`, allineamento di `vaultLocked` e avviso dedicato di chiusura Caveau (`LOCK_VAULT`). Prima di `LOCK_VAULT` il lasciapassare in RAM per la coda `PANZER_Outbox` viene preparato (`arm`) per consentire l'invio residuo a caveau chiuso.

---

- 🗄️ 4. Sincronizzazione e Purga della Stiva

   * **Download Cifrato (`initDB`)**: lettura del manifesto `Res-PA-manifest.json` (con epoca atomica `activeSyncId`, controllo anticipato `MAX_ALLOWED_ASSETS = 500` e gestione `SYNC_RETRY`), continuità chiave dedicata al sync per completare i download massivi anche oltre la scadenza del TTL standard di sessione, controllo forense *DNA Check* (`SW Forensics v5.7` con politica PDF configurabile e supporto `PAdES / CAdES / P7M`) e salvataggio in AES-GCM 256-bit.

   * **Azzeramento Volontario (`purgeVault`)**: pulizia di cache, database `PWA_Vault` (`await CoreAssets_Destroy_Caches()`) e chiavi in memoria.

---

- 🖼️ 5. Flusso del Visore Sandbox (`js/sandbox_viewer.js` `v1.6.4.0`) & Verifica Forense Offline

   - 1. **Generazione Nonce & `MessageChannel`**: creazione del token, montaggio dell'iframe con `sandbox="allow-scripts"` e aggancio della porta dedicata `MessageChannel` (`PANZER_ATTACH_CHANNEL` / `PANZER_CHANNEL_READY`) con controllo rigoroso su `event.source === window.parent` e `nonce`.

   - 2. **Derivazione `DEV-ID` & Watermark Forense 64×64**: al setup del caveau, `app.js` calcola il `DEV-ID` a 4 byte (`8` caratteri hex) tramite **HMAC-SHA256** del PIN (con separazione di dominio) combinato con i parametri fisici invarianti della postazione (senza esporre né rendere reversibile il PIN) e lo invia al visore (`deviceSalt`), che imprime il watermark forense strategico a blocchi 64×64 (payload compatto da 32 byte con `OS`, `Touch`, `core`, `DEV-ID`, `SID`, timestamp secondi dal `2020-01-01`, codice ente UTF-8 fino a 14 byte, parità ECC `RS(28, 22)` su `GF(256)` e `CRC32` finale).
   
   - 3. **Decrittazione SW, Trasferimento Binario & PDF Ibrido**: il `ServiceWorker.js` decifra la risorsa cifrata dal Bunker e la consegna ad `app.js`, che invia i buffer binari al visore; per i PDF, **PDF.js 6.2.108** rasterizza le pagine nell'iframe isolato, applica il watermark forense 64×64 e le gestisce in modalità ibrida con buffer completi in RAM e finestra attiva anti-salto durante lo scroll.

   - 4. **Anti-Tampering DOM, Inattività, Limite Sessione & Bonifica RAM**: kill-switch `MutationObserver` sul DOM del visore (`DOM_TAMPER_DETECTED`), avviso di inattività (`VIEWER_IDLE_MS`), preavviso e chiusura al tetto massimo di consultazione (`VIEWER_MAX_SESSION_MS`), controllo zoom via `postMessage` e pulizia DOM (`replaceChildren()`) con zeroization dei buffer (`.fill(0)`) alla chiusura (`PANZER_CLEAR_VIEWER`).

   - 5. **Analisi Forense Offline & Audit Break-Glass (`PANZER_ANALISI_FORENSE_DEMO.html` v4.5)**: pagina HTML autonoma funzionante anche offline per estrarre il payload protetto con ECC `RS(28, 22)` + `CRC32` da foto, screenshot o immagini (con aggancio **Zone piatte** per loghi complessi, **auto-calibrazione prospettica**, profili multipli, contrasto locale e inclinazioni), ispezionare il residuo *High-Pass* con riquadro verde e modale `openTagModal` e verificare matematicamente il `DEV-ID` dal PIN Break-Glass e dai parametri della postazione (`💻 Rileva PC` o selettori manuali).

</details>

<br>

---

## 🚀 Obiettivi del Progetto

<details>
<summary><strong>🛡️ Matrice di Copertura Difensiva e Mitigazione del Rischio</strong></summary>
<br>

* ℹ️ L'adozione del **⚙️🪖 Core Panzer v8.1.1+** e dei relativi moduli estendibili **Zero-Trust** (vedi 🧞 [Capitolo 7](https://github.com/zero419-web/Panzer-Core-Framework/wiki/8-architettura-di-transito) & [Sezione B](https://github.com/zero419-web/Panzer-Core-Framework/wiki/8-architettura-di-Transito-Sezione-B)) trasforma il profilo di sicurezza di una Progressive Web App istituzionale. Il sistema passa da un modello passivo ( *dati salvati in chiaro nella cache standard del browser* ) a un'architettura di **difesa attiva lato client** su 5 vettori critici, realizzata interamente con API native W3C (**Core Engine e SDK 100% Zero-Dependency su Vanilla JS nativo**, mentre **PDF.js 6.2.108** è integrato ed eseguito esclusivamente in isolamento dentro l'iframe del Visore Sandbox).

* 📊 **Copertura del Perimetro Applicativo ( Ambiente Browser ) e Modello Ibrido :**
   * ⚠️ **Nota, Scala comparativa :** la scala e il confronto sono indicatori qualitativi di **posizionamento rispetto a una PWA standard, non una percentuale certificata o una misura assoluta.** L'impatto concreto varia in base al punto di partenza, alla **configurazione adottata e al contesto d'uso reale,** restando sempre entro i perimetri del browser e dei **limiti propri del motore/OS.**

* 🌐 **Web App / PWA Standard:** `██░░░░░░░░` **2/10 (`20%`) — Base :**
  *( Dati in chiaro su `Cache/IndexedDB`, assenza di controllo d'integrità locale e persistenza in memoria ).*

* ⚙️ **Panzer-Core (Operativo):** `███████░░░` **7/10 (`70%`) — Avanzato :**
  *( Cifratura AES-GCM 256-bit a riposo, Key Wrapping PIN/Passkey PRF, Smart Upload / `RET_DB_UPLOAD` con handshake a chiave effimera, ricevuta `X-PWA-Ack` e trans-cifratura Zero-Trust, firma `X-PWA-Hash`, SW Forensics v5.7 con decodifica streaming multi-chunk PDF, catene di filtri ordinate, controllo token-safe `/js`, normalizzazione MIME `svg+xml`, override su firma `%PDF-`, policy DNA PDF configurabile & ramo PAdES/CAdES/P7M, bonifica RAM in `finally` / slicing viste e Visore Sandbox isolato con PDF.js confinato nell'iframe, watermark forense 64×64 con ECC `RS(28, 22)` + `CRC32` e kill-switch DOM ).*

* 🧩 **Panzer-Core + Moduli Estendibili (🧞 Cap. 7):** `████████▌░` **8.5/10 (`85%`) — Massimo Teorico Browser :**
  *( Aggiunge trans-cifratura effimera, geofencing AAD, watermarking forense avanzato e P2P locale ).*

* 🔀🛡️ **Modello Ibrido (`Panzer-Core + OS Nativo Android / Windows`) :** `█████████▌` **9.5/10 (`95%`) — Prossimo a MAM/MDM**
  *( `Presidio Operativo & Documentale a Costo Zero` ) :*   
     * ( *Abbina caveau cifrato, auto-lock 60s, bonifica RAM e wipe locale di Panzer a funzioni native gratuite del sistema operativo come Trova il mio dispositivo e blocco singola app/chiosco, avvicinandosi molto a un MDM/MAM sul piano operativo e documentale senza canoni di licenza* ).

| Vettore di Minaccia | Web App / PWA Standard | Panzer-Core + Moduli Estendibili | Livello di Mitigazione |
| :--- | :--- | :--- | :--- |
| **💾 Dati a Riposo (Offline)** | ❌ Dati in chiaro su Cache / IndexedDB | ✅ **AES-GCM 256-bit** (`PWA_Vault`) con Key Wrapping PIN/PRF, firma `X-PWA-Hash` su `userCache` + **Geofencing AAD** *(estensione Cap. 7)* | **Elevato** *(Inaccessibile a caveau chiuso o fuori perimetro)* |
| **🧠 Memoria Volatile (RAM)** | ❌ Buffer esposti fino al Garbage Collector | ✅ **Auto-lock (60s)**, rate-limit PRF + lock non distruttivo, **`sessionKeyStore` (TTL 10m + timer attivo)** + **Zeroization esplicita** (`.fill(0)`) nel blocco `finally` / slicing viste + *Anti-Profiling* | **Medio-Alto** *(Riduzione finestra di esposizione in RAM)* |
| **📡 Transito & Sync di Rete** | ⚠️ Token statici / vulnerabilità a reti *Lie-Fi* | ✅ **Profilazione dinamica RTT** + **Trans-cifratura effimera** (`api/gateway.php` + `X-PWA-Ack`) e **P2P WebRTC** *(Cap. 7)* | **Elevato** *(Resilienza offline e protezione end-to-end)* |
| **📸 Esfiltrazione Visiva** | ❌ Nessuna tracciabilità su foto o screenshot | ✅ **Visore Sandbox isolato** (`iframe` opaco con **PDF.js 6.2.108** confinato nel visore, canale `MessageChannel`, **watermark 64×64 con `DEV-ID` HMAC, ECC `RS(28, 22)` & CRC32**, kill-switch DOM, zero `innerHTML`, zeroization buffer) + **Audit Forense offline** | **Elevato** *(Isolamento totale del parser PDF, kill-switch DOM e tracciabilità forense verificabile dal PIN)* |
| **🏛 Applicativi Legacy PA** | ❌ Esposti a XSS e *Vendor Lock-In* | ✅ **Iniezione passiva SW** + CSP Nonce dinamico + *Honeypot Canary* *(Cap. 7)* | **Medio-Alto** *(Mitigazione perimetrale senza toccare il server)* |

> **ℹ️ Nota Architetturale sui Limiti del Contesto Browser e sul Modello Ibrido:**  
> L'architettura raggiunge il massimo livello di protezione ottenibile operando tramite standard web nativi (**Core Engine e SDK 100% Zero-Dependency su Vanilla JS nativo**, mentre **PDF.js 6.2.108** è integrato ed eseguito esclusivamente in isolamento dentro l'iframe del Visore Sandbox) senza l'installazione di agenti proprietari sul sistema operativo. In abbinamento alle funzioni native gratuite del sistema operativo (*Modello Ibrido*), il presidio sul campo si avvicina molto a un sistema MDM/MAM per tutela operativa e documentale, fermo restando che resta esclusa dal perimetro di difesa qualsiasi compromissione a monte dell'OS o dell'hardware (es. *keylogger* a livello kernel, malware con privilegi amministrativi o firmware compromessi).

</details>
<br>

<details>
<summary><strong>🎯 Obiettivi del Progetto e Conformità Normativa</strong></summary>
<br>

- 🌀 **Blueprint & Reference Architecture Operativa:** <br> Architettura software per **Progressive Web App (PWA)** basata sul motore **Core Panzer v8.1.1+**, il client **PanzerSDK v2.5.0.0** (`VaultManager v1.2.3`), il visore isolato **Sandbox Viewer v1.6.4.0** (con **PDF.js 6.2.108** eseguito interamente all'interno dell'`iframe` isolato, canale `MessageChannel`, **watermark forense 64×64** con ECC `RS(28, 22)` + `CRC32` e kill-switch DOM) e la Dashboard **App Controller v2.4.7.0** (con derivazione `DEV-ID` forense via HMAC-SHA256, `deepFreeze` ricorsivo su `PIN_MODAL_THEME` e intestazioni JSDoc con emoji), progettata secondo i principi *Zero-Trust* e *Privacy by Design*.

- 🏛️ **Allineamento Normativo e Riuso PA:** <br> Garantisce continuità operativa *offline-first* e consultazione protetta di atti e documenti per gli operatori della **Pubblica Amministrazione** sul campo (Polizia Locale, Protezione Civile, Sanità, Controlli). Il software è rilasciato con licenza aperta **EUPL v1.2** e metadati `publiccode.yml` secondo le **Linee Guida AgID sull'acquisizione e il riuso di software per le PA (Art. 68 e 69 del CAD)**, rendendolo idoneo alla valutazione comparativa e all'adozione da parte delle amministrazioni.

- ⚙️ **Crittografia Nativa, Tracciabilità Forense e Tolleranza ai Guasti:** <br> Implementa crittografia simmetrica client-side (`AES-GCM 256-bit`) con Key Wrapping basato su PIN (`PBKDF2` + `SHA-256`, iterazioni modificabili dal CONFIG `PBKDF2_PIN_Iterations` con fallback di 100.000, lockout unificato via `registerPinFailure`) o Passkey/Biometria (`WebAuthn PRF` + `HKDF-SHA256` con helper centralizzati, rate-limit `PRF_MIN_INTERVAL_MS = 500 ms` e contatore non distruttivo `MAX_PRF_ATTEMPTS = 9`), derivazione unidirezionale del `DEV-ID` forense (`HMAC-SHA256` del PIN + parametri hardware invarianti), watermark forense 64×64 (carico 32 byte con ECC `RS(28, 22)` + `CRC32`) con verifica offline dedicata (`PANZER_ANALISI_FORENSE_DEMO.html` v4.5), bonifica RAM garantita in `finally` con slicing esatto delle viste (`byteOffset` / `byteLength`), ripristino chiave via `sessionKeyStore` entro il TTL (con timer attivo, epoca di blocco `vaultLockEpoch` e continuità dedicata per i download massivi di sync già avviati `performSync` / `smartDownload` / `encryptBlob`) e ispezione binaria preventiva dei file (*SW Forensics v5.7* con decodifica streaming multi-chunk PDF e catene di filtri ordinate fino a `MAX_OUTPUT_BYTES`, controllo token-safe `/js`, normalizzazione `svg+xml` → `svg`, override dimensionale su header `%PDF-`, politica DNA PDF configurabile e supporto firma `PAdES / CAdES / P7M` + firma contestuale `X-PWA-Hash` con `PANZER_USERCACHE_SALT_V1`). Assicura l'operatività anche in assenza totale di rete (*Bunker Mode*) o su connettività degradata (*Lie-Fi*), includendo filtro online selettivo a caveau chiuso (`CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`), pagina di sblocco HTML con nonce CSP, avvisi dedicati alla chiusura del Caveau, all'inattività del visore (`VIEWER_IDLE_MS`) e al limite massimo di consultazione del visore (`VIEWER_MAX_SESSION_MS`), oltre a procedure automatiche di blocco e bonifica dei dati locali (*Tabula Rasa*) in caso di manomissione rilevata o tentativi ripetuti di accesso non autorizzato.

</details>
<br>

<details>
<summary><strong>📐🏛️ Mappatura di Conformità agli Standard Internazionali (<code>OWASP MASVS v2, NIST SP 800-111/175B, GDPR Art. 32 & AgID</code>)</strong></summary>
<br>

* ℹ️ Sebbene il **Core Engine e l'SDK siano 100% Zero-Dependency (Vanilla JS nativo)**, mentre **PDF.js 6.2.108** è integrato ed eseguito esclusivamente in isolamento dentro l'iframe del Visore Sandbox, **⚙️🪖 Panzer-Core-Framework** implementa controlli crittografici, di sessione e di resilienza allineati a **🛡️ OWASP MASVS v2 (MASVS-STORAGE, MASVS-CRYPTO, MASVS-RESILIENCE)**, **🇺🇸 NIST SP 800-111 (Storage Encryption)**, **🇺🇸 NIST SP 800-175B**, **🇪🇺 GDPR Art. 32**, come supporto tecnico alle misure di sicurezza e resilienza operativa previste dal **D.Lgs. 138/2024 (recepimento NIS2)** e alle **🇮🇹 Linee Guida AgID** per lo sviluppo sicuro:

| 🎯 Requisito / Controllo di Sicurezza | 📜 Standard di Rimento | ⚙️ Implementazione in Panzer-Core-Framework | 📊 Copertura |
| :--- | :--- | :--- | :--- |
| **🔐🧬 Autenticazione Hardware & Phishing-Resistant** | **OWASP MASVS v2 (MASVS-AUTH / MASVS-CRYPTO)** <br> **NIST SP 800-175B** <br> **GDPR Art. 32** | Supporto nativo **WebAuthn PRF** (Passkey su *TPM / Secure Enclave* o token hardware USB/NFC FIDO2) con verifica utente obbligatoria (`userVerification: 'required'`), binding crittografico all'origine (`rpId`), helper centralizzati (`getMaxPrfAttempts`, `getPrfMinIntervalMs`, `touchPrfAttemptGate`, `REPORT_PRF_FAILURE`) e contatore separato non distruttivo (`MAX_PRF_ATTEMPTS = 9`): fornisce un binding crittografico hardware-backed resistente al phishing per il caveau locale, predisposto per architetture di autenticazione forte, senza dichiarare una conformità AAL3 che richiede verifica server-side. | ✅ **Allineato** <br> *(con Passkey/PRF)* |
| **🔑🧮 Derivazione Chiavi Anti-Brute-Force** | **OWASP Password Storage** <br> **NIST SP 800-132** <br> **NIST SP 800-175B** <br> **Linee Guida ACN / AgID sulle funzioni crittografiche** | Key Wrapping della Master Key (`AES-GCM 256-bit`) tramite **PBKDF2-SHA256 a 900.000 iterazioni** (superiore alla soglia OWASP di 600.000) su PIN ad alta entropia (16–32 caratteri validati lato SW, lockout unificato via `registerPinFailure`) o **HKDF-SHA256** su output PRF. | ✅ **Allineato** |
| **⏱️🔒 Timeout Assoluto, Inattività e Cambio Contesto** | **OWASP MASVS v2 (MASVS-AUTH / MASWE-0024)** <br> **NIST SP 800-175B** <br> **GDPR Art. 32** | Lato client (`SDK.js` / `app.js`): blocco in background fisso a **60s** (`visibilitychange` / `pageshow` resistente al *freeze mobile*) abbinato a timer impostabili/dinamici (inattività sessione e visore `VIEWER_IDLE_MS`, oltre al tetto massimo non rinnovabile `VIEWER_MAX_SESSION_MS`), con avvisi dedicati e pulizia RAM/DOM. Sul `ServiceWorker.js`: **Hard-Cap di 10 min (`SESSION_TTL_MS`)** su `sessionKeyStore` con timer attivo, epoca di blocco `vaultLockEpoch` e riferimento locale vincolato all'abort durante i download massivi di sync già avviati. | ✅ **Allineato** <br> *(blocco 60s e TTL 10m)* |
| **🧱🧹 Isolamento dei Privilegi & Memoria Volatile** | **OWASP MASVS v2 (MASVS-STORAGE / MASVS-CRYPTO)** <br> **NIST SP 800-111** <br> **Linee Guida AgID Sicurezza** | Master Key non esportabile (`extractable: false`) confinata nel thread isolato del Service Worker, zeroization esplicita dei buffer (`Uint8Array.fill(0)`) nei blocchi `finally` con slicing esatto (`byteOffset` / `byteLength`), kill-switch DOM (`MutationObserver`) e parsing/rendering documenti con **PDF.js** isolato dentro `iframe` sandboxed (`allow-scripts`). | ✅ **Allineato** <br> *(nei limiti V8/Browser)* |
| **🔬💣 Integrità Dati, Anti-Tampering & Wipe** | **OWASP MASVS v2 (MASVS-RESILIENCE / MASVS-STORAGE)** <br> **NIST SP 800-111** <br> **Supporto tecnico alle misure di sicurezza e resilienza operativa previste dal D.Lgs. 138/2024 (recepimento NIS2) e dal GDPR Art. 32** | Validazione binaria preventiva (*SW Forensics v5.7* su Magic Bytes, anti-poliglotti, SVG con normalizzazione `svg+xml`, decodifica streaming multi-chunk PDF con catene di filtri ordinate fino a `MAX_OUTPUT_BYTES`, controllo token-safe `/js`, override su firma `%PDF-`, politica DNA PDF configurabile e ramo `PAdES / CAdES / P7M`), verifica firma contestuale `X-PWA-Hash` (`PANZER_USERCACHE_SALT_V1`) a tempo costante, kill-switch anti-tampering DOM nel visore e autodistruzione atomica (*Tabula Rasa*) al 6° errore di PIN (con attese crescenti) o per manomissione. | ✅ **Allineato** |
| **📡📴 Continuità Operativa, Bunker Mode & Anti-Lie-Fi** | **Supporto tecnico alle misure di sicurezza e resilienza operativa previste dal D.Lgs. 138/2024 (recepimento NIS2) e dal GDPR Art. 32** <br> **NIST SP 800-53 (CP-10 / SC-7)** | Operatività *Offline-First* totale (*Bunker Mode*), filtro online selettivo a caveau chiuso (`CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY`), pagina di sblocco HTML con nonce CSP, disattivazione `navigationPreload`, profilazione dinamica della banda (`getNetworkProfile` su 5 profili), verifica connettività reale (`checkRealOnline`), abort atomico su reti *Lie-Fi* e instradamento polimorfo (`NetworkFirst` / `SWR`). | ✅ **Allineato** |
| **🕳️⏱️ Anti-Profiling, Black Hole & Side-Channel Shield** | **OWASP ASVS V7 / V13** <br> *Error Handling & Timing Attack* | Sterilizzazione degli errori (`createCleanError` privo di stack trace), silenziamento diagnostico (*Black Hole* in produzione) e **Timing Shield** (`injectTimingNoise` con jitter stocastico) per neutralizzare analisi statistiche sui tempi di risposta. | ✅ **Allineato** |
| **🌡️⚙️ Resilienza CPU / I/O & Protezione DoS** | **NIST SP 800-53 (SC-5)** <br> **Supporto tecnico alle misure di sicurezza e resilienza operativa previste dal D.Lgs. 138/2024 (recepimento NIS2) e dal GDPR Art. 32** | **Thermal / CPU Shield** (`waitTillIdle` adattivo sullo *Event Loop drift* e gara asincrona su IndexedDB) per distinguere saturazione hardware da manomissioni reali ed evitare falsi positivi di wipe su dispositivi lenti. | ✅ **Allineato** |
| **❄️🛡️ Immutabilità Runtime & Hardening HTTP** | **OWASP ASVS V5 / V14** <br> **Linee Guida AgID Web Security** | Sigillatura ricorsiva degli oggetti critici (`deepFreeze` anti-*Prototype Pollution*), sanificazione IPC (`Origin Guard`, anti-*Path Traversal*, serializzazione mutex `enqueuePinOperation`), controlli anti-CSRF su `fetch` e iniezione automatica di header difensivi (`CSP Nonce`, `X-Frame-Options: DENY`, `nosniff`, `CORP`, `COOP`, `Permissions-Policy`, `HSTS`) con gestione di `204`/`304` e guardia su `response.bodyUsed`. | ✅ **Allineato** |
| **📱🛡️ Attestazione Dispositivo & Controllo OS** | **OWASP MASVS v2 (MASVS-STORAGE / MASVS-CRYPTO / MASVS-RESILIENCE)** <br> **NIST SP 800-111** <br> **NIST SP 800-175B** <br> **GDPR Art. 32** | Coperto tramite **Modello Ibrido** (abbinamento con funzioni native OS: blocco chiosco/singola app e *Trova il mio dispositivo* per tracciamento e remote wipe hardware), integrato da **watermark forense 64×64 (`DEV-ID` HMAC, ECC `RS(28, 22)` + `CRC32`)** e **verifica forense offline**. | 🟡 **Ibrido (OS + PWA)** |

* **ℹ️⚖️ Nota per Auditor, DPO e CISO:** L'inquadramento normativo fa riferimento a **OWASP MASVS v2 (MASVS-STORAGE, MASVS-CRYPTO, MASVS-RESILIENCE)**, **NIST SP 800-111** (Storage Encryption), **NIST SP 800-175B** e **GDPR Art. 32**, offrendo supporto tecnico alle misure di sicurezza e resilienza operativa previste dal **D.Lgs. 138/2024 (recepimento NIS2)**. **WebAuthn PRF** fornisce un binding crittografico hardware-backed resistente al phishing per il caveau locale, predisposto per architetture di autenticazione forte, senza dichiarare una conformità AAL3 che richiede verifica server-side. Per la piena conformità di sistema in scenari critici, l'ente deve abbinare il framework alle policy native del dispositivo (*Modello Ibrido* descritto nella sezione precedente) e a una regolare procedura di gestione delle credenziali (*Break-Glass*).

</details>
<br>

---

## 🛠️ Architettura e Caratteristiche Principali

<details>
<summary><strong>🏗️ Espandi Architettura e Caratteristiche Principali (Core Engine + Client SDK, App & Viewer)</strong></summary>
<br>

Il sistema si compone di tre livelli integrati: il **Service Worker (`ServiceWorker.js` - `v8.1.1+`)** che agisce come entità autonoma di difesa, l'**SDK & Dashboard Client (`SDK.js` `v2.5.0.0` / `VaultManager v1.2.3` / `app.js` `v2.4.7.0`)** che gestisce l'interfaccia, la memoria, la derivazione del `DEV-ID` forense, i flussi PIN/Passkey PRF e i meccanismi di blocco/avviso, e il **Visore Isolato (`js/sandbox_viewer.js` - `v1.6.4.0`)** per il parsing (via **PDF.js 6.2.108** confinato nel visore), il **watermark forense 64×64 (immagini, SVG, PDF e testi), il kill-switch DOM e la visualizzazione protetta in `iframe`.

<br>

<details>
<summary><b>🧠 Paradigma Architetturale: Dal Proxy Web al Micro-Kernel Zero-Trust</b></summary>

<br>

🔹 Nello sviluppo web tradizionale, il **Service Worker** viene impiegato come un semplice proxy passivo per velocizzare il caricamento delle pagine ( *caching* ) e garantire la lettura offline di risorse pubbliche. 

**⚙️🪖 Panzer-Core-Framework** ribalta questo paradigma sfruttando l'isolamento nativo del thread Worker ( `privo di accesso diretto al DOM` ) per trasformarlo in una vera e propria **🔐 Enclave Crittografica ( `Micro-Kernel di Sicurezza` )** separata dall'interfaccia utente.

| Dimensione Operativa | 🌐 Uso Standard (Web / PWA Classica) | ⚙️🪖 Uso in Panzer-Core ( *Enclave Zero-Trust* ) |
| :--- | :--- | :--- |
| **🏗️ Ruolo Architetturale** | ⚠️ **Proxy di performance:** Ottimizza la banda e serve asset statici offline. | ✅ **Servizio Privilegiato di Sistema:** Agisce come un *daemon* isolato che media ogni accesso a rete, disco e crittografia. |
| **✉️ Modello di Fiducia ( IPC )** | ❌ **Fiducia condivisa:** UI e Worker operano sullo stesso perimetro di sicurezza. | ✅ **Separazione dei privilegi:** La UI (`app.js`) non tocca mai le chiavi né il parser PDF; dialoga col SW e col visore sandbox via `postMessage` / `MessageChannel` blindato (*Origin Guard*, *Path Sanitizer*, *Mutex Queue* e *Nonce*). |
| **🗄️ Gestione dello Storage** | ❌ **Cache in chiaro:** Salva file HTML/JS/JSON/PDF non cifrati su disco 💾. | ✅ **Caveau Cifrato (`PWA_Vault`):** Cifra i dati a riposo in **AES-GCM 256-bit** e li decifra al volo solo in RAM a sessione sbloccata. |
| **🔬🧬 Integrità dei File** | ❌ **Pass-through cieco:** Si fida dei file scaricati o presenti nella cache locale. | ✅ **SW Forensics v5.7 ( `isValidBlob`):** Analizza i *Magic Bytes* (🤯 Testa, 👣 Coda, 🪵 Corpo con decodifica streaming multi-chunk PDF, catene di filtri ordinate, controllo token-safe `/js`, normalizzazione MIME `svg+xml`, override `%PDF-`, policy DNA PDF configurabile & supporto `PAdES / CAdES / P7M`) anti-*polyglot*, verifica le firme contestuali (`X-PWA-Hash`) e imprime **watermark forense 64×64** (`DEV-ID` HMAC, ECC `RS(28, 22)` + `CRC32`). |
| **📡 Gestione Errori & Rete** | ⚠️ **Fallback passivo:** Mostra un avviso offline se cade la connessione. | ✅ **Difesa Attiva & *Tabula Rasa* ☢️:** Gestisce reti *Lie-Fi* 🤥🛜, applica protezioni anti-CSRF, inietta header difensivi (`CSP`, `DENY`, `COOP`, `Permissions-Policy`, `HSTS`) ed esegue il wipe atomico in caso di manomissione. |
| **⏳🔑 Ciclo di Vita Worker** | ⚠️ **Effimero:** Terminato dal browser dopo ~30s di inattività. | ✅ **Persistenza Controllata:** Mantiene lo stato di sblocco tramite `sessionKeyStore` cifrato con TTL (10 min), timer attivo e `vaultLockEpoch`, continuità dedicata per i download massivi di sync già avviati e bonifica RAM (`.fill(0)`). |

> **💡🛡️ Perché questo isolamento è critico ( `Difesa contro XSS` ):** Anche qualora uno script esterno riuscisse a compromettere il DOM dell'interfaccia grafica, **non avrebbe accesso diretto alla Master Key né ai file decifrati a riposo** (confinati nel Service Worker), il parsing PDF tramite **PDF.js** avviene esclusivamente dentro l'`iframe` isolato del visore, le mutazioni DOM non autorizzate nel visore attivano il kill-switch (`MutationObserver`) e il `DEV-ID` deriva tramite HMAC-SHA256 senza esporre il PIN.

</details>
<br>

<details>
<summary><strong>🔹 1. Espandi Core Engine ( `ServiceWorker.js` - v8.1.1+ )</strong></summary>
<br>

- **🔐🔑 Pin-Protected & PRF Key Wrapping (`PBKDF2` / `HKDF` + `AES-GCM 256-bit`):** <br> La Master Key è protetta a riposo su IndexedDB (`PWA_Vault`) tramite `wrapped_master_key` derivato dal PIN (`CONFIG.PBKDF2_PIN_Iterations: 900000, iterazioni PBKDF2, SHA-256`, con validazione robustezza PIN `validateNonTrivialPin` tra 16 e 32 caratteri e lockout unificato via `registerPinFailure` in `getStoredKey`) e supporta l'associazione opzionale di una credenziale **WebAuthn PRF** (`prf_wrapped_master_key` derivata via `HKDF-SHA256` con dominio `PANZER_WEBAUTHN_PRF_KEK_V1` e salt casuale), con separazione esplicita degli errori PIN/PRF, helper centralizzati anti-hammering (`CONFIG.PRF_MIN_INTERVAL_MS`, `getMaxPrfAttempts`, `getPrfMinIntervalMs`, `touchPrfAttemptGate`, `GET_PRF_CONFIG` con `prfLocked`, `REPORT_PRF_FAILURE`), contatore biometrico non distruttivo (`MAX_PRF_ATTEMPTS = 9`), blocco anti-sovrascrittura su setup già configurato, bonifica RAM garantita in `finally` e slicing esatto delle viste (`byteOffset` / `byteLength`).

- **⏳🔑 Session Key Store con TTL, Timer Attivo & Continuità Chiave di Sync:** <br> Stiva temporanea cifrata in IndexedDB con scadenza a 10 minuti (`SESSION_TTL_MS = 600.000 ms`), timer attivo (`sessionExpiryTimer`) e contatore atomico di epoca (`vaultLockEpoch`) per preservare in sicurezza la chiave di sessione anche durante la sospensione/ibernazione del Service Worker (`getStoredKey`) senza estendere la durata della sessione; all'avvio di `performSync` (`INIT_DB`), con epoca di sync `activeSyncId` e promessa condivisa `globalPlaceholderPromise`, se il caveau è sbloccato, un riferimento dedicato (`syncEncryptionKey`) viene passato a `smartDownload` ed `encryptBlob` (vincolato al segnale di abort del sync e azzerato con `clearSyncKey()` su uscita, errore e `finally`) così da completare eventuali download massivi anche oltre la scadenza del TTL standard.

- **📤🔐 Smart Upload (coda cifrata, handshake, gateway PHP & invio a caveau chiuso - v8.0.3+):** <br> I verbali in uscita restano nell'IndexedDB `PANZER_Outbox`, cifrati con la Master Key. Ogni invio attiva handshake e trans-cifratura (`CONFIG.outbox.handshake: true`, `sendSecure`): `POST api/crypto-handshake` → ricifratura AES-GCM con chiave di sessione effimera → `POST api/secure-upload` con `X-PWA-Transfer-Token`, ID autenticato nel tag GCM (AAD), validazione del formato di token/chiave e rifiuto dei redirect (strato aggiuntivo dentro HTTPS). Il record viene cancellato **solo** se la risposta positiva riporta la ricevuta `X-PWA-Ack` con l'ID dell'invio. Lato server, `api/gateway.php` gestisce token monouso (scadenza casuale 300–420 s, consumati prima della decifratura) e consegna ad `api/index.php` (richiede PHP 8 con cURL, regole di instradamento e `UPSTREAM_URL`). A caveau chiuso un lasciapassare in RAM (`grant`, `arm`, `forget`) racchiude la `CryptoKey` non esportabile per aprire solo i record della coda; viene eliminato a coda vuota, dopo un'ora dall'ultimo rinnovo o con `Destroy_ALL_Caches`, ed è preparato prima di `LOCK_VAULT`. Per ritentare con l'app aperta la pagina deve inviare periodicamente `OUTBOX_FLUSH` (es. ogni 20 s); se il browser ferma il SW il lasciapassare si perde e i record ripartono al prossimo sblocco. ⚠️ **Compromesso:** finché la coda non è vuota la chiave resta raggiungibile in RAM dal lasciapassare (JavaScript non consente di sovrascriverla). **Stato test:** sintassi JS verificata e coda provata con simulazioni; gateway PHP e prova su browser reale ancora da eseguire.

- **🔐🌡️🛡️ Jittered Thermal Shield Race:** <br> Ispezione forense profonda sul modulo `deepVaultValidation()` con gara asincrona tra lettura del caveau (incluso test canarino anche con chiave già in RAM e supporto `prf_wrapped_master_key`) e **Scudo Termico Adattivo** (`waitTillIdle`) per distinguere saturazione CPU/I/O da manomissioni reali.

- **🔄🌐🛡️🔗 Dynamic Adaptive Network Resiliency:** <br> Algoritmo proprietario che adatta dinamicamente i timeout e il parallelismo di rete basandosi su 5 profili telemetrici (`Ultrafast`, `Fast`, `Medium`, `Low`, `Verylow`) e controllo reale della connettività (`checkRealOnline`).

- **🌐➡️💾 Network-First Predittivo con Cache Fallback, Filtro a Caveau Chiuso & SWR:** <br> Intercettazione condizionale degli eventi di `fetch` con `navigationPreload` disattivata, filtro online selettivo a caveau chiuso (`!encryptionKey`) tramite `CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY` (`['html', 'htm', 'js', 'mjs', 'css', 'json', 'webmanifest']`), passthrough diretto sulle richieste non idempotenti, verifiche anti-CSRF (es. `__panzer_close_vault__`), abort atomico (`AbortController` / `AbortSignal.any`) in caso di latenza degradata o interruzione sync e rilascio immediato della risorsa locale.

- **🔬🧬 SW Forensics (DNA Check, Policy DNA PDF, Firme PAdES/CAdES/P7M & Binary Validation - v5.7 / v8.0.3+):** <br> Controllo sequenziale su tre scomparti (**🤯 Testa**, **👣 Coda**, **🪵 Corpo**) tramite `isValidBlob()` per prevenire attacchi di *☠️ Cache Poisoning*, bloccare file polyglot (`SVG`, `PNG`, `WEBP`, `JPEG`, `AVIF`) con normalizzazione del sottotipo MIME `svg+xml` → `svg` per applicare correttamente la soglia `svg: 100` byte, ispezionare `PDF` / `PAdES` / `CAdES` leggendo a blocchi da `1 MB` senza caricare l'intero file in RAM, decodificare in streaming (`TransformStream` + `DecompressionStream` tramite `createPdfFilterStream`, `readStreamFilters` e `scanPdfStreamStreaming`) anche stream PDF multi-chunk con catene di filtri ordinate (`ASCIIHexDecode`, `ASCII85Decode`, `RunLengthDecode`, `LZWDecode` con `/EarlyChange` e `FlateDecode` `deflate`/`deflate-raw`, alias e offuscamenti esadecimali) fino a `MAX_OUTPUT_BYTES` (`maxDecompressedSize * 4`), applicare il controllo token-safe `isPdfNameToken` sui pattern corti (`pdfShortPatterns: ['/js']`), applicare la politica configurabile in `CONFIG.minSizeMap.pdf` (`rejectUndecodableFilters`, `rejectOnDecompressFailure`, `rejectSignedIfUndecodable`, `rejectOnInspectionLimit` con regola *unknown ≠ safe*), gestire il ramo firma digitale (`PAdES / CAdES / P7M`, buste ASN.1 `3082`/`3081`, probe `/ByteRange`, flag `isSignedDocument` / `signatureKind` e `shouldRejectUndecodableStream(signed)`), proseguire l'analisi strutturale anche sotto soglia dimensionale quando i primi byte confermano il magic `%PDF-` mantenendo la politica fail-soft su errori transitori di decompressione, escludere root ed estensioni di codice in `performProbe` e bonificare la RAM (`fill(0)`).

- **🛡️📴 Offline Bunker Mode, Canary Loopback, Pagina di Sblocco & Emergency Wipe:** <br> Verifica tramite test canarino (`CONFIG.vaultCanaryText`: `'KANARY_OK_PANZER_KEY'`, con bonifica in `finally` dei relativi buffer), pagina di sblocco HTML (`generateUnlockPage` v2.5) tematica (`UI_THEME.unlock` / `SET_UI_THEME`) con verifica sessione offline prima del form PIN, nonce CSP casuale (`default-src 'none'`) e gestione `prfLocked` / `REPORT_PRF_FAILURE`, fallback di cortesia (`generateErrorPage` v2.5) tematico con segnalazione email a nonce monouso, tolleranza ai fallimenti temporanei e, in caso di violazione confermata o 6 tentativi errati di PIN, attivazione della distruzione totale (*Tabula Rasa ☢️*): azzeramento chiavi e buffer in RAM (`globalPlaceholderBlob`, `globalPlaceholderPromise`), cancellazione di `Cache Storage` (`PA_PANZER_ENGINE_v8.1.1` / `user_PA_PANZER_ENGINE_v8.1.1` via `await CoreAssets_Destroy_Caches()`) e `indexedDB.deleteDatabase("PWA_Vault")`.

- **🔀📡 Architettura di Instradamento, Cache Hit Layer & Security Headers (`injectSecurityHeaders`):** <br> Instradamento compartimentato su `mainCache` (`Bunker` cifrato) e `userCache` (`Magazzino` con TTL, whitelist rigida `userCacheAllowedExt` e impronta vincolata a contesto/salt `PANZER_USERCACHE_SALT_V1` / `X-PWA-Hash`), bonifica ordinata dei buffer decifrati su cache hit, varianti immagine e placeholder, discriminazione mirata `isVaultError` (`VAULT_LOCKED_NO_KEY`), fallback HTML coerente (`generateErrorPage`), gestione `HEAD` su `503` e iniezione automatica delle intestazioni HTTP difensive (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Resource-Policy: same-origin`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `X-XSS-Protection` e CSP base) con gestione esplicita di `204`/`304` e guardia su `response.bodyUsed`.

- **✉️↔️📬 Canale IPC PostMessage Hardened (v8.1.0+):** <br> Origin guard (`event.origin === self.origin`), verifica coerente dell'origine sui messaggi in ingresso, lista esplicita dei comandi autorizzati (`ALLOWED_IPC_TYPES`: `INIT_DB`, `LOCK_VAULT`, `SUBMIT_PIN`, `CHANGE_PIN`, `CHECK_VAULT_STATUS`, `GET_PRF_CONFIG`, `UNLOCK_PRF`, `REGISTER_PRF`, `REPORT_PRF_FAILURE`, `SET_UI_THEME`, `SEAL_RECORD`, `OPEN_RECORD`, `OUTBOX_ENQUEUE`, `OUTBOX_FLUSH`, `OUTBOX_LIST`), **validazione schema campo-per-campo** (`validateIpcSchema`: tipi, lunghezze buffer PIN/PRF, forma `OUTBOX_*` / `INIT_DB` / `SET_UI_THEME`, …) con rifiuto e bonifica buffer via `rejectIpc`, e **gate caveau sbloccato** (`IPC_REQUIRES_UNLOCK`: `INIT_DB`, `SET_UI_THEME`, tutta la famiglia `OUTBOX_*` — non solo l’enqueue). Coda mutex FIFO `enqueuePinOperation` su mutazioni di stato/PIN/PRF, `validateAndSanitizeAssetPath` (`MAX_PATH_LENGTH = 400`, anti-SSRF e anti-path traversal), controllo anticipato `MAX_ALLOWED_ASSETS = 500` con emissione `SYNC_RETRY` e `universalScanner` (`MAX_NODES_LIMIT = 999`, profondità max 12). Telemetria sync verso i client: `SYNC_START` / `SYNC_PROGRESS` / `SYNC_END` / `SYNC_RETRY` con `details` arricchiti (`pendingDownloads`, `assetsDone`, `assetsPlanned`, oltre a `current` / `total` / `failed_assets`) per l'**SDK Observability v2.5**.

- **🔗🔐 Bunker AAD path/Content-Type (v8.1.0+):** <br> Le voci cifrate nel Bunker usano AES-GCM con `additionalData` legato a pathname e `Content-Type` (`bunkerAad` → header `X-PWA-AAD: 1`). In decifratura `decryptCached` ricostruisce lo stesso AAD: ciphertext spostato su un altro URL o con MIME alterato non è accettato; `matchSealed` / `isSealed` scartano le voci non conformi.

</details>

<details>
<summary><strong>🔹 2. Espandi Client SDK, Dashboard & Sandbox Viewer ( `SDK.js` v2.5.0.0 / `VaultManager v1.2.3`, `app.js` v2.4.7.0 & `js/sandbox_viewer.js` v1.6.4.0 )</strong></summary>
<br>

- **🔏🛡️ PanzerVaultManager, DEV-ID Forense HMAC, Auto-Lock Background (60s), Avvisi Caveau/Visore & Sblocco all'Avvio (`initVaultCheck`):** <br> Derivazione del `DEV-ID` a 4 byte (`8` char hex) tramite **HMAC-SHA256** del PIN di setup (`PANZER_PA_FORENSIC_WATERMARK_HMAC_V1`) e parametri hardware invarianti con bonifica buffer in `finally` e persistenza su `localStorage` + `OPFS`, gestione del timer di inattività, blocco automatico dopo **60 secondi** di permanenza in background su desktop e Chrome mobile (via `visibilitychange`, `pageshow`, `focus` e timestamp persistente in `localStorage` resistente al congelamento dei timer), **avviso dedicato alla chiusura del Caveau**, **avviso dedicato all'inattività del visore** (`VIEWER_IDLE_MS`), **tetto massimo assoluto di consultazione del visore** (`VIEWER_MAX_SESSION_MS`), coordinamento di sblocco PIN/PRF (`onPromptPin`, `_promptUnlockIfLocked`, `handleForegroundVaultResume`), preservazione della sessione nei normali refresh, modale grafico unificato (`showPinModal`) per `setup` (con generatore PIN a 32 caratteri, conferma post-copia e bonifica temporanea), `unlock`, `change` e `register-prf`, e sblocco immediato all'avvio.

- **📡🧭 Observability Layer (`PanzerObservabilitySDK` in `SDK.js` v2.5.0.0, allineato a Core v8.1.1+):** <br> Facciata client per **download ancora da scaricare** (`getPendingDownloads`) e **upload in coda** quando presenti (`getPendingUploads` / `getQueueSummary`), snapshot operativo (`getOperationalState` / `GET_OPERATIONAL_STATUS` → `OPERATIONAL_STATUS_RESULT`), health report (`getHealthReport`), eventi tipizzati (`onObs` / `offObs`: `sync:progress`, `outbox:changed`, `vault:locked`, …). Consuma `SYNC_PROGRESS` / `SYNC_END` del Core con campi legacy (`current`, `total`, `failed_assets`, `request_failed`) e alias (`pendingDownloads`, `assetsDone`, …). Disattivabile con `enableObservability: false`; retrocompatibile con `onProgress` / `onComplete` v2.4. ⚠️ Il `ServiceWorker.js` attuale non gestisce `GET_OPERATIONAL_STATUS`: lo snapshot operativo dal Core non è disponibile.

- **🔐🧬 WebAuthn PRF End-to-End con Rate-Limit, Lock Non Distruttivo & Fallback Multilivello:** <br> `registerPrfCredential` esegue la registrazione con bonifica dei buffer sensibili in RAM e fallback progressivo (`platform` con PRF → authenticator esterno/roaming `USB/NFC/QR` con PRF → esterno senza PRF in fase di creazione), mentre `_getPrfConfigFromSW`, `getPrfConfig()`, `_sendPrfUnlockToSW`, `_reportPrfFailureToSW` e `unlockVaultWithFallback` propagano `prfLocked`, `rateLimited`, `waitMs` e `prfAttemptsLeft`, interrompono WebAuthn se la biometria è già sospesa, segnalano `REPORT_PRF_FAILURE` su annullamento/mancanza output PRF/errore sensore e ripiegano in modo trasparente sul PIN senza bruciare i tentativi PIN (abbinati ai messaggi `prfLocked` / `prfRateLimited` e al gate UI 500 ms in `app.js` `v2.4.7.0`).

- **🐺🗄️ Watchdog Integrità Stiva Anti-Wipe:** <br> Controllo periodico (ogni 5 secondi e al ritorno in primo piano) su `PWA_Vault` e `Cache Storage` con tolleranza a 3 tentativi e modale di ripristino guidato.

- **🐺 Watchdog Anti-Incognito ❌🕵️:** <br> Rilevamento selettivo della navigazione in incognito o sandbox restrittive sui motori Chromium/Blink con timeout adattivo.

- **🔒 Visore Sandbox Protetto, Watermark Forense 64×64 & Kill-Switch DOM (`openInSandbox`, `renderAndMountSandbox`, `closeSandbox`, `js/sandbox_viewer.js` & `PANZER_ANALISI_FORENSE_DEMO.html`):** <br> Isolamento tramite `iframe` (`sandbox="allow-scripts"`) con script letto dal contesto principale e incorporato come `data:` URL, aggancio porta dedicata `MessageChannel` autenticata con `nonce` (`PANZER_ATTACH_CHANNEL` / `PANZER_CHANNEL_READY`, `PANZER_VIEWER_READY`, `PANZER_RENDER_ACK`, `PANZER_VIEWER_ERR`, `PANZER_CLEAR_VIEWER`, `PANZER_ACTIVITY`), controllo rigoroso su `event.source === window.parent` e `nonce`, impressione del **watermark forense strategico a blocchi 64×64** (`bakeForensicWatermark` / `bakeImageBufferWithWatermark` / `renderTextBufferWithWatermark`) con carico 32 byte (`versione 3`, `OS`, `Touch`, `core`, `DEV-ID` 4 byte, `SID` 3 byte, timestamp secondi dal `2020-01-01`, codice ente UTF-8 fino a 8 byte, parità ECC `RS(28, 22)` su `GF(256)` e `CRC32` finale), parsing e rendering rasterizzato delle pagine PDF tramite **PDF.js 6.2.108** direttamente dentro l'`iframe` isolato in modalità ibrida con buffer completi in RAM e finestra attiva anti-salto, kill-switch anti-tampering sul DOM (`MutationObserver`), zoom regolabile (`1.0`–`3.0`) con panning puntatore/touch, bonifica DOM tramite `replaceChildren()` / `DocumentFragment`, **Zeroization preventiva della RAM** (`Uint8Array.fill(0)`) alla chiusura e verifica forense offline v4.5 tramite `PANZER_ANALISI_FORENSE_DEMO.html` (con **aggancio Zone piatte**, **auto-calibrazione prospettica**, catena di aggancio reticolo/foto/tessere, residuo *High-Pass* con bordo verde e modale dettaglio tag `openTagModal`, validazione formati/magic bytes/fallback decodifica, rilevamento postazione `💻 Rileva PC`, selettori dispositivo/parametri e calcolo/confronto del `DEV-ID` dal PIN).

- **🧪 Break Tool (Sperimentale):** <br> Strumento sperimentale per test controllati di interruzione/breakpoint, ispezione dello stato e diagnostica dei flussi; da usare con cautela in ambienti non di produzione.

- **🎨 Temi UI Centralizzati & Pipeline App → SDK → SW (`UNLOCK_PAGE_THEME`, `ERROR_PAGE_THEME`, `INCOGNITO_MODAL_THEME`, `CACHE_WIPE_MODAL_THEME`, `PURGE_SUCCESS_MODAL_THEME`, `buildUiThemePayload`, `SET_UI_THEME`):** <br> Temi sigillati con `deepFreeze` per pagina di sblocco SW, pagina errore 503, blocker Incognito/Wipe/Purga e payload inviato al Service Worker via `INIT_DB` / `SET_UI_THEME` (`uiTheme`, `defPlaceHolderLogo`), con validazione colori/testi lato SW (`applyUiTheme`).

- **❄️ Immutabilità & Hardening Client:** <br> Sigillatura ricorsiva degli oggetti e configurazioni in memoria tramite `deepFreeze` (`PIN_MODAL_THEME`) e `Object.freeze`, sanitizzazione dei filtri di ricerca e rendering tabellare/modale/console tramite `DocumentFragment`, `replaceChildren()` e `textContent` senza `innerHTML`.

- **🎖️ Core Engine e SDK 100% Zero-Dependency su Vanilla JS nativo (PDF.js 6.2.108 isolato nell'iframe del Visore Sandbox):** <br> Core Engine e SDK sviluppati in **🍦 Vanilla JS** nativo con intestazioni JSDoc corredate di emoji sulle funzioni, senza framework esterni, con **PDF.js 6.2.108** confinato nell'iframe del Visore Sandbox e rilasciati con licenza aperta **EUPL v1.2** e metadati `publiccode.yml` secondo le **Linee Guida AgID sull'acquisizione e il riuso di software per le PA (Art. 68 e 69 del CAD)**.

</details>

</details>
<br>

---

## 🌐 Browser Supportati

<details>
<summary><strong>🌐 Espandi Tabella Browser Supportati e Compatibilità Estesa</strong></summary>
<br>

| 🌐 Browser | 🔎 Stato | Note Tecniche |
| :--- | :--- | :--- |
| 🌐 **Google Chrome** | Supportato ✅ | Pieno supporto a tutte le feature, Watchdog e WebAuthn PRF |
| 🌐 **Chromium** | Supportato ✅ | Pieno supporto (motore JS V8 ⚡) |
| 🧭 **Safari** | **In sperimentazione** ☑️ | Watchdog Anti-Incognito non supportato; gestione buffer/slice dedicata |
| 🦊 **Firefox** | **Non supportato** ❌ | Limitazioni architetturali sulle API richieste |

<br>

| 💡 **Compatibilità estesa** |
| :--- |
| Il progetto è compatibile con i browser basati su motore **Chromium (`JS V8` ⚡)**, inclusi **Microsoft Edge, Brave, Opera, Vivaldi e Arc** (incluso il supporto al *🐺 Watchdog Anti-Incognito ❌🕵️*). |

</details>

<br>

---

## 📖 Documentazione Ufficiale :

> [!NOTE]
> 🔍🚀 Per l'analisi dettagliata dei vettori crittografici, le metriche forensi di stabilità e gli scenari applicativi per Enti e Pubblica Amministrazione, consulta la **[📚 Wiki Ufficiale del Progetto](https://github.com/zero419-web/Panzer-Core-Framework/wiki)**.

<br>

---

## 👤 Autore

<details>
<summary><strong>👤 Espandi Profilo Autore & Case Study Sanità 🏥 Pubblica</strong></summary>
<br>

**Valentino Aglianò**

- 📌 **Perito Industriale Informatico** ( *2013* )

- 👩‍💻 **Istruttore Informatico:** <br> Qualificatosi *Idoneo nel Concorso Nazionale ASMEL 2025* per **Profili IT della Pubblica Amministrazione**.

- ⚙️🛡️ **Specializzazione:** <br> Ingegneria difensiva, architetture PWA in *Bunker Mode* e cybersecurity applicata (**🟣 Purple Team:** bilanciamento tra mentalità offensiva *Red Team 🔴* e blindatura difensiva *Blue Team 🔵*).

- 🏥 **Production Case Study ( *2014 - 2018* ) – Sanità Pubblica ( *ASP8 SR*.):** <br>
  Sviluppo di **APP Gestionale Turnistica Infermieristica** ad altissima affidabilità (zero downtime in ambiente ospedaliero). <br>
  *Security & Stack:* Cifratura *SQLite via DLL*, `💾 Dongle USB Hardware Binding con Auto-Kill su WMI`, RBAC granulare, Engine `AutoIt3 + UI HTML4/CSS/JS + DB SQLite`.

</details>
<br>

---

## ⚖️ Licenza

<details>
<summary><strong>⚖️ Espandi Licenza EUPL v1.2 e Riuso PA</strong></summary>
<br>

- ⚙️📑 Progetto rilasciato sotto licenza aperta **🇪🇺 EUPL v1.2** (*European Union Public Licence*) e metadati `publiccode.yml` secondo le **Linee Guida AgID sull'acquisizione e il riuso di software per le PA (Art. 68 e 69 del CAD)**, rendendolo idoneo alla valutazione comparativa e all'adozione da parte delle amministrazioni.

- 📜 La legalità del riuso, la trasparenza del codice e la conformità ai framework normativi dell'Unione Europea sono garantiti. Consulta i file : 

   - [`LICENSE`](/LICENSE)

   - [`LICENSE.md`](/LICENSE.md)

</details>