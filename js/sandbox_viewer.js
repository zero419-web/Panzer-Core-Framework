/**
 * 🌀🪖 Panzer-Core-Framework — Visore Isolato per Documenti PA (js/sandbox_viewer.js)
 *
 * v1.6.4.0 — synthetic raster boost (SVG/testo/PDF zone piatte + ancore centro/angoli)
 *
 * 🛡️ Modulo client zero-dipendenze eseguito all'interno di un contenitore <iframe>
 * isolato (sandbox="allow-scripts", origine opaca) per la visualizzazione in sola
 * lettura di atti, immagini e documenti convertiti in memoria locale.
 *
 * 🔐 Controlli di sicurezza e continuità operativa:
 * - 🔌 Canale dati dedicato tramite MessageChannel autenticato con nonce monouso.
 * - 🧩 Modalità PDF ibrida: fino a 5 pagine iniziali subito in vista, montaggio/smontaggio
 *   dinamico durante lo scroll con compensazione anti-salto e buffer completi in RAM.
 * - 💓 Segnalazione di attività (PANZER_ACTIVITY) con throttle, per i timer d'inattività del contesto principale.
 * - 🤝 Verifica della sorgente (event.source === window.parent) e sigillatura del
 *   canale alla chiusura/bonifica (PANZER_CLEAR_VIEWER).
 * - 🛑 Validazione stringente di comandi, fattori di zoom e tipologie MIME.
 * - 🧹 Gestione locale di Object URL temporanei con revoca esplicita su smontaggio, errore o bonifica.
 * - 📡 Notifica di prontezza (PANZER_VIEWER_READY), riscontro di montaggio
 *   (PANZER_RENDER_ACK) e segnalazione anomalie (PANZER_VIEWER_ERR).
 * - 🫆 Impronta deterministica dispositivo/profilo in RAM, watermark forense strategico a blocchi 64x64
 *   (carico compatto 32 byte + CRC32) a basso impatto RAM (~1.0%–2.05%) e
 *   kill-switch anti-tampering del DOM tramite MutationObserver.
 * - 🖼️ Watermark forense pixel obbligatorio su ogni asset visuale: immagini raster, SVG
 *   (rasterizzate), pagine PDF e contenuti testuali (JSON/JS/testo/XML renderizzati su canvas).
 */
(function () {
    'use strict';

    /**
     * 🏛️ Codice identificativo dell'ente incluso nel carico forense protetto da ECC e CRC32.
     * Lunghezza massima consentita: fino a 8 byte in codifica UTF-8 (`PANZER_PA_MAX_BYTES`).
     * Valori più lunghi vengono troncati automaticamente al limite di `PANZER_PA_MAX_BYTES` byte.
     */
    const PANZER_PA_ID = Object.freeze('PA (SR)'); // 7 byte

    // 🧬 Formato del carico forense (DEVE restare identico nell'estrattore HTML).
    // Un blocco 64x64 contiene 16x16 = 256 sotto-celle => 256 bit = 32 byte di capacità.
    //   byte 0       : [OS(4 bit) | Touch(1 bit) | versione(3 bit) = 3]
    //   byte 1       : core logici (0 = n/d)
    //   byte 2..5    : DEV-ID (4 byte)
    //   byte 6..8    : SID (3 byte)
    //   byte 9..12   : data/ora (secondi dal 2020-01-01, 4 byte)
    //   byte 13      : lunghezza in byte del codice identificativo ente (0..PANZER_PA_MAX_BYTES)
    //   byte 14..21  : codice identificativo ente codificato UTF-8 (fino a PANZER_PA_MAX_BYTES = 8 byte)
    //   byte 22..27  : parità ECC su byte (6 byte, correzione fino a 3 byte sui byte 0..21)
    //   byte 28..31  : CRC32 (big-endian) dei byte 0..27
    const PANZER_BLOCK_SIZE = 64;
    const PANZER_SUB_SIZE = 4;
    const PANZER_SYNC_SEED = 20261207;
    const PANZER_PAYLOAD_BYTES = 32;
    const PANZER_PAYLOAD_BITS = PANZER_PAYLOAD_BYTES * 8; // 256
    const PANZER_FORMAT_VERSION = 3;
    const PANZER_TS_OFFSET = 9;
    const PANZER_TS_BYTES = 4;
    const PANZER_PA_LEN_OFFSET = PANZER_TS_OFFSET + PANZER_TS_BYTES; // 13
    const PANZER_PA_OFFSET = PANZER_PA_LEN_OFFSET + 1; // 14
    const PANZER_PA_MAX_BYTES = 8;
    const PANZER_ECC_PARITY_BYTES = 6;
    const PANZER_CRC_BYTES = 4;
    const PANZER_OS_LABELS = ['OS', 'Android', 'iOS', 'Win', 'Mac', 'ChromeOS', 'Linux'];

    /**
     * 🧮 Campo di Galois GF(2^8) con polinomio primitivo 0x11D (x^8 + x^4 + x^3 + x^2 + 1)
     * e codifica Reed-Solomon RS(28, 22) su 22 byte di messaggio + 6 byte di parità.
     */
    const GF_EXP = new Uint8Array(512);
    const GF_LOG = new Uint8Array(256);
    (() => {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            GF_EXP[i] = x;
            GF_LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11D;
        }
        for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
    })();

    /**
     * ✖️ Moltiplica due elementi in GF(2^8).
     * @param {number} a - Primo operando (0..255).
     * @param {number} b - Secondo operando (0..255).
     * @returns {number} Prodotto in GF(2^8).
     */
    const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];

    /**
     * ➗ Divide due elementi in GF(2^8) con `b !== 0`.
     * @param {number} a - Dividendo (0..255).
     * @param {number} b - Divisore non nullo (1..255).
     * @returns {number} Quoziente in GF(2^8).
     */
    const gfDiv = (a, b) => {
        if (b === 0) throw new Error('GF_DIV_ZERO');
        if (a === 0) return 0;
        return GF_EXP[(GF_LOG[a] - GF_LOG[b] + 255) % 255];
    };

    /**
     * 🔋 Eleva un elemento di GF(2^8) a potenza intera non negativa.
     * @param {number} a - Base in GF(2^8).
     * @param {number} p - Esponente intero >= 0.
     * @returns {number} Potenza in GF(2^8).
     */
    const gfPow = (a, p) => (p === 0) ? 1 : ((a === 0) ? 0 : GF_EXP[(GF_LOG[a] * p) % 255]);

    /**
     * 🧩 Coefficienti del polinomio generatore RS per 6 simboli di parità.
     */
    const RS_GEN = (() => {
        let poly = [1];
        for (let i = 0; i < 6; i++) {
            const root = GF_EXP[i];
            const next = new Array(poly.length + 1).fill(0);
            for (let j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], root);
            }
            poly = next;
        }
        return Uint8Array.from(poly.slice(1));
    })();

    /**
     * 🛡️ Calcola i 6 byte di parità ECC sui 22 byte iniziali (byte 0..21) del carico forense.
     * @param {Uint8Array} msg22 - Buffer dei byte 0..21 del payload.
     * @returns {Uint8Array} Buffer a 6 byte con la parità ECC.
     */
    const computeEccParity6 = (msg22) => {
        const parity = new Uint8Array(6);
        for (let i = 0; i < msg22.length; i++) {
            const factor = msg22[i] ^ parity[0];
            for (let j = 0; j < 5; j++) {
                parity[j] = parity[j + 1] ^ gfMul(factor, RS_GEN[j + 1]);
            }
            parity[5] = gfMul(factor, RS_GEN[0]);
        }
        return parity;
    };

    /**
     * 🏛️ Risolve in modo sicuro il codice identificativo dell'ente configurato nel visore.
     * @returns {string} Codice identificativo dell'ente da includere nel carico protetto da ECC e CRC32.
     */
    const resolvePaId = () => {
        if (typeof PANZER_PA_ID === 'string') return PANZER_PA_ID;
        if (PANZER_PA_ID && typeof PANZER_PA_ID === 'object' && typeof PANZER_PA_ID.id === 'string') {
            return PANZER_PA_ID.id;
        }
        return '';
    };

    /**
     * ⚖️ Normalizza la fascia RAM in Bassa / Media / Alta / na per allineare i profili.
     * @param {*} rawVal - Valore grezzo di RAM (GB o etichetta).
     * @returns {string} Fascia normalizzata (`Bassa`, `Media`, `Alta` o `na`).
     */
    const normalizeRamTier = (rawVal) => {
        const v = String(rawVal ?? '').trim().toLowerCase();
        if (v === 'bassa' || v === 'low') return 'Bassa';
        if (v === 'media' || v === 'medium' || v === 'med') return 'Media';
        if (v === 'alta' || v === 'high') return 'Alta';
        if (v === 'na' || v === '') return 'na';
        const num = Number(v);
        if (Number.isFinite(num)) {
            if (num <= 4) return 'Bassa';
            if (num <= 12) return 'Media';
            return 'Alta';
        }
        return String(rawVal).trim();
    };

    /**
     * 🧮 Deriva un DEV-ID a 8 hex da un PIN Break-Glass e dai parametri del profilo postazione.
     * @param {string} pinStr - PIN Break-Glass.
     * @param {Object} [profile={}] - Parametri postazione allineati con l'Audit Forense.
     * @returns {Promise<string>} DEV-ID esadecimale maiuscolo (8 caratteri).
     */
    const deriveProfileDevIdFromPin = async (pinStr, profile = {}) => {
        const enc = new TextEncoder();
        const pinBytes = enc.encode(String(pinStr || ''));
        const domainBytes = enc.encode('PANZER_PA_FORENSIC_WATERMARK_HMAC_V1');
        let sigRaw = null, anchorBytes = null, hwBytes = null, hashRaw = null, devBytes = null;
        try {
            const key = await crypto.subtle.importKey('raw', domainBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
            sigRaw = await crypto.subtle.sign('HMAC', key, pinBytes);
            anchorBytes = new Uint8Array(sigRaw, 0, 8);
            const anchorHex = Array.from(anchorBytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
            const payload = [
                anchorHex,
                String(profile.cores ?? 'na'),
                normalizeRamTier(profile.ram ?? 'na'),
                String(profile.touch ?? 0),
                String(profile.screen ?? '0x0'),
                String(profile.depth ?? 'na'),
                String(profile.platform ?? 'OS'),
                String(profile.tz ?? 'UTC')
            ].join('|');
            hwBytes = enc.encode(payload);
            hashRaw = await crypto.subtle.digest('SHA-256', hwBytes);
            devBytes = new Uint8Array(hashRaw, 0, 4);
            return Array.from(devBytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
        } finally {
            pinBytes.fill(0);
            domainBytes.fill(0);
            if (anchorBytes) anchorBytes.fill(0);
            if (hwBytes) hwBytes.fill(0);
            if (devBytes) devBytes.fill(0);
            if (sigRaw) try { new Uint8Array(sigRaw).fill(0); } catch (_) {}
            if (hashRaw) try { new Uint8Array(hashRaw).fill(0); } catch (_) {}
        }
    };

    // 🚫 Blocco menu contestuale, trascinamento e selezione (gli attributi inline sul body sono bloccati dalla CSP).
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('dragstart', (e) => e.preventDefault());
    document.addEventListener('selectstart', (e) => e.preventDefault());

    // 🔑 Estrazione e normalizzazione del token di sessione (nonce) associato all'istanza del visore.
    const scriptEl = document.currentScript;
    const rawNonceAttr = scriptEl && scriptEl.dataset ? scriptEl.dataset.panzerNonce : '';
    let EXPECTED_NONCE = '';

    if (typeof rawNonceAttr === 'string' && rawNonceAttr.length > 0) {
        try {
            const parsed = JSON.parse(rawNonceAttr);
            EXPECTED_NONCE = typeof parsed === 'string' ? parsed : rawNonceAttr;
        } catch (_) {
            EXPECTED_NONCE = rawNonceAttr;
        }
    }

    // 📦 Stato interno del contesto isolato, porta MessageChannel e riferimenti temporanei alle risorse locali.
    let channelSealed = false;
    let activePort = null;
    const root = document.getElementById('panzer-viewer-root');
    const scroller = document.scrollingElement || document.documentElement;
    let currentUrls = [];
    let currentZoomVal = 1.0;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let startScrollLeft = 0;
    let startScrollTop = 0;

    // 🛡️ Flag interno per distinguere mutazioni DOM legittime da manomissioni esterne.
    let isTrustedMutation = false;
    let domTamperObserver = null;

    // 🫆 Notifica singola del DEV-ID attivo verso la telemetria del contesto principale.
    let devIdNotified = false;

    // 📚 Stato per il rendering PDF ibrido (buffer completi in RAM + finestra attiva anti-salto).
    const INITIAL_PDF_PAGES = 5;
    const PDF_WINDOW_RADIUS = 2; // 📐 Finestra attiva di ~5 pagine (idx - 2 .. idx + 2)
    let pdfState = null;
    let pdfScrollRaf = null;
    let pdfScrollListenerAttached = false;

    /**
     * 🛡️ Esegue una mutazione DOM marcandola temporaneamente come affidabile per il kill-switch anti-tampering.
     * @param {Function} fn - Callback che esegue l'aggiornamento legittimo del DOM.
     * @returns {*} Valore restituito da `fn`.
     */
    const runTrustedDomMutation = (fn) => {
        const prevTrusted = isTrustedMutation;
        isTrustedMutation = true;
        try {
            return fn();
        } finally {
            // ⏳ Ripristina il flag al termine del microtask corrente per coprire eventuali mutazioni sincrone/collegate.
            queueMicrotask(() => {
                isTrustedMutation = prevTrusted;
            });
        }
    };

    /**
     * 🛑 Verifica che il valore di zoom rientri nei limiti consentiti.
     * @param {*} z - Fattore di zoom da validare.
     * @returns {boolean} `true` se valido.
     */
    const isValidZoom = (z) => typeof z === 'number' && Number.isFinite(z) && z >= 0.5 && z <= 3.0;

    /**
     * 🛑 Verifica sintatticamente la validità di una stringa MIME type.
     * @param {*} m - Stringa MIME da validare.
     * @returns {boolean} `true` se conforme al formato atteso.
     */
    const isValidMime = (m) =>
        typeof m === 'string' &&
        m.length > 0 &&
        m.length <= 100 &&
        /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(m.split(';')[0].trim());

    /**
     * 📝 Riconosce MIME di contenuti testuali da renderizzare su canvas + watermark forense.
     * @param {string} mime - MIME già normalizzato (minuscolo, senza parametri).
     * @returns {boolean}
     */
    const isTextLikeMime = (mime) => {
        if (typeof mime !== 'string' || !mime) return false;
        if (mime.startsWith('text/')) return true;
        return (
            mime === 'application/json' ||
            mime === 'application/ld+json' ||
            mime === 'application/javascript' ||
            mime === 'text/javascript' ||
            mime === 'application/xml' ||
            mime === 'text/xml' ||
            mime === 'application/xhtml+xml' ||
            mime === 'application/sql' ||
            mime === 'application/x-sh' ||
            mime === 'application/x-javascript'
        );
    };

    /**
     * 🛑 Normalizza in modo sicuro `deviceSalt` (stringa hex o oggetto `{ pin, profile }`).
     * @param {*} rawSalt - Valore ricevuto dal comando del parent.
     * @returns {string|Object} Valore sicuro per `bakeForensicWatermark`.
     */
    const normalizeDeviceSalt = (rawSalt) => {
        if (typeof rawSalt === 'string') return rawSalt;
        if (rawSalt && typeof rawSalt === 'object' && !Array.isArray(rawSalt) && typeof rawSalt.pin === 'string') {
            return {
                pin: rawSalt.pin,
                profile: (rawSalt.profile && typeof rawSalt.profile === 'object' && !Array.isArray(rawSalt.profile))
                    ? rawSalt.profile
                    : {}
            };
        }
        return '';
    };

    /**
     * 📤 Invia un messaggio autenticato con nonce verso il parent su MessageChannel o window.parent.
     * @param {Object} msg - Oggetto messaggio da inviare.
     * @returns {void}
     */
    const postUpstream = (msg) => {
        if (channelSealed || !EXPECTED_NONCE) return;
        const payload = { ...msg, nonce: EXPECTED_NONCE };
        try {
            if (activePort) {
                activePort.postMessage(payload);
                return;
            }
        } catch (_) {}
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage(payload, '*');
            }
        } catch (_) {}
    };

    /**
     * 🧹 Revoca un singolo Object URL e lo rimuove dall'elenco tracciato.
     * @param {string} url - Object URL da revocare.
     * @returns {void}
     */
    const revokeSingleUrl = (url) => {
        if (!url) return;
        try {
            URL.revokeObjectURL(url);
        } catch (_) {}
        const idx = currentUrls.indexOf(url);
        if (idx !== -1) currentUrls.splice(idx, 1);
    };

    /**
     * 🧹 Revoca tutti gli Object URL creati nel contesto del visore per rilasciare le risorse locali.
     * @returns {void}
     */
    const revokeLocalUrls = () => {
        for (let i = 0; i < currentUrls.length; i++) {
            try {
                URL.revokeObjectURL(currentUrls[i]);
            } catch (_) {}
        }
        currentUrls = [];
    };

    /**
     * 🧠 Costruisce una sintesi leggibile di OS/form-factor e core hardware.
     * @param {string} ua - User agent del browser.
     * @param {string} platform - Piattaforma riportata dal navigator.
     * @param {number} touchPoints - Numero massimo di touch points.
     * @param {number|string} cores - Numero di core logici.
     * @returns {string} Sintesi compatta (es. `Android Touch 8c` o `Win Desktop 12c`).
     */
    const buildHardwareSummary = (ua, platform, touchPoints, cores) => {
        const u = (ua || '').toLowerCase();
        const p = (platform || '').toLowerCase();
        const coreLabel = typeof cores === 'number' && cores > 0 ? `${cores}c` : 'na-c';

        let osLabel = 'OS';
        if (u.includes('android') || p.includes('android')) {
            osLabel = 'Android';
        } else if (u.includes('iphone') || u.includes('ipad') || u.includes('ipod') || p.includes('iphone') || p.includes('ipad')) {
            osLabel = 'iOS';
        } else if (u.includes('win') || p.includes('win')) {
            osLabel = 'Win';
        } else if (u.includes('mac') || p.includes('mac')) {
            osLabel = 'Mac';
        } else if (u.includes('cros')) {
            osLabel = 'ChromeOS';
        } else if (u.includes('linux') || p.includes('linux')) {
            osLabel = 'Linux';
        }

        const isTouch = touchPoints > 0 || u.includes('mobile') || u.includes('tablet');
        const formFactor = isTouch ? 'Touch' : 'Desktop';

        return `${osLabel} ${formFactor} ${coreLabel}`;
    };

    /**
     * 🆔 Ricava un identificativo di sessione a 6 caratteri esadecimali maiuscoli dal nonce attivo.
     * @param {string} nonceValue - Nonce di sessione corrente.
     * @returns {Promise<string>} Stringa esadecimale maiuscola di 6 caratteri.
     */
    const deriveSessionHex6 = async (nonceValue) => {
        const cleanHex = (nonceValue || '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
        if (cleanHex.length >= 6) {
            return cleanHex.slice(0, 6);
        }
        try {
            const bytes = new TextEncoder().encode(nonceValue || 'PANZER-SID');
            const buf = await crypto.subtle.digest('SHA-256', bytes);
            const arr = new Uint8Array(buf);
            let hex = '';
            for (let i = 0; i < 3; i++) {
                hex += arr[i].toString(16).padStart(2, '0');
            }
            return hex.toUpperCase();
        } catch (_) {
            return (cleanHex + '000000').slice(0, 6);
        }
    };

    /**
     * ⌚ Formatta data e ora locale reale come `dd/mm/yyyy HH:mm:ss` (con data e ora reale).
     * @param {Date} [nowDate=new Date()] - Istanza Date da formattare.
     * @returns {string} Timestamp reale formattato.
     */
    const formatLocalTimestamp = (nowDate = new Date()) => {
        const pad2 = (n) => String(n).padStart(2, '0');
        const dd = pad2(nowDate.getDate());
        const mm = pad2(nowDate.getMonth() + 1);
        const yyyy = String(nowDate.getFullYear()).padStart(4, '0');
        const hh = pad2(nowDate.getHours());
        const min = pad2(nowDate.getMinutes());
        const ss = pad2(nowDate.getSeconds());
        return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
    };

    /**
     * ⌚ Codifica data e ora locale reale (`dd/mm/yyyy HH:mm:ss` o `YYYY-MM-DD HH:mm:ss`) in 4 byte (secondi dal 2020-01-01 00:00).
     * @param {string} [dtStr] - Stringa data/ora da codificare.
     * @returns {Uint8Array} Buffer a 4 byte con il timestamp in secondi.
     */
    const encodeTimestampBytes4 = (dtStr) => {
        const raw = (typeof dtStr === 'string' && dtStr.trim()) ? dtStr.trim() : formatLocalTimestamp(new Date());
        const dmy = raw.match(/(\d{2})\/(\d{2})\/(\d{4})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/);
        const ymd = raw.match(/(\d{4})[-:](\d{2})[-:](\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/);
        let secs = 0;
        if (dmy) {
            const da = Number(dmy[1]);
            const mo = Number(dmy[2]) - 1;
            const y = Number(dmy[3]);
            const ho = Number(dmy[4]);
            const mi = Number(dmy[5]);
            const se = Number(dmy[6] || 0);
            const epoch2020 = Date.UTC(2020, 0, 1, 0, 0, 0);
            const target = Date.UTC(y, mo, da, ho, mi, se);
            secs = Math.max(0, Math.min(0xFFFFFFFF, Math.floor((target - epoch2020) / 1000)));
        } else if (ymd) {
            const y = Number(ymd[1]);
            const mo = Number(ymd[2]) - 1;
            const da = Number(ymd[3]);
            const ho = Number(ymd[4]);
            const mi = Number(ymd[5]);
            const se = Number(ymd[6] || 0);
            const epoch2020 = Date.UTC(2020, 0, 1, 0, 0, 0);
            const target = Date.UTC(y, mo, da, ho, mi, se);
            secs = Math.max(0, Math.min(0xFFFFFFFF, Math.floor((target - epoch2020) / 1000)));
        }
        // 🔢 Usa una codifica unsigned pulita anche sul byte più significativo per evitare qualsiasi segno negativo.
        return new Uint8Array([
            Math.floor(secs / 16777216) & 0xFF,
            (secs >>> 16) & 0xFF,
            (secs >>> 8) & 0xFF,
            secs & 0xFF
        ]);
    };

    /**
     * 🧮 CRC32 (IEEE 802.3) sincrono.
     * @param {Uint8Array} bytes - Dati da proteggere.
     * @returns {number} CRC32 a 32 bit senza segno.
     */
    const crc32Bytes = (bytes) => {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
            crc ^= bytes[i];
            for (let k = 0; k < 8; k++) {
                crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
            }
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    };

    /**
     * 📦 Costruisce il carico forense da 32 byte con timestamp in secondi, codice identificativo ente e CRC32 finale.
     * @param {string} devIdHex - DEV-ID a 8 hex.
     * @param {string} sidHex - SID a 6 hex.
     * @param {string} stamp - Data/ora reale (`dd/mm/yyyy HH:mm:ss`).
     * @param {string} summary - Sintesi `<OS> <Touch|Desktop> <N>c`.
     * @param {string} paId - Codice identificativo ente da includere nel carico.
     * @returns {Uint8Array} Carico di 32 byte.
     */
    const buildPayload32 = (devIdHex, sidHex, stamp, summary, paId) => {
        const dev = devIdHex.replace(/[^0-9a-fA-F]/g, '').toUpperCase().padEnd(8, '0').slice(0, 8);
        const sid = sidHex.replace(/[^0-9a-fA-F]/g, '').toUpperCase().padEnd(6, '0').slice(0, 6);
        const parts = String(summary || '').trim().split(/\s+/);
        const osIdx = Math.max(0, PANZER_OS_LABELS.indexOf(parts[0]));
        const touch = parts[1] === 'Touch' ? 1 : 0;
        const coresNum = parseInt(parts[2], 10);
        const cores = Number.isFinite(coresNum) ? Math.max(0, Math.min(255, coresNum)) : 0;

        const rawPaBytes = new TextEncoder().encode(String(paId || '').trim());
        const paBytes = rawPaBytes.subarray(0, Math.min(PANZER_PA_MAX_BYTES, rawPaBytes.length));

        const p = new Uint8Array(PANZER_PAYLOAD_BYTES);
        p[0] = ((osIdx & 0x0F) << 4) | (touch << 3) | (PANZER_FORMAT_VERSION & 0x07);
        p[1] = cores;
        for (let i = 0; i < 4; i++) p[2 + i] = parseInt(dev.substr(i * 2, 2), 16);
        for (let i = 0; i < 3; i++) p[6 + i] = parseInt(sid.substr(i * 2, 2), 16);
        p.set(encodeTimestampBytes4(stamp), PANZER_TS_OFFSET);
        p[PANZER_PA_LEN_OFFSET] = paBytes.length;
        p.set(paBytes, PANZER_PA_OFFSET);
        // 🛡️ Calcolo e inserimento dei 6 byte di parità ECC (byte 22..27) sui byte 0..21.
        const parity6 = computeEccParity6(p.subarray(0, PANZER_PA_OFFSET + PANZER_PA_MAX_BYTES));
        try {
            p.set(parity6, PANZER_PA_OFFSET + PANZER_PA_MAX_BYTES);
        } finally {
            parity6.fill(0);
        }

        const crcOffset = PANZER_PAYLOAD_BYTES - PANZER_CRC_BYTES;
        const crc = crc32Bytes(p.subarray(0, crcOffset));
        // 🔢 Usa una codifica unsigned pulita anche sul byte più significativo per evitare qualsiasi segno negativo.
        p[crcOffset] = Math.floor(crc / 16777216) & 0xFF;
        p[crcOffset + 1] = (crc >>> 16) & 0xFF;
        p[crcOffset + 2] = (crc >>> 8) & 0xFF;
        p[crcOffset + 3] = crc & 0xFF;
        return p;
    };

    /**
     * 🎲 Generatore pseudo-casuale deterministico (Mulberry32) per ordinare le celle interne ai blocchi 64x64.
     * @param {number} seed - Seed intero deterministico.
     * @returns {Function} Funzione che restituisce un float in [0, 1).
     */
    const createDeterministicRng = (seed) => {
        let a = seed >>> 0;
        return () => {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    };

    /**
     * 🧩 Costruisce la matrice 64x64 ripetitiva che codifica il carico da 32 byte (256 bit).
     * @param {string} devIdHex - Identificativo dispositivo a 8 hex.
     * @param {string} sidHex - Identificativo sessione a 6 hex.
     * @param {string} dateTimeStr - Data e ora reale (`dd/mm/yyyy HH:mm:ss`).
     * @param {string} [hwSummaryStr='OS Desktop na-c'] - Sintesi dispositivo/OS/core.
     * @param {string} [paIdStr=''] - Codice identificativo ente da codificare.
     * @returns {Promise<Float32Array>} Buffer 64x64 con valori smussati in [-1, 1].
     */
    const buildRepetitiveBlockPattern64 = async (devIdHex, sidHex, dateTimeStr, hwSummaryStr = 'OS Desktop na-c', paIdStr = '') => {
        const stamp = (typeof dateTimeStr === 'string' && dateTimeStr.trim()) ? dateTimeStr.trim() : formatLocalTimestamp(new Date());
        const summary = (typeof hwSummaryStr === 'string' && hwSummaryStr.trim()) ? hwSummaryStr.trim() : 'OS Desktop na-c';
        const paId = typeof paIdStr === 'string' ? paIdStr : resolvePaId();
        const payload = buildPayload32(devIdHex || '', sidHex || '', stamp, summary, paId);

        const bits = new Float32Array(PANZER_PAYLOAD_BITS);
        let bIdx = 0;
        for (let i = 0; i < payload.length; i++) {
            for (let shift = 7; shift >= 0; shift--) {
                bits[bIdx++] = ((payload[i] >> shift) & 1) === 1 ? 1.0 : -1.0;
            }
        }
        payload.fill(0);

        const nSub = PANZER_BLOCK_SIZE / PANZER_SUB_SIZE; // 16x16 = 256 sub-celle
        const totalSub = nSub * nSub;
        const indices = Array.from({ length: totalSub }, (_, k) => k);
        const rng = createDeterministicRng(PANZER_SYNC_SEED);
        for (let i = totalSub - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = indices[i];
            indices[i] = indices[j];
            indices[j] = tmp;
        }

        const subGrid = new Float32Array(totalSub);
        for (let cellIdx = 0; cellIdx < totalSub; cellIdx++) {
            subGrid[cellIdx] = bits[indices[cellIdx] % PANZER_PAYLOAD_BITS];
        }
        bits.fill(0);

        // 🌊 Peso a campana morbido all'interno di ciascuna sotto-cella 4x4 (identico nell'estrattore).
        const bell1D = [0.35, 0.90, 0.90, 0.35];
        const block64 = new Float32Array(PANZER_BLOCK_SIZE * PANZER_BLOCK_SIZE);
        for (let y = 0; y < PANZER_BLOCK_SIZE; y++) {
            const sr = Math.floor(y / PANZER_SUB_SIZE);
            const fy = bell1D[y % PANZER_SUB_SIZE];
            for (let x = 0; x < PANZER_BLOCK_SIZE; x++) {
                const sc = Math.floor(x / PANZER_SUB_SIZE);
                const fx = bell1D[x % PANZER_SUB_SIZE];
                block64[y * PANZER_BLOCK_SIZE + x] = subGrid[sr * nSub + sc] * fy * fx;
            }
        }
        subGrid.fill(0);
        return block64;
    };

    /**
     * 🎯 Calcola il peso strategico di un blocco 64x64 a basso costo computazionale:
     * privilegia le aree con testo/bordi/dettagli (gradiente/varianza) e la fascia centrale
     * resistente ai ritagli perimetrali, riducendo l'intensità su aree piatte o estreme.
     * @param {number} meanLum - Luminanza media del blocco.
     * @param {number} stdDev - Deviazione standard locale.
     * @param {number} meanGrad - Gradiente medio locale.
     * @param {number} bx - Coordinata X del blocco.
     * @param {number} by - Coordinata Y del blocco.
     * @param {number} w - Larghezza totale in pixel.
     * @param {number} h - Altezza totale in pixel.
     * @returns {{ pct: number, bias: number }} Percentuale d'ampiezza e bias di polarità.
     */
    /**
     * 🎚️ Parametri di ampiezza/bias per blocco 64×64.
     * - mode `photo`: foto/raster naturali (discreto, come prima).
     * - mode `synthetic`: SVG rasterizzato, testo/XML, PDF, fallback — zone piatte e angoli
     *   leggermente più marcati così il pattern resta recuperabile senza diventare evidente.
     * @param {number} meanLum
     * @param {number} stdDev
     * @param {number} meanGrad
     * @param {number} bx
     * @param {number} by
     * @param {number} w
     * @param {number} h
     * @param {'photo'|'synthetic'} [mode='photo']
     * @returns {{ pct: number, bias: number }}
     */
    const resolveStrategicTileParams = (meanLum, stdDev, meanGrad, bx, by, w, h, mode = 'photo') => {
        const synthetic = mode === 'synthetic';
        const cx = (bx + PANZER_BLOCK_SIZE * 0.5) / Math.max(1, w);
        const cy = (by + PANZER_BLOCK_SIZE * 0.5) / Math.max(1, h);
        const distFromCenter = Math.hypot(cx - 0.5, cy - 0.5); // ~0 al centro, ~0.707 agli angoli

        // 📍 Ancore di recupero: centro sempre un filo più forte; in synthetic anche gli angoli.
        let posBoost;
        if (distFromCenter < 0.32) {
            posBoost = synthetic ? 1.14 : 1.08; // nucleo centrale
        } else if (distFromCenter > 0.58) {
            posBoost = synthetic ? 1.11 : 0.95; // angoli (utili su crop / foto schermo)
        } else {
            posBoost = synthetic ? 1.05 : 1.02;
        }

        let pct;
        if (synthetic) {
            // 🧩 Contenuti rasterizzati (SVG a tinte piatte, canvas testo, pagine PDF…):
            // le zone piatte prima erano le più deboli (~1.05%) — proprio dove SVG blu/oro falliscono.
            if (meanGrad < 5.0 || stdDev < 7.0) {
                pct = 0.0195; // piatto: ~2.0% base
            } else if (meanGrad >= 13.5 || stdDev >= 28.0) {
                pct = 0.0225; // testo/bordi
            } else {
                pct = 0.0205;
            }
            pct = Math.max(0.015, Math.min(0.027, pct * posBoost));
        } else {
            // 📷 Foto / raster fotografici: profilo discreto originale
            pct = 0.0155;
            if (meanGrad < 5.0 || stdDev < 7.0) {
                pct = 0.0105;
            } else if (meanGrad >= 13.5 || stdDev >= 28.0) {
                pct = 0.020;
            }
            pct = Math.max(0.010, Math.min(0.0205, pct * posBoost));
        }

        let bias = 0;
        if (meanLum >= 244) {
            // ⬜ Quasi-bianco: riduci ampiezza e spingi verso il basso per non saturare
            pct *= synthetic ? 0.78 : 0.68;
            bias = synthetic ? -0.18 : -0.22;
        } else if (meanLum <= 14) {
            // ⬛ Quasi-nero: riduci e spingi verso l'alto
            pct *= synthetic ? 0.78 : 0.68;
            bias = synthetic ? 0.18 : 0.22;
        }

        return { pct, bias };
    };

    /**
     * 💧 Imprime la struttura strategica a blocchi ripetitivi 64x64 con impatto RAM minimo (`O(1)` di buffer extra)
     * e campionamento veloce per blocco, mitigando l'impatto su zone piane o estreme (0 / 255).
     * Utilizza direttamente il DEV-ID forense deterministico (4 byte / 8 caratteri hex) calcolato al setup
     * dalla pagina padre, combinandolo con la sintesi hardware leggera (OS, form-factor, core), SID, timestamp ed Ente.
     *
     * @param {HTMLCanvasElement} canvas - 🖼️ Canvas di destinazione su cui imprimere il watermark.
     * @param {boolean} [_isImageAsset=false] - 📄 Indica se l'asset sorgente è un'immagine statica.
     * @param {string|Object} [deviceSalt=''] - 🆔 DEV-ID forense deterministico (8 caratteri hex / 4 byte) o `{ pin, profile }`.
     * @returns {Promise<void>}
     */
    const bakeForensicWatermark = async (canvas, _isImageAsset = false, deviceSalt = '') => {
        if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        // 🆔 Normalizza il DEV-ID forense deterministico (4 byte / 8 char hex) o lo deriva da { pin, profile }
        let rawDevId = '';
        if (deviceSalt && typeof deviceSalt === 'object' && typeof deviceSalt.pin === 'string') {
            rawDevId = await deriveProfileDevIdFromPin(deviceSalt.pin, deviceSalt.profile || {});
        } else if (typeof deviceSalt === 'string') {
            rawDevId = deviceSalt;
        }
        const cleanDevId = rawDevId
            .replace(/[^0-9a-fA-F]/g, '')
            .toUpperCase()
            .padEnd(8, '0')
            .slice(0, 8);

        // 📡 Notifica una sola volta il DEV-ID attivo alla telemetria della Dashboard
        if (!devIdNotified && cleanDevId && cleanDevId !== '00000000') {
            devIdNotified = true;
            postUpstream({ type: 'PANZER_DEV_ID', devId: cleanDevId });
        }

        // 🧠 Rilevamento sintetico leggero di OS, modalità Touch/Desktop e core logici per il carico forense
        const hwConcurrency = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 'na';
        const maxTouchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
        const summary = buildHardwareSummary(navigator.userAgent || '', navigator.platform || '', maxTouchPoints, hwConcurrency);

        const sidHex = await deriveSessionHex6(EXPECTED_NONCE);
        const stamp = formatLocalTimestamp(new Date());
        const paId = resolvePaId();
        const block64 = await buildRepetitiveBlockPattern64(cleanDevId, sidHex, stamp, summary, paId);

        const w = canvas.width;
        const h = canvas.height;
        const imgData = ctx.getImageData(0, 0, w, h);
        const px = imgData.data;

        try {
            for (let by = 0; by < h; by += PANZER_BLOCK_SIZE) {
                const bh = Math.min(PANZER_BLOCK_SIZE, h - by);
                for (let bx = 0; bx < w; bx += PANZER_BLOCK_SIZE) {
                    const bw = Math.min(PANZER_BLOCK_SIZE, w - bx);

                    // 🔍 Campionamento rapido a passo 4 px nel blocco 64x64 per stimare luminanza, varianza e gradiente.
                    let lumSum = 0;
                    let lumSqSum = 0;
                    let gradSum = 0;
                    let sampleCount = 0;
                    let gradCount = 0;

                    for (let dy = 0; dy < bh; dy += 4) {
                        const rowOffset = (by + dy) * w;
                        for (let dx = 0; dx < bw; dx += 4) {
                            const idx = (rowOffset + bx + dx) * 4;
                            const lum = 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
                            lumSum += lum;
                            lumSqSum += lum * lum;
                            sampleCount++;

                            const stepX = (dx + 4 < bw) ? 4 : (bw - 1 - dx);
                            const stepY = (dy + 4 < bh) ? 4 : (bh - 1 - dy);
                            if (stepX > 0 && stepY > 0) {
                                const rIdx = (rowOffset + bx + dx + stepX) * 4;
                                const dIdx = ((by + dy + stepY) * w + bx + dx) * 4;
                                const lumR = 0.299 * px[rIdx] + 0.587 * px[rIdx + 1] + 0.114 * px[rIdx + 2];
                                const lumD = 0.299 * px[dIdx] + 0.587 * px[dIdx + 1] + 0.114 * px[dIdx + 2];
                                gradSum += Math.abs(lumR - lum) + Math.abs(lumD - lum);
                                gradCount++;
                            }
                        }
                    }

                    const meanLum = sampleCount > 0 ? (lumSum / sampleCount) : 128;
                    const variance = sampleCount > 0 ? Math.max(0, (lumSqSum / sampleCount) - (meanLum * meanLum)) : 0;
                    const stdDev = Math.sqrt(variance);
                    const meanGrad = gradCount > 0 ? (gradSum / gradCount) : 0;

                    const tileMode = _isImageAsset ? 'photo' : 'synthetic';
                    const { pct, bias } = resolveStrategicTileParams(meanLum, stdDev, meanGrad, bx, by, w, h, tileMode);
                    const blockAmp = 255.0 * pct;

                    for (let dy = 0; dy < bh; dy++) {
                        const rowOffset = (by + dy) * w;
                        const bRow = dy * PANZER_BLOCK_SIZE;
                        for (let dx = 0; dx < bw; dx++) {
                            const cellVal = block64[bRow + dx];
                            const modSignal = Math.max(-1, Math.min(1, cellVal + bias));
                            const delta = modSignal * blockAmp;
                            const pIdx = (rowOffset + bx + dx) * 4;

                            // 🎨 Applica il delta morbido sui canali RGB mantenendo alpha invariato.
                            const r = px[pIdx] + delta;
                            const g = px[pIdx + 1] + delta;
                            const b = px[pIdx + 2] + delta;
                            px[pIdx] = r < 0 ? 0 : (r > 255 ? 255 : r);
                            px[pIdx + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
                            px[pIdx + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
                        }
                    }
                }
            }

            runTrustedDomMutation(() => {
                ctx.putImageData(imgData, 0, 0);
            });
        } finally {
            // 🧹 Bonifica immediata del pattern 64x64 dalla RAM
            block64.fill(0);
        }
    };

    /**
     * 🖼️🛡️ Decodifica un buffer immagine, applica il watermark forense con il sale del profilo e restituisce il Blob.
     *
     * @param {ArrayBuffer} arrayBuffer - Buffer binario dell'immagine.
     * @param {string} mimeType - Tipo MIME dell'immagine.
     * @param {string|Object} [deviceSalt=''] - Sale univoco del profilo browser o `{ pin, profile }`.
     * @returns {Promise<Blob>} Blob immagine marchiato.
     */
    const bakeImageBufferWithWatermark = async (arrayBuffer, mimeType, deviceSalt = '') => {
        const srcBlob = new Blob([arrayBuffer], { type: mimeType });
        const srcUrl = URL.createObjectURL(srcBlob);
        const canvas = document.createElement('canvas');

        try {
            const imgEl = await new Promise((resolve, reject) => {
                const probeImg = new Image();
                probeImg.decoding = 'async';
                probeImg.onload = () => resolve(probeImg);
                probeImg.onerror = () => reject(new Error('ImageDecodeError'));
                probeImg.src = srcUrl;
            });

            const width = imgEl.naturalWidth || imgEl.width;
            const height = imgEl.naturalHeight || imgEl.height;
            if (!width || !height) {
                throw new Error('InvalidImageDimensions');
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) {
                throw new Error('Canvas2DUnavailable');
            }

            ctx.drawImage(imgEl, 0, 0, width, height);
            // 🧬 SVG e formati vettoriali rasterizzati → profilo synthetic (zone piatte più leggibili).
            // Foto/raster fotografici → profilo photo (discreto).
            const mimeLow = String(mimeType || '').toLowerCase();
            const isSyntheticRaster = mimeLow.includes('svg') || mimeLow.includes('xml');
            await bakeForensicWatermark(canvas, !isSyntheticRaster, deviceSalt);

            const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            if (!pngBlob) {
                throw new Error('PngEncodeError');
            }
            return pngBlob;
        } finally {
            // 🧹 Revoca dell'URL temporaneo e azzeramento immediato del canvas off-screen.
            revokeSingleUrl(srcUrl);
            canvas.width = 0;
            canvas.height = 0;
        }
    };

    /**
     * 📝🛡️ Renderizza un buffer testuale su canvas, applica il watermark forense strategico 64x64
     * e restituisce un Blob PNG marchiato (stesso carico estraibile delle immagini/PDF).
     * Il testo non resta selezionabile: diventa un asset visuale protetto, coerente col resto del visore.
     *
     * @param {ArrayBuffer} arrayBuffer - Buffer del contenuto testuale.
     * @param {string} mimeType - MIME originale (solo informativo).
     * @param {string|Object} [deviceSalt=''] - Sale profilo / DEV-ID.
     * @returns {Promise<Blob>} PNG marchiato.
     */
    const renderTextBufferWithWatermark = async (arrayBuffer, mimeType, deviceSalt = '') => {
        let rawText = '';
        try {
            rawText = new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
        } catch (_) {
            rawText = '[Errore decodifica testo]';
        }

        // Limiti prudenziali per evitare canvas enormi su file molto lunghi.
        const MAX_CHARS = 120000;
        const MAX_CANVAS_HEIGHT = 16000;
        if (rawText.length > MAX_CHARS) {
            rawText = rawText.slice(0, MAX_CHARS) + '\n\n… [contenuto troncato per limiti di visualizzazione]';
        }

        const padX = 28;
        const padY = 24;
        const fontSize = 14;
        const lineHeight = Math.round(fontSize * 1.45);
        const fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        // Larghezza base comoda per documenti; lo zoom del visore gestisce il resto.
        const contentWidth = 900;
        const canvasWidth = contentWidth + padX * 2;

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas2DUnavailable');

        ctx.font = `${fontSize}px ${fontFamily}`;
        ctx.textBaseline = 'top';

        // Word-wrap semplice (rispetta newline espliciti).
        const wrapLine = (line, maxW) => {
            if (!line) return [''];
            const words = line.split(/(\s+)/);
            const out = [];
            let cur = '';
            for (const w of words) {
                const test = cur + w;
                if (cur && ctx.measureText(test).width > maxW) {
                    out.push(cur);
                    cur = w.trimStart();
                } else {
                    cur = test;
                }
            }
            if (cur) out.push(cur);
            return out.length ? out : [''];
        };

        const paragraphs = String(rawText).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        const lines = [];
        for (const p of paragraphs) {
            const wrapped = wrapLine(p, contentWidth);
            for (const wl of wrapped) lines.push(wl);
        }

        let canvasHeight = padY * 2 + lines.length * lineHeight;
        if (canvasHeight > MAX_CANVAS_HEIGHT) {
            const maxLines = Math.floor((MAX_CANVAS_HEIGHT - padY * 2) / lineHeight);
            lines.length = Math.max(1, maxLines);
            lines[lines.length - 1] = (lines[lines.length - 1] || '') + ' …';
            canvasHeight = padY * 2 + lines.length * lineHeight;
        }

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        // Sfondo chiaro + testo scuro (contrasto alto, adatto al watermark strategico).
        ctx.fillStyle = '#f7f7f5';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        ctx.fillStyle = '#1a1a1a';
        ctx.font = `${fontSize}px ${fontFamily}`;
        ctx.textBaseline = 'top';

        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], padX, padY + i * lineHeight);
        }

        // 🧬 Stesso watermark forense usato per immagini e pagine PDF.
        await bakeForensicWatermark(canvas, false, deviceSalt);

        const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        canvas.width = 0;
        canvas.height = 0;
        if (!pngBlob) throw new Error('PngEncodeError');
        return pngBlob;
    };

    /**
     * 🏷️🛡️ Renderizza un buffer senza estensione / licenza (o fallback binario) su canvas PNG marchiato,
     * con intestazione in grassetto per i documenti tipo LICENZE / LICENSE.
     * @param {ArrayBuffer} arrayBuffer - Buffer del file.
     * @param {string} mimeType - MIME originale o normalizzato.
     * @param {string|Object} [deviceSalt=''] - Sale profilo / DEV-ID.
     * @param {string} [boldTitle='LICENZE'] - Titolo in grassetto da stampare in testa.
     * @returns {Promise<Blob>} PNG marchiato.
     */
    const renderRasterFallbackWithWatermark = async (arrayBuffer, mimeType, deviceSalt = '', boldTitle = 'LICENZE') => {
        let decoded = '';
        let printableRatio = 0;
        try {
            const bytes = new Uint8Array(arrayBuffer);
            const sampleLen = Math.min(bytes.length, 4096);
            let printable = 0;
            for (let i = 0; i < sampleLen; i++) {
                const b = bytes[i];
                if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13 || b >= 160) printable++;
            }
            printableRatio = sampleLen > 0 ? printable / sampleLen : 0;
            if (printableRatio >= 0.72) {
                decoded = new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
            } else {
                const hexLines = [];
                const limit = Math.min(bytes.length, 2048);
                for (let off = 0; off < limit; off += 16) {
                    const chunk = bytes.subarray(off, Math.min(limit, off + 16));
                    const hex = Array.from(chunk, (v) => v.toString(16).padStart(2, '0')).join(' ');
                    const ascii = Array.from(chunk, (v) => (v >= 32 && v <= 126) ? String.fromCharCode(v) : '.').join('');
                    hexLines.push(`${off.toString(16).padStart(8, '0')}  ${hex.padEnd(47, ' ')}  |${ascii}|`);
                }
                if (bytes.length > limit) {
                    hexLines.push(`... [${bytes.length - limit} byte aggiuntivi omessi]`);
                }
                decoded = hexLines.join('\n');
            }
        } catch (_) {
            decoded = '[Contenuto non decodificabile]';
        }

        const MAX_CHARS = 120000;
        const MAX_CANVAS_HEIGHT = 16000;
        if (decoded.length > MAX_CHARS) {
            decoded = decoded.slice(0, MAX_CHARS) + '\n\n… [contenuto troncato]';
        }

        const padX = 28;
        const padY = 24;
        const titleFontSize = 20;
        const titleGap = 18;
        const fontSize = 14;
        const lineHeight = Math.round(fontSize * 1.45);
        const fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
        const contentWidth = 900;
        const canvasWidth = contentWidth + padX * 2;

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas2DUnavailable');

        ctx.font = `${fontSize}px ${fontFamily}`;
        const wrapLine = (line, maxW) => {
            if (!line) return [''];
            const words = line.split(/(\s+)/);
            const out = [];
            let cur = '';
            for (const w of words) {
                const test = cur + w;
                if (cur && ctx.measureText(test).width > maxW) {
                    out.push(cur);
                    cur = w.trimStart();
                } else {
                    cur = test;
                }
            }
            if (cur) out.push(cur);
            return out.length ? out : [''];
        };

        const paragraphs = String(decoded).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        const lines = [];
        for (const p of paragraphs) {
            const wrapped = wrapLine(p, contentWidth);
            for (const wl of wrapped) lines.push(wl);
        }

        const headerHeight = titleFontSize + titleGap;
        let canvasHeight = padY * 2 + headerHeight + lines.length * lineHeight;
        if (canvasHeight > MAX_CANVAS_HEIGHT) {
            const maxLines = Math.floor((MAX_CANVAS_HEIGHT - padY * 2 - headerHeight) / lineHeight);
            lines.length = Math.max(1, maxLines);
            lines[lines.length - 1] = (lines[lines.length - 1] || '') + ' …';
            canvasHeight = padY * 2 + headerHeight + lines.length * lineHeight;
        }

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        ctx.fillStyle = '#f7f7f5';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        ctx.textBaseline = 'top';
        ctx.fillStyle = '#111111';
        ctx.font = `700 ${titleFontSize}px ${fontFamily}`;
        const headingText = `${boldTitle || 'LICENZE'}${mimeType ? ` (${mimeType})` : ''}`;
        ctx.fillText(headingText, padX, padY);

        ctx.fillStyle = '#1a1a1a';
        ctx.font = `${fontSize}px ${fontFamily}`;
        const bodyStartY = padY + headerHeight;
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], padX, bodyStartY + i * lineHeight);
        }

        await bakeForensicWatermark(canvas, false, deviceSalt);

        const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        canvas.width = 0;
        canvas.height = 0;
        if (!pngBlob) throw new Error('PngEncodeError');
        return pngBlob;
    };

    /**
     * 📐 Stima l'altezza di una singola pagina PDF in pixel in base alla larghezza disponibile e allo zoom corrente.
     * @param {Object} entry - Descrittore di pagina PDF.
     * @returns {number} Altezza stimata in pixel.
     */
    const estimatePdfPageHeightPx = (entry) => {
        const availWidth = (root && root.clientWidth > 0)
            ? root.clientWidth
            : ((scroller && scroller.clientWidth > 0) ? scroller.clientWidth : (window.innerWidth || 360));
        const pageWidth = currentZoomVal > 1.001 ? Math.round(availWidth * currentZoomVal) : Math.max(100, availWidth - 16);
        const ratio = (entry && entry.aspectRatio > 0) ? entry.aspectRatio : 1.414;
        return Math.max(120, Math.round(pageWidth * ratio));
    };

    /**
     * 📏 Applica lo stile coerente (zoom o 100%) a una singola immagine di pagina PDF.
     * @param {HTMLImageElement} pageImg - Elemento immagine della pagina.
     * @param {boolean} isZoomedMode - Indica se lo zoom supera il 100%.
     * @param {number} targetPx - Larghezza target in pixel in modalità zoom.
     * @returns {void}
     */
    const stylePdfPageElement = (pageImg, isZoomedMode, targetPx) => {
        if (!pageImg) return;
        runTrustedDomMutation(() => {
            pageImg.style.transition = 'none';
            if (isZoomedMode) {
                pageImg.style.maxWidth = 'none';
                pageImg.style.width = `${targetPx}px`;
                pageImg.style.minWidth = `${targetPx}px`;
                pageImg.style.height = 'auto';
            } else {
                pageImg.style.maxWidth = '100%';
                pageImg.style.width = '100%';
                pageImg.style.minWidth = '0';
                pageImg.style.height = 'auto';
            }
        });
    };

    /**
     * 🧩 Monta una pagina PDF dal buffer in RAM dentro il relativo slot.
     * @param {Object} entry - Descrittore di pagina PDF.
     * @param {boolean} isZoomedMode - Indica se lo zoom supera il 100%.
     * @param {number} targetPx - Larghezza target in pixel in modalità zoom.
     * @returns {void}
     */
    const mountPdfPageSlot = (entry, isZoomedMode, targetPx) => {
        if (!entry || !entry.slotEl || entry.mounted) return;
        const pageImg = document.createElement('img');
        pageImg.className = 'pdf-page';
        pageImg.alt = `Pagina ${entry.index + 1}`;
        stylePdfPageElement(pageImg, isZoomedMode, targetPx);

        const blob = new Blob([entry.buffer], { type: 'image/png' });
        const url = URL.createObjectURL(blob);
        entry.url = url;
        currentUrls.push(url);

        pageImg.addEventListener('error', () => {
            revokeSingleUrl(url);
            if (entry.url === url) entry.url = null;
        }, { once: true });

        pageImg.addEventListener('load', () => {
            if (pageImg.naturalWidth > 0 && pageImg.naturalHeight > 0) {
                entry.aspectRatio = pageImg.naturalHeight / pageImg.naturalWidth;
            }
            if (entry.slotEl) {
                runTrustedDomMutation(() => {
                    entry.slotEl.style.minHeight = '';
                });
            }
        }, { once: true });

        runTrustedDomMutation(() => {
            pageImg.src = url;
            entry.slotEl.replaceChildren(pageImg);
        });
        entry.imgEl = pageImg;
        entry.mounted = true;
    };

    /**
     * 🧹 Smonta una pagina PDF fuori finestra mantenendo l'altezza del segnaposto per evitare salti visivi.
     * @param {Object} entry - Descrittore di pagina PDF.
     * @returns {void}
     */
    const unmountPdfPageSlot = (entry) => {
        if (!entry || !entry.slotEl || !entry.mounted) return;
        const measuredHeight = (entry.imgEl && entry.imgEl.getBoundingClientRect().height > 0)
            ? Math.round(entry.imgEl.getBoundingClientRect().height)
            : (entry.slotEl.getBoundingClientRect().height > 0
                ? Math.round(entry.slotEl.getBoundingClientRect().height)
                : estimatePdfPageHeightPx(entry));

        if (entry.imgEl && entry.imgEl.naturalWidth > 0 && entry.imgEl.naturalHeight > 0) {
            entry.aspectRatio = entry.imgEl.naturalHeight / entry.imgEl.naturalWidth;
        }

        runTrustedDomMutation(() => {
            entry.slotEl.style.minHeight = `${measuredHeight}px`;
            entry.slotEl.replaceChildren();
        });
        entry.imgEl = null;
        entry.mounted = false;

        if (entry.url) {
            revokeSingleUrl(entry.url);
            entry.url = null;
        }
    };

    /**
     * 🔄 Aggiorna la finestra attiva delle pagine PDF durante lo scroll compensando eventuali variazioni sopra la vista.
     * @param {number|null} [forceCenterIdx=null] - Indice pagina da forzare come centro.
     * @returns {void}
     */
    const syncPdfHybridWindow = (forceCenterIdx = null) => {
        if (!pdfState || !pdfState.wrapper || !scroller || channelSealed) return;
        const pages = pdfState.pages;
        const total = pages.length;
        if (total === 0) return;

        const availWidth = (root && root.clientWidth > 0)
            ? root.clientWidth
            : ((scroller && scroller.clientWidth > 0) ? scroller.clientWidth : (window.innerWidth || 360));
        const isZoomedMode = currentZoomVal > 1.001;
        const targetPx = Math.round(availWidth * currentZoomVal);

        let focusIdx = typeof forceCenterIdx === 'number' ? forceCenterIdx : 0;
        if (typeof forceCenterIdx !== 'number') {
            const scrollMid = scroller.scrollTop + (scroller.clientHeight || window.innerHeight || 600) * 0.35;
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let i = 0; i < total; i++) {
                const slot = pages[i].slotEl;
                if (!slot) continue;
                const slotTop = slot.offsetTop;
                const slotCenter = slotTop + (slot.offsetHeight || estimatePdfPageHeightPx(pages[i])) * 0.5;
                const dist = Math.abs(slotCenter - scrollMid);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = i;
                }
            }
            focusIdx = bestIdx;
        }

        const startIdx = Math.max(0, focusIdx - PDF_WINDOW_RADIUS);
        const endIdx = Math.min(total - 1, focusIdx + PDF_WINDOW_RADIUS);
        const prevScrollTop = scroller.scrollTop;
        const focusEntry = pages[focusIdx];
        const canCompensate = Boolean(
            typeof forceCenterIdx !== 'number' &&
            focusEntry &&
            focusEntry.slotEl &&
            focusEntry.mounted &&
            focusEntry.imgEl &&
            focusEntry.imgEl.complete
        );
        const prevTopEdge = canCompensate ? focusEntry.slotEl.getBoundingClientRect().top : 0;

        for (let i = 0; i < total; i++) {
            const entry = pages[i];
            const shouldBeMounted = (i >= startIdx && i <= endIdx);
            if (shouldBeMounted && !entry.mounted) {
                mountPdfPageSlot(entry, isZoomedMode, targetPx);
            } else if (!shouldBeMounted && entry.mounted) {
                unmountPdfPageSlot(entry);
            } else if (entry.mounted && entry.imgEl) {
                stylePdfPageElement(entry.imgEl, isZoomedMode, targetPx);
            } else if (!entry.mounted && entry.slotEl && entry.slotEl.style.minHeight) {
                runTrustedDomMutation(() => {
                    entry.slotEl.style.minHeight = `${estimatePdfPageHeightPx(entry)}px`;
                });
            }
        }

        // 🎯 Compensazione anti-salto: riallinea scrollTop se montaggio/smontaggio ha spostato la pagina di riferimento già decodificata.
        if (canCompensate && focusEntry.slotEl) {
            const nextTopEdge = focusEntry.slotEl.getBoundingClientRect().top;
            const delta = nextTopEdge - prevTopEdge;
            if (Math.abs(delta) >= 1) {
                scroller.scrollTop = Math.max(0, prevScrollTop - delta);
            }
        }
    };

    /**
     * 🖐️ Ascoltatore scroll throttled via rAF per aggiornare la finestra ibrida delle pagine PDF.
     * @returns {void}
     */
    const handlePdfScroll = () => {
        if (!pdfState || channelSealed) return;
        if (pdfScrollRaf) return;
        pdfScrollRaf = requestAnimationFrame(() => {
            pdfScrollRaf = null;
            syncPdfHybridWindow();
        });
    };

    /**
     * 🧹 Pulisce lo stato PDF ibrido e rimuove il listener di scroll.
     * @returns {void}
     */
    const cleanupPdfHybridState = () => {
        if (pdfScrollRaf) {
            cancelAnimationFrame(pdfScrollRaf);
            pdfScrollRaf = null;
        }
        if (pdfScrollListenerAttached) {
            window.removeEventListener('scroll', handlePdfScroll);
            pdfScrollListenerAttached = false;
        }
        if (pdfState && Array.isArray(pdfState.pages)) {
            for (const p of pdfState.pages) {
                if (p.url) revokeSingleUrl(p.url);
                p.url = null;
                p.imgEl = null;
                p.slotEl = null;
                p.buffer = null;
                p.mounted = false;
            }
        }
        pdfState = null;
    };

    /**
     * 🔭 Applica il livello di ingrandimento (zoom) in modo deterministico su desktop e mobile.
     * @param {number} zoom - Fattore di zoom richiesto.
     * @returns {void}
     */
    const applyZoomState = (zoom) => {
        currentZoomVal = isValidZoom(zoom) ? zoom : 1.0;
        const isZoomedMode = currentZoomVal > 1.001;

        if (!root) return;

        // 📐 Misura la larghezza reale disponibile del contenitore visibile al momento dell'applicazione.
        const availWidth = (root.clientWidth && root.clientWidth > 0)
            ? root.clientWidth
            : ((scroller && scroller.clientWidth > 0) ? scroller.clientWidth : (window.innerWidth || 360));
        const availHeight = (scroller && scroller.clientHeight > 0)
            ? scroller.clientHeight
            : (window.innerHeight || 600);

        const targetPx = Math.round(availWidth * currentZoomVal);

        runTrustedDomMutation(() => {
            const imgContainer = root.querySelector('.img-container');
            if (imgContainer) {
                imgContainer.classList.toggle('zoomed', isZoomedMode);
                const img = imgContainer.querySelector('img');

                if (isZoomedMode) {
                    imgContainer.style.display = 'block';
                    imgContainer.style.width = `${Math.max(availWidth, targetPx + 24)}px`;
                    imgContainer.style.minWidth = `${Math.max(availWidth, targetPx + 24)}px`;
                    imgContainer.style.minHeight = '100%';
                    if (img) {
                        img.style.transition = 'none';
                        img.style.maxWidth = 'none';
                        img.style.width = `${targetPx}px`;
                        img.style.minWidth = `${targetPx}px`;
                        img.style.height = 'auto';
                    }
                } else {
                    // 🔄 Ripristino pulito al 100% del campo visivo (nessuna larghezza residua in px).
                    imgContainer.style.display = 'flex';
                    imgContainer.style.justifyContent = 'center';
                    imgContainer.style.alignItems = 'center';
                    imgContainer.style.width = '100%';
                    imgContainer.style.minWidth = '100%';
                    imgContainer.style.minHeight = '100%';
                    if (img) {
                        img.style.transition = 'none';
                        img.style.maxWidth = '100%';
                        img.style.width = '100%';
                        img.style.minWidth = '0';
                        img.style.height = 'auto';
                    }
                    if (scroller) {
                        scroller.scrollLeft = 0;
                    }
                }
            }

            const pdfWrapper = root.querySelector('#pdf-wrapper');
            if (pdfWrapper) {
                pdfWrapper.classList.toggle('zoomed', isZoomedMode);
                const pages = pdfWrapper.querySelectorAll('.pdf-page');

                if (isZoomedMode) {
                    pdfWrapper.style.display = 'flex';
                    pdfWrapper.style.flexDirection = 'column';
                    pdfWrapper.style.alignItems = 'flex-start';
                    pdfWrapper.style.width = `${Math.max(availWidth, targetPx + 16)}px`;
                    pdfWrapper.style.minWidth = `${Math.max(availWidth, targetPx + 16)}px`;
                    pages.forEach((el) => {
                        el.style.transition = 'none';
                        el.style.maxWidth = 'none';
                        el.style.width = `${targetPx}px`;
                        el.style.minWidth = `${targetPx}px`;
                        el.style.height = 'auto';
                    });
                } else {
                    // 🔄 Ripristino pulito delle pagine PDF al 100% della larghezza visibile.
                    pdfWrapper.style.display = 'flex';
                    pdfWrapper.style.flexDirection = 'column';
                    pdfWrapper.style.alignItems = 'center';
                    pdfWrapper.style.width = '100%';
                    pdfWrapper.style.minWidth = '100%';
                    pages.forEach((el) => {
                        el.style.transition = 'none';
                        el.style.maxWidth = '100%';
                        el.style.width = '100%';
                        el.style.minWidth = '0';
                        el.style.height = 'auto';
                    });
                    if (scroller) {
                        scroller.scrollLeft = 0;
                    }
                }
            }

            const objEl = root.querySelector('.generic-stage object');
            if (objEl) {
                objEl.style.transition = 'none';
                if (isZoomedMode) {
                    objEl.style.width = `${targetPx}px`;
                    objEl.style.height = `${Math.round(availHeight * currentZoomVal)}px`;
                } else {
                    objEl.style.width = '100%';
                    objEl.style.height = '100%';
                }
            }

            if (scroller) {
                scroller.style.overflow = 'auto';
                scroller.style.webkitOverflowScrolling = 'touch';
                scroller.style.touchAction = 'auto';
            }
            document.body.style.touchAction = 'auto';
            document.body.style.cursor = isZoomedMode ? 'grab' : 'default';
        });

        if (pdfState && Array.isArray(pdfState.pages)) {
            for (const entry of pdfState.pages) {
                if (!entry.mounted && entry.slotEl && entry.slotEl.style.minHeight) {
                    runTrustedDomMutation(() => {
                        entry.slotEl.style.minHeight = `${estimatePdfPageHeightPx(entry)}px`;
                    });
                }
            }
        }
    };

    // 📚🛡️ Motore PDF eseguito interamente nell'iframe: nessun download né WebAssembly, tutto arriva dal contesto principale.
    const MAX_PDF_PAGES = 500;
    let pdfWorker = null;

    /**
     * 🔗 Crea un Object URL temporaneo per uno script/modulo in memoria.
     * @param {string} source - Codice sorgente JavaScript.
     * @returns {string} Object URL registrato in `currentUrls`.
     */
    const toModuleUrl = (source) => {
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        currentUrls.push(url);
        return url;
    };

    /**
     * 🧵 Avvia un Web Worker da Blob locale; se il browser lo nega restituisce `null` per fallback sul frame.
     * @param {string} url - Object URL del codice worker.
     * @returns {Promise<Worker|null>} Istanza del Worker o `null`.
     */
    const startPdfWorker = (url) => new Promise((resolve) => {
        let worker = null;
        let timer = null;
        const fail = () => {
            clearTimeout(timer);
            if (worker) worker.terminate();
            resolve(null);
        };
        try {
            worker = new Worker(url);
        } catch (_) {
            fail();
            return;
        }
        timer = setTimeout(fail, 5000);
        worker.addEventListener('error', fail, { once: true });
        const onBoot = (e) => {
            if (!e.data || e.data.panzerBoot !== true) return;
            clearTimeout(timer);
            worker.removeEventListener('message', onBoot);
            worker.removeEventListener('error', fail);
            resolve(worker);
        };
        worker.addEventListener('message', onBoot);
    });

    /**
     * 📄 Rasterizza le pagine di un PDF in memoria, imprime il watermark forense strategico 64x64 e restituisce i buffer PNG.
     * @param {Object} data - Payload del comando `PANZER_RENDER_PDF`.
     * @returns {Promise<ArrayBuffer[]|null>} Array di ArrayBuffer PNG per ciascuna pagina.
     */
    const rasterizePdf = async (data) => {
        if (root) {
            runTrustedDomMutation(() => {
                root.textContent = '⏳📄 Elaborazione isolata...';
            });
        }
        if (pdfWorker) {
            try { pdfWorker.terminate(); } catch (_) {}
            pdfWorker = null;
        }
        const lib = await import(toModuleUrl(data.libSource));
        // Chromium rifiuta i worker "module" a origine opaca: si crea un worker classico adattando la coda ESM in memoria.
        // 🧩 Decoder JS (scansioni JBIG2 / JPEG2000): il worker li importa da Blob locali, senza rete né WebAssembly.
        const decoderUrls = {};
        for (const [name, source] of Object.entries(data.decoders || {})) decoderUrls[name] = toModuleUrl(source);
        const decoderImport = /`\$\{WasmImage\.#\w+\}\$\{this\._noWasmFilename\}`/;
        if (!decoderImport.test(data.workerSource)) throw new Error('Versione di pdf.js non compatibile con il visore.');
        const workerSource = `self.panzerDecoders = ${JSON.stringify(decoderUrls)};\n` +
            data.workerSource.replace(decoderImport, 'self.panzerDecoders[this._noWasmFilename]');
        const classicSource = workerSource
            .replace(/export\s*\{\s*WorkerMessageHandler\s*\};?\s*$/, '')
            .replace(/import\.meta\.url/g, 'self.location.href');
        pdfWorker = await startPdfWorker(toModuleUrl(`${classicSource}\n;self.postMessage({ panzerBoot: true });`));
        if (pdfWorker) {
            lib.GlobalWorkerOptions.workerPort = pdfWorker;
        } else {
            const workerUrl = toModuleUrl(workerSource);
            await import(workerUrl);
            lib.GlobalWorkerOptions.workerSrc = workerUrl;
        }

        const loadingTask = lib.getDocument({
            data: new Uint8Array(data.buffer),
            useWorkerFetch: false,
            useWasm: false,
            useSystemFonts: true,
            // 🏷️ Prefisso fittizio richiesto da pdf.js: il percorso reale è sostituito sopra.
            wasmUrl: 'panzer:/js/'
        });

        const pageBuffers = [];
        try {
            const pdfDoc = await loadingTask.promise;
            postUpstream({ type: 'PANZER_PDF_INFO', pages: pdfDoc.numPages, engine: pdfWorker ? 'worker' : 'frame' });
            const total = Math.min(pdfDoc.numPages, MAX_PDF_PAGES);
            for (let pageNum = 1; pageNum <= total; pageNum++) {
                if (channelSealed) return null;
                const page = await pdfDoc.getPage(pageNum);
                const viewport = page.getViewport({ scale: data.scale === 1.5 ? 1.5 : 1.2 });
                const canvas = document.createElement('canvas');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                try {
                    await page.render({ canvas, viewport, intent: 'print' }).promise;

                    // 🛡️🧬 Applicazione watermark forense su ogni pagina PDF con il sale del profilo browser
                    await bakeForensicWatermark(canvas, false, normalizeDeviceSalt(data.deviceSalt));

                    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
                    if (blob) pageBuffers.push(await blob.arrayBuffer());
                } finally {
                    canvas.width = 0;
                    canvas.height = 0;
                    page.cleanup();
                }
                if (root) {
                    runTrustedDomMutation(() => {
                        root.textContent = `⏳📄 Pagina ${pageNum} / ${total}`;
                    });
                }
                postUpstream({ type: 'PANZER_PDF_PROGRESS', page: pageNum });
            }
        } finally {
            try { await loadingTask.destroy(); } catch (_) {}
            if (pdfWorker) {
                pdfWorker.terminate();
                pdfWorker = null;
            }
        }
        return pageBuffers;
    };

    /**
     * 🔒 Bonifica completa locale di DOM, URL, stato PDF ibrido, observer e chiusura porta MessageChannel.
     * @returns {void}
     */
    const sealAndWipeViewer = () => {
        if (channelSealed) return;
        channelSealed = true;

        if (domTamperObserver) {
            try {
                domTamperObserver.disconnect();
            } catch (_) {}
            domTamperObserver = null;
        }

        cleanupPdfHybridState();
        revokeLocalUrls();
        if (pdfWorker) {
            pdfWorker.terminate();
            pdfWorker = null;
        }
        if (root) {
            runTrustedDomMutation(() => {
                root.replaceChildren();
            });
        }
        currentZoomVal = 1.0;
        devIdNotified = false;
        document.body.style.touchAction = '';
        document.body.style.cursor = 'default';
        if (activePort) {
            try {
                activePort.close();
            } catch (_) {}
            activePort = null;
        }
    };

    /**
     * 🚨 Attiva il MutationObserver kill-switch su `#panzer-viewer-root` per rilevare manomissioni DOM non autorizzate.
     * @returns {void}
     */
    const installDomTamperKillSwitch = () => {
        if (!root || typeof MutationObserver !== 'function') return;
        if (domTamperObserver) {
            try {
                domTamperObserver.disconnect();
            } catch (_) {}
        }

        domTamperObserver = new MutationObserver(() => {
            if (channelSealed || isTrustedMutation) return;

            // 🛑 Manomissione rilevata: disconnette l'observer, notifica il parent e sigilla/bonifica subito il visore.
            try {
                domTamperObserver.disconnect();
            } catch (_) {}
            domTamperObserver = null;

            postUpstream({ type: 'PANZER_VIEWER_ERR', msg: 'DOM_TAMPER_DETECTED' });
            sealAndWipeViewer();
        });

        domTamperObserver.observe(root, {
            childList: true,
            subtree: true,
            attributes: true
        });
    };

    // 🖐️ Gestione del panning (trascinamento fluido su mouse e touch quando zoom > 1.0).
    if (scroller) {
        scroller.addEventListener('pointerdown', (e) => {
            if (currentZoomVal <= 1.001) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            startScrollLeft = scroller.scrollLeft;
            startScrollTop = scroller.scrollTop;
            document.body.style.cursor = 'grabbing';
        }, { passive: true });

        scroller.addEventListener('pointermove', (e) => {
            if (!isDragging || currentZoomVal <= 1.001) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            scroller.scrollLeft = startScrollLeft - dx;
            scroller.scrollTop = startScrollTop - dy;
        }, { passive: true });

        /**
         * 🛑 Interrompe lo stato di trascinamento attivo e ripristina il cursore appropriato.
         * @returns {void}
         */
        const stopDrag = () => {
            if (!isDragging) return;
            isDragging = false;
            document.body.style.cursor = currentZoomVal > 1.001 ? 'grab' : 'default';
        };

        scroller.addEventListener('pointerup', stopDrag, { passive: true });
        scroller.addEventListener('pointercancel', stopDrag, { passive: true });

        // 🧹 Se la vista va in background o perde il focus, interrompe subito l'eventuale trascinamento attivo
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                stopDrag();
            }
        });
        window.addEventListener('blur', stopDrag);

        // 🛑 Bonifica locale immediata se l'iframe viene scaricato/chiuso prima di ricevere PANZER_CLEAR_VIEWER
        window.addEventListener('pagehide', () => {
            stopDrag();
            sealAndWipeViewer();
        });
    }

    /**
     * 📩 Gestisce in modo unificato i comandi ricevuti dal parent su MessageChannel o window.parent.
     * @param {MessageEvent} event - Evento messaggio ricevuto.
     * @returns {Promise<void>|void}
     */
    const handleViewerCommand = (event) => {
        try {
            if (channelSealed) return;
            if (event.source && event.source !== window.parent) return;

            const data = event.data;
            if (!data || typeof data !== 'object' || Array.isArray(data)) return;
            if (!EXPECTED_NONCE || typeof data.nonce !== 'string' || data.nonce !== EXPECTED_NONCE) return;

            // 🔌 Aggancio iniziale della porta dedicata MessageChannel inviata dal parent.
            if (data.type === 'PANZER_ATTACH_CHANNEL' && Array.isArray(event.ports) && event.ports[0]) {
                if (activePort && activePort !== event.ports[0]) {
                    try { activePort.close(); } catch (_) {}
                }
                activePort = event.ports[0];
                activePort.onmessage = handleViewerCommand;
                if (typeof activePort.start === 'function') {
                    activePort.start();
                }
                postUpstream({ type: 'PANZER_CHANNEL_READY' });
                return;
            }

            const allowedTypes = ['PANZER_RENDER_VIEWER', 'PANZER_RENDER_PDF', 'PANZER_ZOOM_VIEWER', 'PANZER_CLEAR_VIEWER'];
            if (!allowedTypes.includes(data.type)) return;

            // 📄 Rasterizzazione isolata del PDF, poi montaggio con la modalità ibrida esistente.
            if (data.type === 'PANZER_RENDER_PDF') {
                if (!(data.buffer instanceof ArrayBuffer) || typeof data.libSource !== 'string' || typeof data.workerSource !== 'string') return;
                rasterizePdf(data).then((pageBuffers) => {
                    if (!pageBuffers || channelSealed) return;
                    handleViewerCommand({
                        data: {
                            type: 'PANZER_RENDER_VIEWER',
                            nonce: data.nonce,
                            mimeType: 'application/pdf',
                            pageBuffers,
                            zoom: data.zoom
                        }
                    });
                }).catch((pdfErr) => {
                    postUpstream({ type: 'PANZER_VIEWER_ERR', msg: String((pdfErr && pdfErr.message) || 'PdfError') });
                });
                return;
            }

            // 🔭 Aggiornamento dinamico dello zoom sulla vista corrente.
            if (data.type === 'PANZER_ZOOM_VIEWER') {
                if (!isValidZoom(data.zoom)) return;
                applyZoomState(data.zoom);
                return;
            }

            // 🔒🧹 Bonifica locale dei riferimenti, svuotamento del DOM e chiusura definitiva del canale.
            if (data.type === 'PANZER_CLEAR_VIEWER') {
                sealAndWipeViewer();
                return;
            }

            // 🖼️📄 Montaggio locale del contenuto (immagine con watermark forense, PDF ibrido in RAM o risorsa generica).
            if (data.type === 'PANZER_RENDER_VIEWER') {
                if (!isValidMime(data.mimeType)) return;
                if (data.zoom !== undefined && !isValidZoom(data.zoom)) return;

                // 🧬 Estrazione sicura del sale crittografico del profilo browser inviato dalla pagina padre
                const deviceSalt = normalizeDeviceSalt(data.deviceSalt);

                cleanupPdfHybridState();
                revokeLocalUrls();
                if (root) {
                    runTrustedDomMutation(() => {
                        root.replaceChildren();
                    });
                }
                const mime = data.mimeType.split(';')[0].trim().toLowerCase();
                let mountedCount = 0;

                if (mime.startsWith('image/') && data.buffer instanceof ArrayBuffer) {
                    // 💧🧬 Decodifica immagine su canvas off-screen, applica il watermark forense (ancorato al profilo) e monta il PNG risultante.
                    bakeImageBufferWithWatermark(data.buffer, mime, deviceSalt).then((watermarkedBlob) => {
                        if (channelSealed || !root) return;
                        const objUrl = URL.createObjectURL(watermarkedBlob);
                        currentUrls.push(objUrl);

                        runTrustedDomMutation(() => {
                            const frag = document.createDocumentFragment();
                            const stage = document.createElement('div');
                            stage.className = 'img-stage';
                            const container = document.createElement('div');
                            container.className = 'img-container';
                            const img = document.createElement('img');
                            img.src = objUrl;
                            img.alt = 'Immagine protetta';
                            img.addEventListener('error', () => {
                                revokeSingleUrl(objUrl);
                            }, { once: true });
                            container.appendChild(img);
                            stage.appendChild(container);
                            frag.appendChild(stage);
                            root.appendChild(frag);
                        });

                        mountedCount = 1;
                        applyZoomState(data.zoom !== undefined ? data.zoom : 1.0);

                        // ✅📩 Conferma al contenitore principale l'avvenuto montaggio dell'immagine con watermark.
                        postUpstream({
                            type: 'PANZER_RENDER_ACK',
                            count: mountedCount
                        });
                    }).catch((imgErr) => {
                        postUpstream({
                            type: 'PANZER_VIEWER_ERR',
                            msg: imgErr && imgErr.message ? String(imgErr.message) : 'ImageWatermarkError'
                        });
                    });
                    return;
                } else if (mime.includes('pdf') && Array.isArray(data.pageBuffers) && data.pageBuffers.length <= 500) {
                    // 🧩 Modalità PDF ibrida: conserva tutti i buffer in RAM e monta subito fino a 5 pagine.
                    const wrapper = document.createElement('div');
                    wrapper.id = 'pdf-wrapper';
                    const pagesFrag = document.createDocumentFragment();
                    const entries = [];

                    for (let idx = 0; idx < data.pageBuffers.length; idx++) {
                        const pBuf = data.pageBuffers[idx];
                        if (!(pBuf instanceof ArrayBuffer)) continue;

                        const slotEl = document.createElement('div');
                        slotEl.className = 'pdf-page-slot';
                        slotEl.dataset.pageIndex = String(idx);
                        slotEl.style.cssText = 'width: 100%; display: flex; justify-content: center;';

                        const entry = {
                            index: idx,
                            buffer: pBuf,
                            slotEl,
                            imgEl: null,
                            url: null,
                            mounted: false,
                            aspectRatio: 1.414
                        };

                        if (idx >= INITIAL_PDF_PAGES) {
                            slotEl.style.minHeight = `${estimatePdfPageHeightPx(entry)}px`;
                        }

                        pagesFrag.appendChild(slotEl);
                        entries.push(entry);
                    }

                    runTrustedDomMutation(() => {
                        wrapper.appendChild(pagesFrag);
                        root.appendChild(wrapper);
                    });

                    pdfState = { wrapper, pages: entries };

                    const initZoom = data.zoom !== undefined ? data.zoom : 1.0;
                    currentZoomVal = isValidZoom(initZoom) ? initZoom : 1.0;
                    const isZoomedMode = currentZoomVal > 1.001;
                    const availWidth = (root && root.clientWidth > 0)
                        ? root.clientWidth
                        : ((scroller && scroller.clientWidth > 0) ? scroller.clientWidth : (window.innerWidth || 360));
                    const targetPx = Math.round(availWidth * currentZoomVal);

                    const initialCount = Math.min(INITIAL_PDF_PAGES, entries.length);
                    for (let i = 0; i < initialCount; i++) {
                        mountPdfPageSlot(entries[i], isZoomedMode, targetPx);
                        mountedCount++;
                    }

                    if (!pdfScrollListenerAttached) {
                        window.addEventListener('scroll', handlePdfScroll, { passive: true });
                        pdfScrollListenerAttached = true;
                    }
                } else if (data.buffer instanceof ArrayBuffer && isTextLikeMime(mime)) {
                    // 📝🛡️ Testo (JSON, JS, plain, XML…) → canvas + watermark forense pixel
                    // identico a immagini/PDF. Diventa asset visuale protetto (non selezionabile).
                    renderTextBufferWithWatermark(data.buffer, mime, deviceSalt).then((watermarkedBlob) => {
                        if (channelSealed || !root) return;
                        const objUrl = URL.createObjectURL(watermarkedBlob);
                        currentUrls.push(objUrl);

                        runTrustedDomMutation(() => {
                            const frag = document.createDocumentFragment();
                            const stage = document.createElement('div');
                            stage.className = 'img-stage';
                            const container = document.createElement('div');
                            container.className = 'img-container';
                            const img = document.createElement('img');
                            img.src = objUrl;
                            img.alt = 'Documento testuale protetto';
                            img.addEventListener('error', () => {
                                revokeSingleUrl(objUrl);
                            }, { once: true });
                            container.appendChild(img);
                            stage.appendChild(container);
                            frag.appendChild(stage);
                            root.appendChild(frag);
                        });

                        mountedCount = 1;
                        applyZoomState(data.zoom !== undefined ? data.zoom : 1.0);

                        postUpstream({
                            type: 'PANZER_RENDER_ACK',
                            count: mountedCount
                        });
                    }).catch((txtErr) => {
                        postUpstream({
                            type: 'PANZER_VIEWER_ERR',
                            msg: txtErr && txtErr.message ? String(txtErr.message) : 'TextWatermarkError'
                        });
                    });
                    return;
                } else if (data.buffer instanceof ArrayBuffer) {
                    // 🖼️🛡️ Qualsiasi file senza estensione / formato non-PDF viene rasterizzato su canvas + watermark (in grassetto).
                    const titleLabel = (typeof data.title === 'string' && data.title.trim())
                        ? data.title.trim()
                        : 'LICENZE';
                    renderRasterFallbackWithWatermark(data.buffer, mime, deviceSalt, titleLabel).then((watermarkedBlob) => {
                        if (channelSealed || !root) return;
                        const objUrl = URL.createObjectURL(watermarkedBlob);
                        currentUrls.push(objUrl);

                        runTrustedDomMutation(() => {
                            const frag = document.createDocumentFragment();
                            const stage = document.createElement('div');
                            stage.className = 'img-stage';
                            const container = document.createElement('div');
                            container.className = 'img-container';
                            const img = document.createElement('img');
                            img.src = objUrl;
                            img.alt = titleLabel;
                            img.addEventListener('error', () => {
                                revokeSingleUrl(objUrl);
                            }, { once: true });
                            container.appendChild(img);
                            stage.appendChild(container);
                            frag.appendChild(stage);
                            root.appendChild(frag);
                        });

                        applyZoomState(data.zoom !== undefined ? data.zoom : 1.0);
                        postUpstream({
                            type: 'PANZER_RENDER_ACK',
                            count: 1
                        });
                    }).catch((fbErr) => {
                        postUpstream({
                            type: 'PANZER_VIEWER_ERR',
                            msg: fbErr && fbErr.message ? String(fbErr.message) : 'RasterFallbackError'
                        });
                    });
                    return;
                }

                applyZoomState(data.zoom !== undefined ? data.zoom : 1.0);

                // ✅📩 Conferma al contenitore principale l'avvenuto montaggio degli elementi nel DOM.
                postUpstream({
                    type: 'PANZER_RENDER_ACK',
                    count: mountedCount
                });
            }
        } catch (frameErr) {
            // ❌⚠️ Segnalazione strutturata dell'eccezione verso il contenitore principale per la telemetria.
            postUpstream({
                type: 'PANZER_VIEWER_ERR',
                msg: frameErr && frameErr.message ? String(frameErr.message) : 'FrameError'
            });
        }
    };

    window.addEventListener('message', handleViewerCommand);

    // 🛡️ Attiva subito la sorveglianza anti-tampering sul contenitore radice del visore.
    installDomTamperKillSwitch();

    // 📡🤝 Segnalazione iniziale di disponibilità del ricevitore (handshake di sessione).
    postUpstream({ type: 'PANZER_VIEWER_READY' });

    // 💓 Segnalazione attività utente al contesto principale (throttle 5 s).
    // Il genitore non può osservare gli eventi dentro l'iframe a origine opaca.
    let lastActivitySent = 0;
    const ACTIVITY_THROTTLE_MS = 5000;

    /**
     * 💓 Notifica con throttle al contesto padre l'attività dell'utente nel visore.
     * @returns {void}
     */
    const signalActivity = () => {
        if (channelSealed || !EXPECTED_NONCE) return;
        const now = Date.now();
        if (now - lastActivitySent < ACTIVITY_THROTTLE_MS) return;
        lastActivitySent = now;
        postUpstream({ type: 'PANZER_ACTIVITY' });
    };
    ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown'].forEach((evt) => {
        window.addEventListener(evt, signalActivity, { passive: true, capture: true });
    });
    window.addEventListener('scroll', signalActivity, { passive: true, capture: true });

})();