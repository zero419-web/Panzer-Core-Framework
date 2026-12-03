---
name: "\U0001F41E Bug Report — Panzer-Core-Framework"
about: Segnala un malfunzionamento o un comportamento anomalo su Core, SDK, Sandbox
  Viewer o Demo
title: "[\U0001F41E BUG] "
labels: bug
assignees: zero419-web
type: Bug

---

### 🐞 Descrizione del bug
Descrivi in modo chiaro e sintetico cosa non funziona e quale comportamento ti aspettavi.

### 🔁 Come riprodurre
1. Vai su `...` (es. Demo Live o pagina dell'app)
2. Esegui `...` (es. sblocco PIN/Passkey, sync manifesto, apertura PDF nel Sandbox, passaggio offline/Lie-Fi)
3. Osserva `...`

### 🧩 Perimetro coinvolto
- [ ] ⚙️🪖 Core Engine (`ServiceWorker.js` — es. `v7.9.53+`)
- [ ] 🔑 SDK & Caveau (`SDK.js` — PIN / WebAuthn PRF / auto-lock / sessione)
- [ ] 🖥️ Dashboard / App (`app.js` — sync, watchdog, stato caveau)
- [ ] 🔒👁️ Visore Sandbox (`sandbox_viewer.js` — rendering, zoom/pan, bonifica)
- [ ] 🔬🧬 Forensics / Cache (`isValidBlob`, `userCache`, `PWA_Vault`)

### 🌍 Ambiente di test
* **Browser e versione:** (es. Chrome / Edge / Brave / Safari)
* **Sistema operativo e dispositivo:** (es. Windows 11, Android, iOS — desktop/tablet/mobile)
* **Stato rete / sessione:** (es. Online / Offline / Lie-Fi, Caveau sbloccato/bloccato)

### 📜 Log, errori o dettagli utili
Incolla qui eventuali messaggi di console, codici di errore o note aggiuntive (evitando dati sensibili o chiavi reali).
