# ℹ️ ( EUPL v1.2 ) <br> European Union Public Licence

**🔹 Copyright © 2026 Valentino Aglianò 👤**

---

Concesso in licenza a norma dell’**📜🇪🇺 EUPL v1.2** (**Licenza Pubblica dell’Unione Europea**).

**📜 La presente Licenza** si applica all’**Opera**, fornita alle condizioni qui specificate.  
**Qualsiasi utilizzo dell’Opera che non sia autorizzato dalla presente Licenza o dalle leggi sul diritto d'autore applicabili è espressamente vietato. 🚫**

---

### 📑 Termini e Condizioni
Il testo completo e ufficiale della licenza, **disponibile in tutte le lingue ufficiali dell'Unione Europea**, è consultabile al seguente indirizzo:

👉 [**LINK - LICENSE 📜🇪🇺**](https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12)

---

> [!NOTE]
> ⚖️ **Licenza e Componenti di Terze Parti:**
> 
> - 📜 Il codice sorgente del **⚙️🪖 Framework Core Panzer** (`ServiceWorker.js`), dell'`SDK` (`SDK.js`), del visore isolato (`sandbox_viewer.js`) e della `Dashboard` demo (`index.html`, `app.js`) è rilasciato sotto licenza **🇪🇺 EUPL v1.2**, in coerenza con i principi di riuso del software aperto nella Pubblica Amministrazione (art. 68–69 CAD).
>
> - 📚⛓️ **Librerie esterne incluse:** `pdf_min.js` / `pdf_worker_min.js` (**👥 Autore/i:** `Mozilla Foundation & contributors` — **⚖️ Licenza:** `Apache License 2.0` — https://www.apache.org/licenses/LICENSE-2.0, compatibile con il rilascio complessivo sotto `EUPL v1.2`).

<details>
<summary>🎯 <strong>Perimetro di utilizzo delle librerie PDF esterne.</strong></summary>

* `pdf_min.js` / `pdf_worker_min.js` non sono richiamati in `ServiceWorker.js` né direttamente in `index.html`.

* Vengono usati esclusivamente in `app.js` (inseriti in `getDefinedCoreAssets()` e caricati su richiesta in `openInSandbox()`) per il parsing *client-side* dei PDF e il rendering pagina-per-pagina su `<canvas>` temporaneo prima dell'invio al visore isolato `sandbox_viewer.js`.

</details>

<details>
<summary>👥 <strong>Note per i contributori e opere derivate.</strong></summary>

* 👤 I diritti d'autore sulle modifiche o sulle opere derivate restano dei rispettivi autori 👥.

* 🚨 Resta fermo **l'obbligo di rilasciare l'opera complessiva sotto la medesima licenza (`EUPL v1.2`)**. ⚖️

</details>
