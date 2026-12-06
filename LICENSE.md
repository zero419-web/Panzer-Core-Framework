# ℹ️ ( EUPL v1.2 )
## European Union Public Licence

**🔹 Copyright © 2026 Valentino Aglianò 👤**

---

Concesso in licenza a norma della **📜🇪🇺 EUPL v1.2** (**Licenza Pubblica dell’Unione Europea** — Decisione di esecuzione (UE) 2017/863).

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
> - 📜 Il codice sorgente del **⚙️🪖 Framework Core Panzer** (`ServiceWorker.js`), dell'`SDK` (`SDK.js`), del visore isolato (`sandbox_viewer.js`) e della `Dashboard` demo (`index.html`, `app.js`) è rilasciato sotto licenza **🇪🇺 EUPL v1.2**, in coerenza con i principi sul riuso del software aperto nella Pubblica Amministrazione (`Art. 68–69 CAD`).
>
> - 📚⛓️ **Librerie esterne incluse:** `js/pdf_min.js` / `js/pdf_worker_min.js` sono la build *legacy* di **PDF.js 6.2.108** (`pdfjs-dist`: file `pdf.min.mjs` e `pdf.worker.min.mjs`, rinominati senza modifiche al contenuto). **👥 Autore/i:** `Mozilla Foundation & contributors` — **⚖️ Licenza:** `Apache License 2.0` (`https://www.apache.org/licenses/LICENSE-2.0`), compatibile con il rilascio complessivo sotto `EUPL v1.2`, fermo restando il mantenimento delle note di copyright, della licenza e degli eventuali avvisi originali.
>
> - 🧩 **Risorse di supporto a PDF.js** (cartella `js/pdfjs/`): restano soggette alle rispettive licenze, i cui testi e avvisi originali vanno conservati nella distribuzione insieme ai relativi file.

| Risorsa | Contenuto | Licenza (file di riferimento) |
|---|---|---|
| `js/pdfjs/wasm/jbig2_nowasm_fallback.js` | Decoder JBIG2 | `LICENSE_JBIG2` (PDFium, tipo BSD) e `LICENSE_PDFJS_JBIG2` (Apache 2.0) |
| `js/pdfjs/wasm/openjpeg_nowasm_fallback.js` | Decoder JPEG 2000 | `LICENSE_OPENJPEG` (BSD a 2 clausole) e `LICENSE_PDFJS_OPENJPEG` (tipo BSD, Mozilla) |
| `js/pdfjs/standard_fonts/` (font Foxit) | Font sostitutivi | `LICENSE_FOXIT` (PDFium, tipo BSD) |
| `js/pdfjs/standard_fonts/` (font Liberation) | Font sostitutivi | `LICENSE_LIBERATION` (SIL Open Font License 1.1) |

<details>
<summary>🎯 <strong>Perimetro di utilizzo e isolamento delle librerie PDF esterne.</strong></summary>

* `pdf_min.js` / `pdf_worker_min.js` non sono richiamati in `ServiceWorker.js`, né in `index.html`, né eseguiti nel contesto principale di `app.js`.

* Sono inseriti tra i core asset (`getDefinedCoreAssets()`) per l'archiviazione cifrata e l'operatività offline, mentre il caricamento e l'esecuzione del motore **PDF.js** avvengono esclusivamente all'interno del **Visore Sandbox isolato (`js/sandbox_viewer.js`)** dentro l'`iframe` (`sandbox="allow-scripts"`).

* In questo modo sia il parsing del documento PDF sia il rendering pagina-per-pagina restano confinati nel perimetro isolato del visore (senza esporre il DOM principale di `app.js` al parser PDF), ricevendo i dati binari tramite `postMessage` con verifica di origine e `nonce` e bonificando i buffer (`Uint8Array.fill(0)`) alla chiusura.

* I due decoder in `js/pdfjs/wasm/` sono anch'essi inseriti in `getDefinedCoreAssets()`; le risorse di supporto in `js/pdfjs/` vengono caricate dal visore solo quando il documento PDF lo richiede.

</details>

<details>
<summary>👥 <strong>Note per i contributori, opere derivate e licenze di terze parti.</strong></summary>

* 👤 I diritti d'autore sulle modifiche o sulle opere derivate restano dei rispettivi autori, nel rispetto dei diritti preesistenti.

* 🚨 In caso di distribuzione o comunicazione al pubblico nei termini previsti dalla **EUPL v1.2**, restano fermi gli obblighi e le condizioni della licenza (incluso il regime *copyleft* / di compatibilità previsto dalla EUPL v1.2 per l'Opera e le Opere Derivate). ⚖️

* 📌 Questa sintesi non sostituisce l'obbligo di conservare le note di copyright, i testi di licenza e gli eventuali file `LICENSE_*` o `NOTICE` distribuiti insieme ai componenti di terze parti (inclusi i requisiti della *SIL Open Font License 1.1* per i font).

</details>