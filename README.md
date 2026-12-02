![LOGO](https://img.shields.io/badge/Logo-⚙️🪖_CORE_PANZER_v7.x+-1f4e79)

<p align="center">
  <img src="https://raw.githubusercontent.com/zero419-web/Panzer-Core-Framework/main/sw_logo.svg" width="180" alt="Core Logo - Panzer v7.x+">
</p>

<h1 align="center">🏗️ PANZER SDK & CORE FRAMEWORK</h1>

<p align="center">
  <img src="https://img.shields.io/badge/🌀_PANZER_SDK-v2.3.9.0-1f4e79" alt="SDK Badge">
  <img src="https://img.shields.io/badge/📊_PANZER_APP-v2.4.4.0-2563eb" alt="App Badge">
  <img src="https://img.shields.io/badge/🔒👁️_SANDBOX_VIEWER-v1.0.3.0-6d28d9" alt="Sandbox Viewer Badge">
  <img src="https://img.shields.io/badge/⚙️🪖_CORE_PANZER-v7.9.53+-4f4f00" alt="Core Badge">
  <img src="https://img.shields.io/badge/PoC-📱_PWA_x_PA-af0000" alt="PoC Badge">
  <img src="https://img.shields.io/badge/Licenza-🇪🇺_EUPL_v1.2-0055a5" alt="License Badge">
</p>

<br>

<h2 align="center">
  <a href="https://zero419-web.github.io/Panzer-Core-Framework/">
    <strong>👁️‍🗨️ PROVA LA DEMO LIVE ON-LINE 🌐</strong>
  </a>
</h2>

<br>

> [!NOTE]
> 💡 **La demo live permette di testare immediatamente:** la Resilienza di rete, la Modalità Bunker 🗄️, la simulazione Lie-Fi 🤥🛜, lo sblocco tramite **PIN o WebAuthn PRF / Passkey** 🔐🧬, la consultazione isolata dei documenti nel visore sandbox 🔒👁️ e il Download 📥 simultaneo delle risorse dal Manifesto.

<br>

---

## 🎯 A chi è rivolto: Blueprint di Sicurezza per gli Operatori PA sul Campo

**⚙️🪖 Panzer-Core-Framework** non è un framework per realizzare comuni siti web istituzionali, ma un **🎖️ Blueprint architetturale di difesa attiva** progettato per proteggere gli operatori della Pubblica Amministrazione che lavorano in mobilità, su dispositivi in scenari critici:

<details>
<summary><strong>👇 Espandi i Casi Duso...</strong></summary>
<br>

* **🚓 Polizia Locale e Sicurezza Urbana:** Consultazione protetta di ordinanze, targhe, planimetrie e atti su tablet di pattuglia con blocco rapido (PIN/Biometria) e auto-distruzione dei dati in caso di smarrimento o furto del dispositivo.
  
* **🏕 Protezione Civile ed Emergenze:** Continuità operativa garantita in assenza totale di rete (*Bunker Mode*) o su reti mobili degradate (*Lie-Fi*) in aree terremotate, alluvionate o zone d'ombra.

* **🏥 Sanità Territoriale e Assistenza Domiciliare:** Accesso cifrato a protocolli e documentazione clinica presso il domicilio del paziente senza esporre dati sensibili sulla memoria locale del browser.

* **🌿 Controlli Ambientali, Tecnici e Cantieri:** Apertura sicura di allegati PDF, perizie e foto tramite **Visore Sandbox isolato**, proteggendo il terminale da file corrotti o malevoli anche fuori dalla rete intranet dell'ente.

| 💡 **Per RTD e CISO** |
| :--- |
| Questo repository dimostra come ottenere resilienza offline, cifratura client-side e protezione *Zero-Trust* utilizzando esclusivamente standard nativi del browser (**Zero-Dependency**), azzerando i rischi legati a librerie di terze parti e i costi di licenza. |

| 🏛️ **Contesto d'Adozione (`Piccoli Comuni & Scudo di Emergenza` 🛡️)** |
| :--- |
| Questo progetto nasce per offrire agli **👨‍💻 Istruttori Informatici** di piccoli enti locali e realtà PA a **budget ridotto o zero ❌💰** una soluzione immediata per proteggere l'operatività sul campo e mettere in sicurezza applicativi web 🏚️ *legacy* (anti *Vendor Lock-in*), senza dover acquistare costose licenze MDM o sviluppare app native. Funge da **presidio tattico di continuità operativa e mitigazione rapida del rischio**, ideale come *ponte transitorio* mentre l'ente pianifica o completa la migrazione verso infrastrutture cloud qualificate. |

</details>

<details>
<summary><strong>📐 Espandi Diagramma Architetturale (Flusso Zero-Trust)</strong></summary>
<br>

```mermaid
flowchart TD
    User([👮‍♂️ Operatore PA]) -->|PIN / Passkey PRF| UI[🖥️ Dashboard App & SDK<br/>app.js / SDK.js]
    UI -->|PostMessage IPC<br/>Origin & Path Guard| SW{⚙️ Core Engine<br/>ServiceWorker.js}
    
    SW -->|Fetch Interception| Net{🌐 Rete / Lie-Fi}
    Net -->|Online| Server[(🏛️ Server / Repository Ente)]
    Net -->|Offline / Degradata| Bunker
    
    subgraph Storage [Stiva Locale Protetta]
        Bunker[(🔐 PWA_Vault IndexedDB<br/>AES-GCM 256-bit)]
        Cache[(📦 Cache Storage<br/>DNA Forensics & Salt)]
    end
    
    SW <-->|Decrittazione & Validazione| Bunker
    SW <-->|Check Integrità| Cache
    
    UI -->|ArrayBuffer + Nonce| Sandbox[🔒 Visore Sandbox<br/>iframe allow-scripts]
    Sandbox -->|Rasterizzazione Sicura| User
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
</br> ⚙️ Configurazioni consigliate per Apache e Nginx:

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

   - 🧩 Sintesi sull'integrazione di **PanzerSDK (`js/SDK.js`)** e **Visore Sandbox (`js/sandbox_viewer.js`)**. Per i dettagli su chiamate e payload, consulta `js/app.js` nella demo.

---

- 📦 1. Componenti da Includere nello Scope

   * **`ServiceWorker.js`**: intercetta il traffico e gestisce il caveau cifrato.

   * **`js/SDK.js`**: bridge client (ES6) per la registrazione del Service Worker e la gestione delle sessioni.

   * **`js/sandbox_viewer.js`**, **`js/pdf_min.js`** e **`js/pdf_worker_min.js`**: per la consultazione isolata dei PDF rasterizzati via PDF.js.

---

- 🔄 2. Ciclo di Vita e Inizializzazione ( `PanzerSDK` )
   - Gestisce i percorsi, i `coreAssets` e le callback di interfaccia:

      * **Hook UI PIN (`onPromptPin`)**: per avvio, sblocco o timeout inattività.

      * **Telemetria e Rete**: callback come `onSyncStart`, `onProgress`, `onComplete`, `onError`, `onOnline`, `onOffline`.

      * **Blocker Automatici**: modali integrati per incognito, manomissione cache e purga.

      * **Pulizia (`destroy`)**: rilascio risorse per Single Page Application.

---

- 🔐 3. Gestione del Caveau: PIN e Passkey ( `panzer.vaultManager` )

   * **Verifica Stato (`checkStatus`)**: verifica la presenza della Master Key in RAM.
   
   * **Setup, Sblocco e Cambio PIN (`submitPin`, `changePin`)**: derivazione chiave via PBKDF2 (3 tentativi errati attivano la *Tabula Rasa* di IndexedDB e Cache Storage).

   * **Passkey / Biometria (`canUsePrf`, `registerPrfCredential`, `unlockVaultWithFallback`)**: autenticazione WebAuthn con estensione PRF e fallback su PIN.

   * **Blocco Manuale (`lockSession`)**: rimozione immediata della Master Key dalla RAM e azzeramento di `sessionKeyStore`.

---

- 🗄️ 4. Sincronizzazione e Purga della Stiva

   * **Download Cifrato (`initDB`)**: lettura del manifesto `Res-PA-manifest.json`, controllo forense 
   
   * *DNA Check* e salvataggio in AES-GCM 256-bit.

   * **Azzeramento Volontario (`purgeVault`)**: pulizia di cache, database `PWA_Vault` e chiavi in memoria.

---

- 🖼️ 5. Flusso del Visore Sandbox (`js/sandbox_viewer.js`)

   - 1. **Generazione Nonce**: creazione del token e montaggio dell'iframe con `sandbox="allow-scripts"`.

   - 2. **Handshake**: restituzione del `nonce` tramite evento `PANZER_VIEWER_READY`.
   
   - 3. **Trasferimento Binario**: invio dei buffer decifrati (`PANZER_RENDER_VIEWER`) via *transferable objects*.

   - 4. **Zoom e Bonifica RAM**: gestione zoom via `postMessage` e pulizia dei buffer con `fill(0)` alla chiusura (`PANZER_CLEAR_VIEWER`).

</details>

<br>

---

## 🚀 Obiettivi del Progetto

<details>
<summary><strong>🎯 Espandi Obiettivi e Allineamento Normativo / Tecnico</strong></summary>
<br>

- 🌀 **Proof of Concept (PoC):** <br> Architettura software sovrana per **Progressive Web App (📲 PWA)** basata sul **⚙️🪖 Core Panzer v7.9.53+**, il client **PanzerSDK v2.3.9.0**, il visore isolato **Sandbox Viewer v1.0.3.0** e la Dashboard **App Controller v2.4.4.0**, progettata in modalità *🔐 Zero-Trust*.

- 🏛️ **Conformità Istituzionale:** <br> Il sistema garantisce **massima resilienza informatica**, continuità operativa *offline-first*, consultazione protetta di atti e documenti della **Pubblica Amministrazione (PA)**, nel pieno rispetto delle linee guida tecniche 📑 **AgID** e del **📜 Codice dell'Amministrazione Digitale (CAD)** per il riuso (*🇪🇺 EUPL v1.2*).

- ⚙️ **Difesa Attiva & Tolleranza ai Guasti:** <br> Implementa strategie avanzate di computazione asincrona isolata, crittografia simmetrica client-side (`AES-GCM 256-bit`) con Key Wrapping basato su PIN (`PBKDF2` + `SHA-256`) o Passkey (`WebAuthn PRF` + `HKDF-SHA256`) e tolleranza ai guasti di tipo militare. Garantisce che i dati sensibili rimangano protetti anche su reti degradate (*Lie-Fi 🤥🛜*) o assenti. In caso di manomissione o *data breach* sul file system locale del client, vengono attivate contromisure distruttive di sicurezza e risincronizzazione.

</details>

<br>

---

## 🛠️ Architettura e Caratteristiche Principali

<details>
<summary><strong>🏗️ Espandi Architettura e Caratteristiche Principali (Core Engine + Client SDK, App & Viewer)</strong></summary>
<br>

Il sistema si compone di tre livelli integrati: il **Service Worker (`ServiceWorker.js` - `v7.9.53+`)** che agisce come entità autonoma di difesa, l'**SDK & Dashboard Client (`SDK.js` `v2.3.9.0` / `app.js` `v2.4.4.0`)** che gestisce l'interfaccia, la memoria, i flussi PIN/Passkey PRF e i meccanismi di blocco, e il **Visore Isolato (`js/sandbox_viewer.js` - `v1.0.3.0`)** per la visualizzazione protetta in `iframe`.

<br>

<details>
<summary><strong>🔹 1. Espandi Core Engine ( `ServiceWorker.js` - v7.9.53+ )</strong></summary>
<br>

- **🔐🔑 Pin-Protected & PRF Key Wrapping (`PBKDF2` / `HKDF` + `AES-GCM 256-bit`):** <br> La Master Key è protetta a riposo su IndexedDB (`PWA_Vault`) tramite `wrapped_master_key` derivato dal PIN (`100.000 iterazioni PBKDF2, SHA-256`) e supporta l'associazione opzionale di una credenziale **WebAuthn PRF** (`prf_wrapped_master_key` derivata via `HKDF-SHA256` con dominio `PANZER_WEBAUTHN_PRF_KEK_V1` e salt casuale).

- **⏳🔑 Session Key Store con TTL (`sessionKeyStore`):** <br> Stiva temporanea cifrata in IndexedDB con scadenza a 10 minuti (`SESSION_TTL_MS = 600.000 ms`) per preservare in sicurezza la chiave di sessione anche durante la sospensione/ibernazione del Service Worker senza estendere la durata della sessione.

- **🔐🌡️🛡️ Jittered Thermal Shield Race:** <br> Ispezione forense profonda sul modulo `deepVaultValidation()` con gara asincrona tra lettura del caveau e **Scudo Termico Adattivo** (`waitTillIdle`) per distinguere saturazione CPU/I/O da manomissioni reali.

- **🔄🌐🛡️🔗 Dynamic Adaptive Network Resiliency:** <br> Algoritmo proprietario che adatta dinamicamente i timeout e il parallelismo di rete basandosi su 5 profili telemetrici (`Ultrafast`, `Fast`, `Medium`, `Low`, `Verylow`) e controllo reale della connettività (`checkRealOnline`).

- **🌐➡️💾 Network-First Predittivo con Cache Fallback & SWR:** <br> Intercettazione condizionale degli eventi di `fetch` con abort atomico (`AbortController` / `AbortSignal.any`) in caso di latenza degradata o interruzione sync e rilascio immediato della risorsa locale.

- **🔬🧬 SW Forensics (DNA Check & Binary Validation - v5.0):** <br> Controllo sequenziale su tre scomparti (**🤯 Testa**, **👣 Coda**, **🪵 Corpo**) tramite `isValidBlob()` per prevenire attacchi di *☠️ Cache Poisoning*, bloccare file polyglot (`SVG`, `PNG`, `WEBP`, `JPEG`, `AVIF`), ispezionare `PDF` / `PAdES` / `CAdES` (anche su stream compressi `/flatedecode` fino a 50 MB) e bonificare la RAM (`fill(0)`).

- **🛡️📴 Offline Bunker Mode, Canary Loopback & Emergency Wipe:** <br> Verifica tramite test canarino (`CONFIG.vaultCanaryText`), tolleranza ai fallimenti temporanei e, in caso di violazione confermata o 3 tentativi errati di PIN, attivazione della distruzione totale (*Tabula Rasa ☢️*): azzeramento chiavi in RAM, cancellazione di `Cache Storage` e `indexedDB.deleteDatabase("PWA_Vault")`.

- **🔀📡 Architettura di Instradamento & Security Headers (`injectSecurityHeaders`):** <br> Instradamento compartimentato su `mainCache` (`Bunker` cifrato) e `userCache` (`Magazzino` con TTL e impronta vincolata a contesto/salt), con iniezione automatica delle intestazioni HTTP difensivi (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Resource-Policy: same-origin`, `X-XSS-Protection`).

- **✉️↔️📬 Canale IPC PostMessage Hardened:** <br> Origin guard (`event.origin === self.origin`), lista esplicita dei comandi autorizzati (`INIT_DB`, `LOCK_VAULT`, `SUBMIT_PIN`, `CHANGE_PIN`, `CHECK_VAULT_STATUS`, `GET_PRF_CONFIG`, `UNLOCK_PRF`, `REGISTER_PRF`), `validateAndSanitizeAssetPath` (anti-SSRF e anti-path traversal), limite `MAX_ALLOWED_ASSETS = 500` e `universalScanner` (`MAX_NODES_LIMIT = 999`, profondità max 12).

</details>

<details>
<summary><strong>🔹 2. Espandi Client SDK, Dashboard & Sandbox Viewer ( `SDK.js` v2.3.9.0, `app.js` v2.4.4.0 & `js/sandbox_viewer.js` v1.0.3.0 )</strong></summary>
<br>

- **🔏🛡️ PanzerVaultManager, Auto-Lock Background (60s) & Sblocco all'Avvio (`initVaultCheck`):** <br> Gestione del timer di inattività di 10 minuti, blocco automatico dopo **60 secondi** di permanenza in background su desktop e Chrome mobile (via `visibilitychange`, `pageshow`, `focus` e timestamp persistente in `localStorage` resistente al congelamento dei timer), preservazione della sessione nei normali refresh, modale grafico unificato (`showPinModal`) per `setup`, `unlock`, `change` e `register-prf`, e sblocco immediato all'avvio.

- **🔐🧬 WebAuthn PRF con Catena di Fallback Multilivello:** <br> `registerPrfCredential` esegue la registrazione con bonifica dei buffer sensibili in RAM e fallback progressivo (`platform` con PRF → authenticator esterno/roaming `USB/NFC/QR` con PRF → esterno senza PRF in fase di creazione), mentre `unlockVaultWithFallback` tenta lo sblocco con Passkey/Biometria e ripiega in modo trasparente sul PIN senza bruciare i tentativi PIN.

- **🐺🗄️ Watchdog Integrità Stiva Anti-Wipe:** <br> Controllo periodico (ogni 5 secondi e al ritorno in primo piano) su `PWA_Vault` e `Cache Storage` con tolleranza a 3 tentativi e modale di ripristino guidato.

- **🐺 Watchdog Anti-Incognito ❌🕵️:** <br> Rilevamento selettivo della navigazione in incognito o sandbox restrittive sui motori Chromium/Blink con timeout adattivo.

- **🔒 Visore Sandbox Protetto (`openInSandbox`, `renderAndMountSandbox`, `closeSandbox` & `js/sandbox_viewer.js`):** <br> Isolamento tramite `iframe` (`sandbox="allow-scripts"`) con script letto dal contesto principale e incorporato come `data:` URL, handshake su `nonce` di sessione (`PANZER_VIEWER_READY`, `PANZER_RENDER_VIEWER`, `PANZER_RENDER_ACK`, `PANZER_VIEWER_ERR`, `PANZER_CLEAR_VIEWER`), trasferimento tramite `ArrayBuffer`, rendering rasterizzato delle pagine PDF tramite `pdfjsLib`, zoom regolabile (`1.0`–`3.0`) con panning puntatore/touch, bonifica DOM tramite `replaceChildren()` / `DocumentFragment` e **Zeroization preventiva della RAM** (`Uint8Array.fill(0)`) alla chiusura.

- **❄️ Immutabilità & Hardening Client:** <br> Sigillatura delle configurazioni e del manifesto in memoria (`Object.freeze` / `deepFreeze`), sanitizzazione dei filtri di ricerca e rendering tabellare/modale/console tramite `DocumentFragment`, `replaceChildren()` e `textContent` senza `innerHTML`.

- **🎖️ Zero-Dipendenze:** <br> Sviluppato interamente in **🍦 Vanilla JS**, senza framework esterni e allineato ai principi di riuso dell'**Art. 69 del CAD**.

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

## 📖 Documentazione Ufficiale

> [!NOTE]
> 🔍🚀 Per l'analisi dettagliata dei vettori crittografici, le metriche forensi di stabilità e gli scenari applicativi per Enti e Pubblica Amministrazione, consulta la **[📚 Wiki Ufficiale del Progetto](https://github.com/zero419-web/Panzer-Core-Framework/wiki)**.

<br>

---

## 👤 Autore

<details>
<summary><strong>👤 Espandi Profilo Autore & Case Study Sanità Pubblica</strong></summary>
<br>

**Valentino Aglianò**

- 📌 **Perito Industriale Informatico** (*2013*)

- 👩‍💻 **Istruttore Informatico:** <br> Qualificatosi *Idoneo nel Concorso Nazionale ASMEL 2025* per **Profili IT della Pubblica Amministrazione**.

- ⚙️🛡️ **Specializzazione:** <br> Ingegneria difensiva, architetture PWA in *Bunker Mode* e cybersecurity applicata (**🟣 Purple Team:** bilanciamento tra mentalità offensiva *Red Team 🔴* e blindatura difensiva *Blue Team 🔵*).

- 🏥 **Production Case Study (*2014 - 2018*) – Sanità Pubblica (*ASP8 SR*):** <br>
  Sviluppo di **APP Gestionale Turnistica Infermieristica** ad altissima affidabilità (zero downtime in ambiente ospedaliero). <br>
  *Security & Stack:* Cifratura *SQLite via DLL*, `💾 Dongle USB Hardware Binding con Auto-Kill su WMI`, RBAC granulare, Engine `AutoIt3 + UI HTML4/CSS/JS + DB SQLite`.

</details>

<br>

---

## ⚖️ Licenza

<details>
<summary><strong>⚖️ Espandi Licenza EUPL v1.2 e Riuso PA</strong></summary>
<br>

- ⚙️📑 Progetto rilasciato sotto licenza **🇪🇺 EUPL v1.2** (*European Union Public Licence*).

- 📜 La legalità del riuso, la trasparenza del codice e la conformità ai framework normativi dell'Unione Europea sono garantiti. Consulta il file [`LICENSE`](https://github.com/zero419-web/Panzer-Core-Framework?tab=License-1-ov-file#%E2%84%B9%EF%B8%8F--eupl-v12---european-union-public-licence) per i dettagli.

</details>

<br>

---

## 📜 Changelog & Storico Versioni

<details>
<summary><strong>⚙️🪖 Espandi Changelog <br> CORE PANZER ( v7.6+ → v7.9.53+ )</strong></summary>

<br>

### 🪖 NOVITÀ v7.9.53+ (`🛡️🔏 Allineamento Stato Blocco Caveau, IPC & Rilevamento Blocco Post-Reset`)

- 🔓🛡️ **Allineamento Stato Blocco Caveau & `LOCK_VAULT` (`ServiceWorker.js`):** <br> Aggiornata la verifica di integrità del caveau e il comando `LOCK_VAULT` per azzerare in modo coerente `encryptionKey`, `lastVaultCheck` e `sessionKeyStore`, notificando `VAULT_LOCKED` ai client ed evitando che una sessione bloccata o invalidata risulti erroneamente sbloccata.

- 🔐🧬 **Allineamento `UNLOCK_PRF` & `REGISTER_PRF` con `sessionKeyStore`:** <br> Uniformata la risposta `PRF_UNLOCK_RESULT` (`success`, `fallbackToPin`, `error`), il salvataggio della chiave di sessione cifrata tramite `sessionKeyStore.set(...)` dopo la verifica canarino e la bonifica sistematica dei buffer sensibili in RAM (`finally`).

- 🧹🔐 **Pulizia Stato Blocco su Reset / Wipe & Riapertura Caveau:** <br> Allineato l'azzeramento del flag di blocco (`vaultLocked = false`) e delle chiavi in memoria durante il reset/purga o la riapertura del caveau, impedendo stati residui incoerenti tra `ServiceWorker.js` e il client SDK/App.

<br>

### 🪖 NOVITÀ v7.9.52+ (`🗄️⚠️ Integrità userCache, Resilienza Sync & Hardening Blocker/Key Store`)

- 🪖🪳 ( `🔓🖥️ Pagina di Sblocco Caveau & Resilienza Offline` ) :
   
   - 🔓🖥️ **Pagina di Sblocco del Caveau (`generateUnlockPage`):** <br> Quando una navigazione HTML trova il Caveau bloccato (chiave assente in RAM o sessione scaduta), il Service Worker genera una pagina di sblocco PIN / Passkey PRF con lo stesso aspetto del modale dell'SDK, al posto della risposta `403` "Vault Error". Lo script inline è autorizzato da un **nonce CSP casuale per ogni risposta** (`default-src 'none'`). A sblocco avvenuto imposta `panzer_tab_active` e ricarica la pagina.
  - **A cosa serve:** garantisce l'avvio offline dell'app senza rinunciare alla cifratura di tutti i file, core compresi. Le risorse non HTML restano negate (`403`) finché il Caveau è chiuso.

   - 🔑♻️ **Ripristino Chiave dopo Sospensione del SW (`verifyVaultIntegrity`):** <br> Se `encryptionKey` è `null` viene richiamato `getStoredKey()`, che ripristina la Master Key da `sessionKeyStore` ( *se il TTL di 10 minuti non è scaduto* ). Prima la chiave andava persa a ogni riavvio del Service Worker (~30 s di inattività) anche con sessione valida.

   - 🚫🛰️ **Navigation Preload Disattivata (`activate`):** <br> Sostituito `navigationPreload.enable()` con `disable()` e rimossa la lettura di `event.preloadResponse`. Offline la promise veniva rifiutata e la PWA mostrava `ERR_FAILED` prima di raggiungere la cache; inoltre il preload bypassava `processAndStore`, `isValidBlob` e la cifratura.

   - 🎯🔐 **Discriminazione Errori di Caveau (`isVaultError`):** <br> Ora riconosce solo `VAULT_LOCKED_NO_KEY`. Prima ogni errore contenente "VAULT" ( *decrittazione fallita,* `VAULT_PLAINTEXT_DNA_CORRUPTED` ) era trattato come Caveau bloccato, rendendo irraggiungibile il ramo di eliminazione delle risorse corrotte nel Bunker.

- 🧬🗄️ **Impronta Vincolata a Contesto & Salt su `userCache` (`getHash`, `processAndStore` & `fetch`):** <br> Estesa `getHash` con supporto retrocompatibile alle modalità `'sign'` e `'verify'` legate a `path`, `type`, `date`, `lastMod` e a un salt deterministico derivato dalla `encryptionKey` in RAM (`PANZER_USERCACHE_SALT_V1` con IV fisso dedicato), salvato nell'header `X-PWA-Hash` in scrittura (`processAndStore`) e verificato in lettura/varianti a Caveau sbloccato con fallback a `isValidBlob` a Caveau bloccato e rimozione protetta (`try/catch`) delle risorse manomesse o corrotte.
  - **A cosa serve:** accelera l'erogazione da `userCache` evitando di rieseguire `isValidBlob` a ogni hit a Caveau sbloccato, blocca file alterati/sostituiti o trapiantati su altro path/MIME e mantiene la scansione forense anti-avvelenamento quando il Caveau è bloccato.

- 🔄🛑 **Validazione Anticipata del Limite Core Assets & Ripristino Stato Sync:** <br> Spostato il controllo `MAX_ALLOWED_ASSETS = 500` su `overrideCoreAssets` prima della mutazione dello stato globale (`isSyncing`), evitando che un payload fuori limite lasci `isSyncing = true`, e allineata la propagazione degli errori di caveau bloccato/bloccato-durante-sync (`VAULT_LOCKED_NO_KEY` / `VAULT`) verso il `catch` e il `finally` con emissione di `SYNC_RETRY`.

- 🔑⏳ **Gestione Esplicita Byte Grezzi in `sessionKeyStore`:** <br> Aggiornato `sessionKeyStore.set()` per richiedere esplicitamente `rawBytes` e bonificare con `.fill(0)` sia i buffer temporanei in scrittura che quelli decifrati in lettura (`sessionKeyStore.get()`).

- 💉🔰️ **Hardening `injectSecurityHeaders` su Risposte Vuote/Non Consumabili:** <br> Gestione esplicita delle risposte `204` e `304` (corpo `null`) e guardia su `response.bodyUsed` per evitare eccezioni in fase di riscrittura degli header difensivi.

<br>

### 🪖 NOVITÀ v7.9.47+ (`🧬🗄️ Integrità userCache & Hardening Lettura/Varianti`)
- 🧬🗄️ Introduzione iniziale della verifica d'impronta vincolata a contesto e salt su `userCache` (`getHash` in modalità `'sign'`/`'verify'`, header `X-PWA-Hash` e fallback su `isValidBlob`).

<br>

### 🪖 NOVITÀ v7.9.42+ (`🔐🧬 Fallback Passkey / PIN`)
- 🔐🧬 **Correzioni Flusso Passkey con Fallback su PIN:** <br> Rifinito il flusso Passkey/WebAuthn PRF introdotto nella `v7.9.40+` con ripiego automatico su authenticator esterno o su solo PIN quando la Passkey non è disponibile, non funziona o non supporta PRF, mantenendo invariato il canale IPC (`UNLOCK_PRF` con `fallbackToPin: true` e `REGISTER_PRF`).

<br>

### 🪖 NOVITÀ v7.9.40+ (`🔐🧬 WebAuthn PRF Vault & Hardening`)
- 🔐🧬 **Supporto WebAuthn PRF nel Caveau:** <br> Introdotti i comandi IPC `GET_PRF_CONFIG`, `UNLOCK_PRF` e `REGISTER_PRF` con derivazione KEK tramite `HKDF-SHA256` (`deriveKeyFromPrfBytes`), wrapping dedicato della Master Key (`wrapMasterKeyWithPrf`), verifica canarino e bonifica sistematica di tutti i buffer sensibili in RAM.

- ⏳🔑 **Persistenza Chiave di Sessione con TTL (`sessionKeyStore`):** <br> Rafforzato il salvataggio e il ripristino della chiave di sessione (`SESSION_TTL_MS = 10 min`) in IndexedDB tramite chiave simmetrica dedicata con azzeramento dei buffer grezzi.

- 🛡️🔬 **DNA Check Post-Decrittazione & Bonifica:** <br> Aggiunta la verifica forense sul plaintext decifrato estratto dal Bunker (`VAULT_PLAINTEXT_DNA_CORRUPTED`) e il reset dello stato/sessione nelle routine di emergenza (`Destroy_ALL_Caches`).

<br>

### 🪖 NOVITÀ v7.9.30+ (`🐛 BUG Fix`)
- 🔬🧬 **Bug fix, scansione ( 🪵 Corpo ) modificata per escludere falsi positivi...**

- 🪳🔑 **Creata Key sessione con scadenza 10min, per argirare il riposo del ServiceWorker dopo 30s.**

- 🪳📥 **Bug fix, Sync Download.**

<br>

### 🪖 NOVITÀ v7.9.16+ ( `🪨🔑 PIN Key Wrapping` ) 

- 🔑🎁 **Key Wrapping Nativo con PBKDF2 :** <br> Introduzione del meccanismo di protezione a riposo della Master Key tramite cifratura AES-GCM (256-bit) derivata dai byte del PIN inserito dall'utente ( *100.000 iterazioni PBKDF2* ).

<br>

### 🪖 NOVITÀ v7.9.11+ ( `🪨 Hardening` ) 

- 🧬🔬 **DNA Forensic** `IsvalidBlob` : migliore, bug fix, Hardening, e sbarramenti per decompressione fino a 50mb di PDF.

- 💉🔰️ **Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser, esteso anche alle risorse in cache.**

- 🪳 **Bug fixed generali e minori...**

<br>

### 🪖 NOVITÀ v7.9.9+ ( `🪨 Hardening` )

- 🛡️ **Validazione Forense Estesa al Magazzino (`userCache`) :**
  - Il controllo rigoroso tramite `isValidBlob` è stato esteso simmetricamente anche alle risorse non cifrate estratte dal Magazzino, con eliminazione automatica (`cache.delete`) e rilascio di risposta `404` in caso di file corrotti o manomessi sul disco.

- 🧹 **Bonifica RAM :**
  - Rafforzato l'azzeramento aggressivo con zeri (`fill(0)`) su tutti i buffer binari e sulle copie `.slice()` dedicate alla compatibilità con 🧭 **Safari**, gestito in modo sicuro sia nei flussi di successo che nei blocchi d'errore (`catch`).

- 🧠 **Mitigazione Heap per Stringhe (`TextDecoder`):**
  - Introdotta la nullificazione immediata (`= null`) di tutte le stringhe temporanee generate durante le ispezioni forensi e all'interno dei blocchi `finally`, forzando il rilascio tempestivo dei riferimenti da parte del Garbage Collector di V8.

<br>

### 🪖 NOVITÀ v7.9.8+ (`🪨 Hardening`)

- 🛡️ **Validazione Ingressi IPC rigorosa 🚧 (`validateAndSanitizeAssetPath`):**
  - 🌐 **Same-Origin Check:** Controllo stringente per azzerare qualsiasi rischio di *Server-Side Request Forgery (SSRF)* verso domini esterni.
  - 🛑 **Anti-Path Traversal:** Blocco tassativo e preventivo di sequenze di risalita directory (`../`, `..\`, `\0`).

- 🛑 **Protezione Anti-DoS & Memory Exhaustion:** <br> Introduzione di un tetto massimo rigoroso (`MAX_ALLOWED_ASSETS = 500`) sul numero di risorse accettate dal manifesto e dai core assets.

<br>

### 🪖 NOVITÀ v7.9.7+ (`🐛 BUG Fix`)

- 🪳 **Bug Fixed su Evento Fetch del SW:** <br> Ottimizzazione di *NetWorkFirst*, *SWR (Stale-While-Revalidate)*, *Regolatore di Flusso Polimorfo* e *Universal-Scan*.

- 🖼️🩹 **Gestione Placeholder:** <br> Risolto il comportamento sulle richieste `HEAD` per le risorse immagine (restituisce `404 Error` ❌ invece del placeholder).

- ➕ **🧭 Safari:** <br> Avviato supporto in sperimentazione (escluso il Watchdog Anti-Incognito).

<br>

### 🪖 NOVITÀ v7.9.6+ (`🐛 BUG Fix`)

- 🪳 **Evento Fetch:** <br> Aggiunto calcolo e invio corretto dell'header `Content-Length` nelle risposte servite dal Service Worker.

- 🐺️🐤 **Watchdog di Sicurezza:** <br> Introdotta tolleranza a **3 tentativi** prima di dichiarare compromessa la chiave di cifratura della stiva (`🔑🗄️`).

<br>

### 🪖 NOVITÀ v7.9.5+ (`🐛 BUG Fix`)

- 🚀 **SWR & Reti Degradate:** <br> Strategia migliorata e perfezionamento del *Regolatore di Flusso Polimorfo* per adattarsi dinamicamente alle connessioni instabili.

- 🎯 **Riorganizzazione Fetch:** <br> Ottimizzazione dei flussi *NetworkFirst/SaveBackground*, *SWR* e *CacheFirst (Off-line)*.

<br>

### 🪖 NOVITÀ v7.9+ (`🪨 Hardening contro il Red-Team 🔴`)

- 🔍 **1. Validazione Forense Blob (`isValidBlob`):**
  - 🧹 **SVG & Anti-Polyglot:** Blocco tag ostili (`<script>`, `<iframe>`), event handler inline (`onload=`) e signature di script in immagini raster (`PNG`, `WEBP`, `JPEG`).
  - 📄 **PDF, PAdES & CAdES De-Obfuscated:** Finestra di analisi estesa a **4096 byte** per header e footer (supporto firme digitali e buste `.p7m`), soglia minima a **2 KB**, decodifica esadecimale, strip commenti/spazi, blocco stream compressi (`/flatedecode`, `/lzwdecode`) e isolamento pattern malevoli.
  - 🧠 **RAM Zero-Out:** Bonifica della memoria con `.fill(0)` sui buffer attivi gestita tramite blocchi `finally` sicuri.

- 🧠 **2. Deep Scanner IPC (`universalScanner`):**
  - 🛑 **Cap Nodi & Profilo:** Limite massimo di **999 nodi per albero** e vincolo a **12 livelli** di profondità (*Anti-JSON-Bomb*).
  - 🛡️ **Anti-Path Traversal:** Sanitizzazione e scarto di chiavi e percorsi con risalite directory (`../`, `..\`) o null byte (`\0`).
  - ⚡ **CPU Yielding:** Pausa non-blocking dell'Event Loop ogni 10 nodi per preservare la reattività del thread worker.

- 🔒 **3. Iniezione Security Headers (`injectSecurityHeaders`):** <br> Riscrittura automatica in-flight degli header HTTP (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, `same-origin`) su ogni risposta intercettata.

<br>

### 🪖 NOVITÀ v7.7+ / v7.8+ (`🪨 Hardening Totale`)

- 🔬🧬 **SW Forensics (DNA Check & Binary Validation):** <br> Verifica dei Magic Bytes nei primi 512 byte (*Testa*), controllo terminatore finale via `blob.slice(-5).arrayBuffer()` (*Coda*) e scansione anti-offuscamento del corpo PDF (`/JS`, `/JavaScript`, `/OpenAction`, `/Launch`) con azzeramento memoria (`wipeRAM()`) in caso di fallimento.

<br>

### 🪖 NOVITÀ v7.6+ (`➕ Funzionalità`)

- 🏴‍☠️ **Protocolli Anti-Profiling:** <br> Conversione dei punti di errore in *Black Hole* informatici, sterilizzazione degli stack trace e iniezione di rumore temporale (`💉⏱️`) contro attacchi *side-channel*.

</details>

<br>

<details>
<summary><strong>⚙️📦 Espandi Changelog <br> SDK ( v2.3.9.0 ), SANDBOX VIEWER ( v1.0.3.0 ) & DASHBOARD APP ( v2.4.4.0 )</strong></summary>

<br>

### 📣 NOVITÀ APP v2.4.4.0, SANDBOX VIEWER v1.0.3.0 & SDK v2.3.9.0 (`⏱️🔒 Blocco Background 60s, Refresh Integro, Hardening Visore & Sincronizzazione Sessione`)

- 🔒👁️ **SANDBOX VIEWER v1.0.3.0 (`🛡️ Bonifica Risorse & Isolamento Eventi`):**
  - 🧹 **Bonifica Completa Risorse e Buffer alla Chiusura (`PANZER_CLEAR_VIEWER`):** Rafforzata la pulizia dei contenitori DOM e il rilascio/azzeramento dei riferimenti binari (`Uint8Array.fill(0)`) prima di svuotare la vista del visore.
  
  - 🔒 **Controllo Rigoroso Origine e Nonce:** Mantenuta la verifica stringente su `event.source === window.parent`, `event.origin` e `nonce` di sessione su ogni messaggio (`PANZER_RENDER_VIEWER`, `PANZER_CLEAR_VIEWER`), con segnalazione esplicita di errore (`PANZER_VIEWER_ERR`) in caso di payload non valido.

- 🪳 **APP v2.4.4.0 (`🔒🛡️ Sincronizzazione Stato Caveau, Sblocco, Refresh & Watchdog`):**
  - 🔐 **Gestione Allineata dello Stato Caveau / Blocco & Refresh:** Aggiornato il coordinamento tra stato del caveau, apertura del modale PIN/Passkey e ciclo di vita della sessione all'avvio, al refresh (senza chiusure spurie) e al rientro in primo piano / cambio stato del Service Worker (`controllerchange` / `pageshow` / `visibilitychange`), evitando aperture duplicate o stalli quando il caveau risulta bloccato.
    
  - 🐺 **Allineamento Watchdog Stiva & Risincronizzazione:** Perfezionata la reazione della Dashboard ai controlli di integrità su `PWA_Vault` e `Cache Storage`, mantenendo coerenti i badge di stato, i log e i flussi di ripristino/risincronizzazione.

- 🔑🧬 **SDK v2.3.9.0 (`⏱️🛡️ Background Lock 60s su Chrome Mobile, Refresh Sicuro, Bridge IPC & Fallback PRF`):**
  - ⏱️ **Blocco in Background Dopo 60s su Desktop e Mobile (`_initListeners`, `_handleForegroundResume`, `_lockForBackground`):** Rimossa la chiusura distruttiva su `pagehide` durante i normali refresh; introdotti il timestamp persistente in `localStorage` (`panzer_hidden_at_v1`, `panzer_vault_locked_v1`) e la combinazione `visibilitychange` + `pageshow` + `focus` con guardia anti-duplicato (`_lastResumeHandledAt`) per rilevare il rientro dopo almeno 60 secondi anche quando Chrome mobile congela i timer JS, attivando il blocco già al primo rientro.
    
  - 🔄 **Allineamento Comandi IPC e Stato Caveau:** Aggiornato il bridge di `PanzerVaultManager` per gestire con maggiore precisione gli esiti di `CHECK_VAULT_STATUS`, `SUBMIT_PIN`, `CHANGE_PIN`, `LOCK_VAULT`, `UNLOCK_PRF` e `REGISTER_PRF` senza lasciare stati pendenti o chiavi/buffer non bonificati in caso di errore o annullamento.
    
  - 🧹 **Bonifica Buffer Sensibili nei Percorsi di Errore/Fallback:** Rafforzato l'azzeramento preventivo (`fill(0)`) dei buffer PIN/PRF e dei dati temporanei nei blocchi `finally` e nei percorsi di fallback.

<br>

### 📣 NOVITÀ APP v2.4.3.5 & SDK v2.3.8.3 (`🛡️🔐 Controllo Stato Caveau & Bonifica RAM/PRF`)

- 🔒👁️ NOVITÀ SANDBOX VIEWER v1.0.2.0 (`🚫 Blocco Interazioni`) :
   - 🚫🖱️ **Blocco `contextmenu`, `dragstart`, `selectstart` via `addEventListener`:** <br> Gli attributi inline (`oncontextmenu`, `ondragstart`, `onselectstart`) sul `<body>` del `srcdoc` erano bloccati dalla CSP senza effetto. I listener sono ora registrati dentro il visore.

- 🪳 `app.js` (`🔒👁️ Visore Sandbox Offline`) :

   - 🔒📥 **Script del Visore Letto dal Contesto Principale (`renderAndMountSandbox`):** <br> Con `sandbox="allow-scripts"` l'iframe ha origine opaca e non è controllato dal Service Worker: offline `js/sandbox_viewer.js` non si caricava e non arrivava alcun `PANZER_RENDER_ACK`. Lo script ora viene letto da `app.js` ( *quindi servito dal SW e decifrato dal Bunker* ) e incorporato nel `srcdoc` come `data:` URL, già ammesso da `script-src`. L'iframe resta **opaco**, senza `allow-same-origin` e senza hash CSP da rigenerare.

- 🛡️ **Allineamento Controllo Stato Caveau all'Avvio (`app.js` `v2.4.3.5`):** <br> Introdotta la guardia anti-rientro `vaultCheckRunning` su `initVaultCheck()`, il controllo su `pageshow` (`event.persisted`) e l'ascolto di `controllerchange` sul Service Worker per aprire tempestivamente il modale di setup o sblocco PIN quando non già visibile.

- 🔐🧬 **Hardening & Bonifica Buffer PRF (`SDK.js` `v2.3.8.3`):** <br> Rafforzata la bonifica dei buffer sensibili in `PanzerVaultManager` (`prfOutputCopy`, `challenge`, `userId`, `credIdCopy`, `saltCopy`, `prfCopy`, `pinBytes`, `prfSalt`) nei blocchi `try/finally` e garantito lo zero-out preventivo del `prfBuffer` in `_sendPrfUnlockToSW` in caso di mancata disponibilità del controller o buffer non valido.

<br>

### 📣 NOVITÀ APP v2.4.3.4, SANDBOX VIEWER v1.0.1.0 & SDK v2.3.8.2 (`🧹🛡️ Bonifica DOM Senza innerHTML & Hardening Visore`)

- 🧹 **Eliminazione Completa di `innerHTML` (`app.js` `v2.4.3.4` & `js/sandbox_viewer.js` `v1.0.1.0`):** <br> Sostituiti tutti gli svuotamenti e i montaggi HTML tramite `replaceChildren()` e `DocumentFragment` in `renderStorageTable` (riga vuota e badge di stato cache), `btnClearLog`, `showPinModal` / flusso PRF e nel visore `js/sandbox_viewer.js` (`PANZER_CLEAR_VIEWER`, `PANZER_RENDER_VIEWER` e montaggio pagine PDF).

- 🔒👁️ **Aggiornamento Visore Isolato `js/sandbox_viewer.js` (`v1.0.1.0`):** <br> Allineata la versione del modulo `js/sandbox_viewer.js` con bonifica DOM nativa (`replaceChildren()` / `DocumentFragment`) mantenendo invariati il controllo `nonce`, la verifica `event.source === window.parent`, la sigillatura `channelSealed`, la revoca degli Object URL e la gestione zoom/panning.

- 🪳 **Bug Fix: SDK (`v2.3.8.2`)**

<br>

### 📣 NOVITÀ APP v2.4.3.3 & SANDBOX VIEWER v1.0.0.4 (`🔒👁️ Visore Sandbox CSP, Handshake Nonce, Zoom & Panning`)

- 🔒👁️ **Visore Isolato con `srcdoc` e Modulo `js/sandbox_viewer.js` (`v1.0.0.4`):** <br> Separato il codice del visore nel file esterno `js/sandbox_viewer.js` (incluso in `getDefinedCoreAssets` in `app.js` `v2.4.3.3`) con `iframe` `sandbox="allow-scripts"` senza script inline.

- 🤝📩 **Handshake su `nonce` & Trasferimento `ArrayBuffer`:** <br> Sincronizzazione tramite `PANZER_VIEWER_READY`, `PANZER_RENDER_VIEWER`, `PANZER_RENDER_ACK`, `PANZER_VIEWER_ERR` e `PANZER_CLEAR_VIEWER` con invio di copie `ArrayBuffer` (`.slice(0)` e `pageBlob.arrayBuffer()`).

- 🔭🖐️ **Zoom Stabile (`1.0`–`3.0`) e Panning Desktop/Mobile:** <br> Ripristino pulito al `100%`, trascinamento tramite pointer/touch quando `zoom > 1.0` e soglia minima di `currentZoom` fissata a `1.0` sui pulsanti `+`/`-`.

<br>

### 📣 NOVITÀ SDK v2.3.8.1 & APP v2.4.3.1 (`🔐🧬 WebAuthn PRF & Fallback Multilivello`)

- 🔐🧬 **Sblocco e Registrazione WebAuthn PRF (`SDK v2.3.8.1`):** <br> Aggiunti in `PanzerVaultManager` i metodi `canUsePrf()`, `_getPrfConfigFromSW()`, `_sendPrfUnlockToSW()`, `unlockVaultWithFallback()` e `registerPrfCredential()` con fallback automatico su authenticator esterni (`USB/NFC/QR`), gestione dei casi senza `prf` in creazione, ripiego sicuro sul PIN e bonifica dei buffer in RAM.

- 🎛️ **UI Passkey / Biometria & Gestione Scheda (`APP v2.4.3.1`):** <br> Aggiornato `showPinModal` con la modalità `register-prf`, il pulsante di sblocco rapido via Passkey/Biometria nella schermata `unlock`, il flusso post-setup per associare una Passkey e il controllo del ciclo di vita scheda (`panzer_tab_active` e blocco su `beforeunload`).

<br>

### 📣 NOVITÀ SDK v2.3.8 (`🐛 BUG Fix`)

- 🪳🔑 **Bug fix, gestione chiave di sessione, allineata al SW.**

<br>

### 📣 NOVITÀ SDK v2.3.7 & APP v2.4.2 ( `🔄📊 GUI DashBoard & PanzerVaultManager PIN Integration` )

- 🔏🔒 **PanzerVaultManager & Gestione Sessione PIN ( SDK v2.3.7 ) :** <br> Implementazione del gestore di sicurezza per il timer di inattività a 10 minuti (con auto-lock della RAM), il bridge IPC asincrono e la gestione trasparente del wrapping della chiave basato su PIN (`wrapped_master_key`).

- 🛡️ **Risoluzione Stallo Post-Refresh ( `initVaultCheck` & `app.js` v2.4.2 ) :** <br> Ottimizzazione del controllo dello stato del caveau all'avvio: se il sistema rileva che la stiva è configurata ma bloccata dopo un refresh ( `unlocked: false` ), forza l'apertura immediata del modale di sblocco PIN ( `showPinModal('unlock')` ), eliminando lo stallo indefinito sul log *"In attesa dell'avvio del modulo applicativo PA..."*.

<br>

### 📣 NOVITÀ v2.4.0 (`🔄📊 GUI DashBoard`)

- 🔒 **Visore Sandbox Protetto (`openInSandbox`):** *Fix, apertura immediata del visore con loader di attesa del caricamento del PDF rasterizato.*

<br>

### 📣 NOVITÀ v2.3.8 (`🔄📊 GUI DashBoard & Sandbox`)

- 🔒 **Visore Sandbox Protetto (`openInSandbox`):** <br> Isolamento tramite `iframe` (`sandbox="allow-scripts"`) e zoom universale istantaneo su Blob rasterizzato.

- 💻 **Gestione Sicura RAM (`closeSandbox`):** <br> Controllo `!activeRawBuffer.detached` e sanitizzazione Heap con `Uint8Array.fill(0)` prima del rilascio definitivo.

- ❄️ **Deep Freeze:** <br> Configurazioni e manifesto PA congelati in sola lettura all'avvio.

<br>

### 📣 NOVITÀ v2.3.6 (`🐺🗄️ Watchdog & Hardening`)

- 🛡️ **Watchdog Integrità Stiva Anti-Wipe:** <br> Protezione intelligente contro lo svuotamento imprevisto della memoria, resilienza al riavvio e popup di ripristino guidato con un click.

- 🪨 **Hardening GUI DashBoard (`app.js`):** <br> Aggiornamenti di sicurezza sull'interfaccia.

<br>

### 📣 NOVITÀ v2.3.4 (`🪨 Hardening`)

- 🔒 **Immutabilità Totale (`Object.freeze`):** <br> Sigillatura dei modali di blocco (`incognitoBlocker`, `cacheWipeBlocker`, `purgeSuccessBlocker`), dei Core Assets e del payload IPC (`safePayload`).

- 💻 **Dashboard Client Hardening (`app.js`):** <br> Sanitizzazione input di ricerca (`filterQuery`) da caratteri di controllo ASCII e sostituzione di `innerHTML` con `document.createElement` e `textContent` in `renderStorageTable` per prevenire DOM-based XSS.

<br>

### 🪳 Bug Fix v2.3.3 (`app.js`)

- ⚡ Ottimizzazione delle prestazioni visive di `renderStorageTable()` su dispositivi datati tramite `DocumentFragment`.

<br>

### 📣 NOVITÀ v2.3.2 (`➕🔄 Ciclo di Vita & Modali`)

- ⚡ **Controllo Ciclo di Vita:** <br> Aggiunta opzione `autoInit` nel costruttore e metodo pubblico `destroy()` per la pulizia sicura di timer ed event listener.

- 🧱 **Motore Grafico Modale Unificato (`_renderModalBlocker`):** <br> Gestione centralizzata dei modali e ripristino automatico dello scroll.

- 📚 **JSDoc Completo:** <br> Integrazione di `@typedef`, `@param`, `@returns` per supporto IntelliSense negli IDE.

<br>

### 📣 NOVITÀ v2.3 (`➕🔄 Funzionalità`)

- 🐺🗄️ **Watchdog Integrità Stiva:** <br> Monitoraggio periodico della cache con popup personalizzabile per purga volontaria o involontaria.

- 🕵️‍♂️ **Rilevamento Incognito Selettivo:** <br> Controllo mirato esclusivamente su motori Chromium/Blink.

- 🌐🔄 **Gestione Rete Resiliente:** <br> Badge dinamico On-line/Off-line e auto-risincronizzazione della stiva al ritorno della rete.

- 📌🗄️ **Prefisso Cache Parametrico:** <br> Gestione centralizzata (`PA_PANZER_ENGINE_v`).

<br>

### 📣 NOVITÀ v2.1 (`🐛 BUG Fix`)

- 🔧 Fix generali su `SDK.js`, `ServiceWorker.js`, Sandbox Visore, Sync Stiva Bunker e aggiornamento GUI Dashboard (`app.js`).

</details>
