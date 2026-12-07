/**
 * 🌀🪖 Panzer-Core-Framework — Visore Isolato per Documenti PA (js/sandbox_viewer.js)
 *
 * v1.6.2.0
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
 * - 🧫 Impronta deterministica dispositivo/profilo in RAM, watermark forense multi-banda con ancoraggio pilota e mascheramento HVS (carico compatto 32 byte + CRC32) resiliente a JPEG, WhatsApp e foto a schermo e
 *   kill-switch anti-tampering del DOM tramite MutationObserver.
 */
(function () {
    'use strict';

    // 🧬 Formato del carico forense (DEVE restare identico nell'estrattore HTML).
    // Un blocco 64x64 contiene 16x16 = 256 sotto-celle => 256 bit = 32 byte di capacità.
    //   byte 0       : [OS(4 bit) | Touch(1 bit) | versione(3 bit) = 2]
    //   byte 1       : core logici (0 = n/d)
    //   byte 2..5    : DEV-ID (4 byte)
    //   byte 6..8    : SID (3 byte)
    //   byte 9..12   : data/ora (secondi dal 2020-01-01, 4 byte)
    //   byte 13      : lunghezza in byte del codice identificativo ente (0..PANZER_PA_MAX_BYTES)
    //   byte 14..27  : codice identificativo ente codificato UTF-8 (fino a PANZER_PA_MAX_BYTES byte)
    //   byte 28..31  : CRC32 (big-endian) dei byte 0..27
    const PANZER_BLOCK_SIZE = 64;
    const PANZER_SUB_SIZE = 4;
    const PANZER_MACRO_BLOCK_SIZE = 128;
    const PANZER_MACRO_SUB_SIZE = 8;
    const PANZER_PILOT_SEED = 20261208;
    const PANZER_SYNC_SEED = 20261207;
    const PANZER_PAYLOAD_BYTES = 32;
    const PANZER_PAYLOAD_BITS = PANZER_PAYLOAD_BYTES * 8; // 256
    const PANZER_FORMAT_VERSION = 2;
    const PANZER_TS_OFFSET = 9;
    const PANZER_TS_BYTES = 4;
    const PANZER_PA_LEN_OFFSET = PANZER_TS_OFFSET + PANZER_TS_BYTES; // 13
    const PANZER_PA_OFFSET = PANZER_PA_LEN_OFFSET + 1; // 14
    const PANZER_CRC_BYTES = 4;
    const PANZER_PA_MAX_BYTES = Math.max(0, PANZER_PAYLOAD_BYTES - PANZER_PA_OFFSET - PANZER_CRC_BYTES); // 14
    const PANZER_OS_LABELS = ['OS', 'Android', 'iOS', 'Win', 'Mac', 'ChromeOS', 'Linux'];

    /**
     * 🏛️ Codice identificativo dell'ente incluso nel carico forense protetto da CRC32.
     * Lunghezza massima consentita: fino a 14 caratteri ASCII/singolo-byte (massimo 14 byte in codifica UTF-8).
     * Valori più lunghi vengono troncati automaticamente al limite di PANZER_PA_MAX_BYTES byte.
     */
    const PANZER_PA_ID = Object.freeze('PA (SR)');

    /**
     * 🏛️ Risolve in modo sicuro il codice identificativo dell'ente configurato nel visore.
     * @returns {string} Codice identificativo dell'ente da includere nel carico CRC32.
     */
    const resolvePaId = () => {
        if (typeof PANZER_PA_ID === 'string') return PANZER_PA_ID;
        if (PANZER_PA_ID && typeof PANZER_PA_ID === 'object' && typeof PANZER_PA_ID.id === 'string') {
            return PANZER_PA_ID.id;
        }
        return '';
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

    // 🫆 Cache in RAM dell'impronta dispositivo/profilo calcolata al primo avvio.
    let cachedDeviceProfile = null;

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
     * 🖼️ Genera una micro-impronta deterministica su Canvas 2D (120x30 px) e azzera subito il canvas.
     * @returns {string} Firma testuale/hash sintetica del rendering Canvas 2D.
     */
    const collectCanvasMicroFingerprint = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 120;
        canvas.height = 30;
        try {
            const ctx = canvas.getContext('2d');
            if (!ctx) return 'no-2d';
            ctx.textBaseline = 'top';
            ctx.font = '13px sans-serif';
            ctx.fillStyle = '#1a365d';
            ctx.fillText('PA-FP-2026', 4, 3);
            ctx.beginPath();
            ctx.moveTo(2, 24);
            ctx.bezierCurveTo(36, 6, 80, 28, 116, 10);
            ctx.strokeStyle = '#c53030';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            return canvas.toDataURL('image/png').slice(-32);
        } catch (_) {
            return 'canvas-err';
        } finally {
            // 🧹 Azzeramento immediato del canvas per non trattenere buffer grafici.
            canvas.width = 0;
            canvas.height = 0;
        }
    };

    /**
     * 🎮 Legge il renderer GPU non mascherato via WebGL con fallback sicuro.
     * @returns {string} Nome del renderer GPU o stringa di fallback.
     */
    const collectWebGlRenderer = () => {
        try {
            const probeCanvas = document.createElement('canvas');
            const gl = probeCanvas.getContext('webgl') || probeCanvas.getContext('experimental-webgl');
            let renderer = 'webgl-na';
            if (gl) {
                const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
                if (dbgExt) {
                    const val = gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL);
                    if (typeof val === 'string' && val.trim()) {
                        renderer = val.trim();
                    }
                } else {
                    const fallbackVal = gl.getParameter(gl.RENDERER);
                    if (typeof fallbackVal === 'string' && fallbackVal.trim()) {
                        renderer = fallbackVal.trim();
                    }
                }
            }
            probeCanvas.width = 0;
            probeCanvas.height = 0;
            return renderer;
        } catch (_) {
            return 'webgl-blocked';
        }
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
     * 🫆 Calcola in modo asincrono e deterministico l'impronta dispositivo/profilo e la cachea in RAM.
     * @returns {Promise<{ devId: string, summary: string, digestHex: string }>} Oggetto con DEV-ID a 8 hex maiuscoli e sintesi OS/HW.
     */
    const computeDeviceProfileFingerprint = async () => {
        if (cachedDeviceProfile) {
            return cachedDeviceProfile;
        }

        // 📊 Raccolta segnali hardware stabili.
        const hwConcurrency = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 'na';
        const deviceMemory = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 'na';
        const maxTouchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
        const screenRes = (typeof screen !== 'undefined' && screen)
            ? `${screen.width}x${screen.height}`
            : '0x0';
        const colorDepth = (typeof screen !== 'undefined' && screen && typeof screen.colorDepth === 'number')
            ? screen.colorDepth
            : 'na';
        const pixelRatio = typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1;

        // 🎮 Segnali grafici WebGL e micro-impronta Canvas 2D.
        const gpuRenderer = collectWebGlRenderer();
        const canvasFp = collectCanvasMicroFingerprint();

        // 🌐 Segnali di profilo e localizzazione.
        const userAgent = navigator.userAgent || '';
        const platform = navigator.platform || '';
        const languages = Array.isArray(navigator.languages) ? navigator.languages.join(',') : (navigator.language || '');
        let timeZone = 'UTC';
        try {
            timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        } catch (_) {}

        const rawPayload = [
            hwConcurrency,
            deviceMemory,
            maxTouchPoints,
            screenRes,
            colorDepth,
            pixelRatio,
            gpuRenderer,
            canvasFp,
            userAgent,
            platform,
            languages,
            timeZone
        ].join('|');

        // 🔐 Digest SHA-256 deterministico via WebCrypto.
        const encoded = new TextEncoder().encode(rawPayload);
        const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
        const hashBytes = new Uint8Array(hashBuffer);
        let digestHex = '';
        for (let i = 0; i < hashBytes.length; i++) {
            digestHex += hashBytes[i].toString(16).padStart(2, '0');
        }
        const upperHex = digestHex.toUpperCase();
        const devId = upperHex.slice(0, 8);
        const summary = buildHardwareSummary(userAgent, platform, maxTouchPoints, hwConcurrency);

        cachedDeviceProfile = {
            devId,
            summary,
            digestHex: upperHex
        };

        return cachedDeviceProfile;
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
     * 🌊 Genera un kernel 1D a campana liscio (coseno rialzato smussato) per evitare spigoli netti
     * e ridurre gli artefatti su compressione JPEG, WhatsApp e sfocatura ottica.
     * @param {number} size - Dimensione in pixel della cella.
     * @returns {Float32Array} Pesatura 1D simmetrica e smussata.
     */
    const buildSmoothBell1D = (size) => {
        const len = Math.max(2, size | 0);
        const out = new Float32Array(len);
        for (let i = 0; i < len; i++) {
            const pos = (i + 0.5) / len;
            const centered = Math.abs(pos * 2 - 1);
            const raised = 0.5 * (1 + Math.cos(Math.PI * Math.min(1, centered * 0.92)));
            out[i] = 0.25 + 0.75 * raised;
        }
        return out;
    };

    /**
     * 🧩 Costruisce la matrice 64x64 ripetitiva (banda micro a passo 4 px) che codifica il carico da 32 byte (256 bit).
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

        // 🌊 Peso a campana morbido all'interno di ciascuna sotto-cella 4x4.
        const bell1D = buildSmoothBell1D(PANZER_SUB_SIZE);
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
        bell1D.fill(0);
        return block64;
    };

    /**
     * 🧭 Costruisce la matrice macro 128x128 (16x16 celle da 8x8 px) con celle pilota fisse per l'aggancio
     * geometrico (scala/fase/orientamento/prospettiva) e celle dati codificate con interleaving e doppia ridondanza.
     * @param {string} devIdHex - Identificativo dispositivo a 8 hex.
     * @param {string} sidHex - Identificativo sessione a 6 hex.
     * @param {string} dateTimeStr - Data e ora reale (`dd/mm/yyyy HH:mm:ss`).
     * @param {string} [hwSummaryStr='OS Desktop na-c'] - Sintesi dispositivo/OS/core.
     * @param {string} [paIdStr=''] - Codice identificativo ente da codificare.
     * @returns {Promise<Float32Array>} Buffer 128x128 con valori smussati in [-1, 1].
     */
    const buildMacroPilotPattern128 = async (devIdHex, sidHex, dateTimeStr, hwSummaryStr = 'OS Desktop na-c', paIdStr = '') => {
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

        const nSub = PANZER_MACRO_BLOCK_SIZE / PANZER_MACRO_SUB_SIZE; // 16x16 = 256 celle da 8x8
        const totalSub = nSub * nSub;
        const pilotRng = createDeterministicRng(PANZER_PILOT_SEED);
        const dataRng = createDeterministicRng(PANZER_SYNC_SEED ^ 0x5A5A5A5A);

        const order = Array.from({ length: totalSub }, (_, k) => k);
        for (let i = totalSub - 1; i > 0; i--) {
            const j = Math.floor(dataRng() * (i + 1));
            const tmp = order[i];
            order[i] = order[j];
            order[j] = tmp;
        }

        const subGrid = new Float32Array(totalSub);
        let dataOrdinal = 0;
        for (let idx = 0; idx < totalSub; idx++) {
            const cellIdx = order[idx];
            if (idx % 4 === 0) {
                // 📡 Celle pilota per stima fase/scala/orientamento anche su ritagli e foto inclinate
                subGrid[cellIdx] = pilotRng() >= 0.5 ? 1.0 : -1.0;
            } else {
                // 🧬 Dati con interleaving e ripetizione a coppia per resistere a JPEG, WhatsApp e foto
                const bitSlot = (dataOrdinal >> 1) % PANZER_PAYLOAD_BITS;
                subGrid[cellIdx] = bits[bitSlot];
                dataOrdinal++;
            }
        }
        bits.fill(0);

        const bell8 = buildSmoothBell1D(PANZER_MACRO_SUB_SIZE);
        const block128 = new Float32Array(PANZER_MACRO_BLOCK_SIZE * PANZER_MACRO_BLOCK_SIZE);
        for (let y = 0; y < PANZER_MACRO_BLOCK_SIZE; y++) {
            const sr = Math.floor(y / PANZER_MACRO_SUB_SIZE);
            const fy = bell8[y % PANZER_MACRO_SUB_SIZE];
            for (let x = 0; x < PANZER_MACRO_BLOCK_SIZE; x++) {
                const sc = Math.floor(x / PANZER_MACRO_SUB_SIZE);
                const fx = bell8[x % PANZER_MACRO_SUB_SIZE];
                block128[y * PANZER_MACRO_BLOCK_SIZE + x] = subGrid[sr * nSub + sc] * fy * fx;
            }
        }
        subGrid.fill(0);
        bell8.fill(0);
        return block128;
    };

    /**
     * 🎯 Calcola una mappa di mascheramento HVS legata alla struttura locale del file raster
     * (contrasto locale e luminanza) per ancorare la marcatura ai dettagli non scartabili
     * mantenendo discrezione visiva a occhio nudo.
     * @param {Uint8ClampedArray} px - Buffer RGBA dell'immagine.
     * @param {number} w - Larghezza in pixel.
     * @param {number} h - Altezza in pixel.
     * @returns {Float32Array} Peso HVS in [0.18, 1.0] per pixel.
     */
    const computeContentMaskHVS = (px, w, h) => {
        const total = w * h;
        const lum = new Float32Array(total);
        for (let i = 0, p = 0; i < total; i++, p += 4) {
            lum[i] = 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2];
        }

        const r = 4;
        const intImg = new Float64Array((w + 1) * (h + 1));
        for (let y = 1; y <= h; y++) {
            let rowSum = 0;
            const srcRow = (y - 1) * w;
            const prevIntRow = (y - 1) * (w + 1);
            const currIntRow = y * (w + 1);
            for (let x = 1; x <= w; x++) {
                rowSum += lum[srcRow + x - 1];
                intImg[currIntRow + x] = prevIntRow[x] + rowSum;
            }
        }

        const mask = new Float32Array(total);
        for (let y = 0; y < h; y++) {
            const y0 = Math.max(0, y - r);
            const y1 = Math.min(h - 1, y + r);
            const rowOff = y * w;
            for (let x = 0; x < w; x++) {
                const x0 = Math.max(0, x - r);
                const x1 = Math.min(w - 1, x + r);
                const area = Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1));
                const sum = intImg[(y1 + 1) * (w + 1) + (x1 + 1)]
                    - intImg[y0 * (w + 1) + (x1 + 1)]
                    - intImg[(y1 + 1) * (w + 1) + x0]
                    + intImg[y0 * (w + 1) + x0];
                const meanLocal = sum / area;

                const idx = rowOff + x;
                const lVal = lum[idx];
                const localContrast = Math.abs(lVal - meanLocal);

                let activityWeight = 0.28 + 0.72 * Math.min(1, Math.max(0, (localContrast - 2.5) / 22.0));
                if (lVal > 246 || lVal < 12) {
                    activityWeight *= 0.65;
                }
                mask[idx] = Math.max(0.18, Math.min(1.0, activityWeight));
            }
        }

        lum.fill(0);
        intImg.fill(0);
        return mask;
    };

    /**
     * 💧 Imprime il watermark forense multi-banda (micro 64x64 a passo 4 px + macro 128x128 con pilota a passo 8 px)
     * modulato dalla struttura locale dell'immagine (HVS) per restare discreto a occhio nudo e resistente
     * a JPEG, ricompressioni WhatsApp, ritagli, rotazioni e foto da telefono.
     * @param {HTMLCanvasElement} canvas - Canvas di destinazione su cui imprimere il watermark.
     * @returns {Promise<void>}
     */
    const bakeForensicWatermark = async (canvas, _isImageAsset = false) => {
        if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        const profile = await computeDeviceProfileFingerprint();
        const sidHex = await deriveSessionHex6(EXPECTED_NONCE);
        const stamp = formatLocalTimestamp(new Date());
        const paId = resolvePaId();

        const block64 = await buildRepetitiveBlockPattern64(profile.devId, sidHex, stamp, profile.summary, paId);
        const block128 = await buildMacroPilotPattern128(profile.devId, sidHex, stamp, profile.summary, paId);

        const w = canvas.width;
        const h = canvas.height;
        const imgData = ctx.getImageData(0, 0, w, h);
        const px = imgData.data;
        const hvsMask = computeContentMaskHVS(px, w, h);

        try {
            const microBaseAmp = 255.0 * 0.0135;
            const macroBaseAmp = 255.0 * 0.0225;

            for (let y = 0; y < h; y++) {
                const by = y % PANZER_BLOCK_SIZE;
                const my = y % PANZER_MACRO_BLOCK_SIZE;
                const rowOff = y * w;
                for (let x = 0; x < w; x++) {
                    const bx = x % PANZER_BLOCK_SIZE;
                    const mx = x % PANZER_MACRO_BLOCK_SIZE;
                    const pixIdx = rowOff + x;
                    const pIdx = pixIdx * 4;

                    const wHvs = hvsMask[pixIdx];
                    const microVal = block64[by * PANZER_BLOCK_SIZE + bx] * microBaseAmp * (0.45 + 0.55 * wHvs);
                    const macroVal = block128[my * PANZER_MACRO_BLOCK_SIZE + mx] * macroBaseAmp * (0.40 + 0.60 * wHvs);
                    const delta = microVal + macroVal;

                    // 🎨 Applica il delta morbido sui canali RGB mantenendo alpha invariato.
                    const r = px[pIdx] + delta;
                    const g = px[pIdx + 1] + delta;
                    const b = px[pIdx + 2] + delta;
                    px[pIdx] = r < 0 ? 0 : (r > 255 ? 255 : r);
                    px[pIdx + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
                    px[pIdx + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
                }
            }

            runTrustedDomMutation(() => {
                ctx.putImageData(imgData, 0, 0);
            });
        } finally {
            block64.fill(0);
            block128.fill(0);
            hvsMask.fill(0);
        }
    };

    /**
     * 🖼️ Decodifica un ArrayBuffer immagine su un canvas off-screen, imprime il watermark forense multi-banda con pilota e mascheramento HVS
     * e restituisce un Blob PNG, azzerando sempre il canvas nel blocco finally.
     * @param {ArrayBuffer} arrayBuffer - Bytes dell'immagine originale.
     * @param {string} mimeType - MIME type dell'immagine.
     * @returns {Promise<Blob>} Blob PNG con watermark forense integrato.
     */
    const bakeImageBufferWithWatermark = async (arrayBuffer, mimeType) => {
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
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                throw new Error('Canvas2DUnavailable');
            }

            ctx.drawImage(imgEl, 0, 0, width, height);
            await bakeForensicWatermark(canvas, true);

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
        const prevTopEdge = pages[focusIdx] && pages[focusIdx].slotEl
            ? pages[focusIdx].slotEl.getBoundingClientRect().top
            : 0;

        for (let i = 0; i < total; i++) {
            const entry = pages[i];
            const shouldBeMounted = (i >= startIdx && i <= endIdx);
            if (shouldBeMounted && !entry.mounted) {
                mountPdfPageSlot(entry, isZoomedMode, targetPx);
            } else if (!shouldBeMounted && entry.mounted) {
                unmountPdfPageSlot(entry);
            } else if (entry.mounted && entry.imgEl) {
                stylePdfPageElement(entry.imgEl, isZoomedMode, targetPx);
            }
        }

        // 🎯 Compensazione anti-salto: riallinea scrollTop se montaggio/smontaggio ha spostato la pagina di riferimento.
        if (typeof forceCenterIdx !== 'number' && pages[focusIdx] && pages[focusIdx].slotEl) {
            const nextTopEdge = pages[focusIdx].slotEl.getBoundingClientRect().top;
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
     * 📄 Rasterizza le pagine di un PDF in memoria, imprime il watermark forense multi-banda con pilota e mascheramento HVS e restituisce i buffer PNG.
     * @param {Object} data - Payload del comando `PANZER_RENDER_PDF`.
     * @returns {Promise<ArrayBuffer[]|null>} Array di ArrayBuffer PNG per ciascuna pagina.
     */
    const rasterizePdf = async (data) => {
        if (root) {
            runTrustedDomMutation(() => {
                root.textContent = '⏳📄 Elaborazione isolata...';
            });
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
                    // 💧 Applicazione watermark forense multi-banda con pilota e mascheramento HVS subito dopo il render e prima dell'esportazione in Blob.
                    await bakeForensicWatermark(canvas);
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
                    // 💧 Decodifica immagine su canvas off-screen, applica il watermark forense e monta il PNG risultante.
                    bakeImageBufferWithWatermark(data.buffer, mime).then((watermarkedBlob) => {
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
                } else if (data.buffer instanceof ArrayBuffer) {
                    const gBlob = new Blob([data.buffer], { type: mime });
                    const gUrl = URL.createObjectURL(gBlob);
                    currentUrls.push(gUrl);

                    runTrustedDomMutation(() => {
                        const frag = document.createDocumentFragment();
                        const stage = document.createElement('div');
                        stage.className = 'generic-stage';
                        const objEl = document.createElement('object');
                        objEl.data = gUrl;
                        objEl.type = mime;
                        objEl.addEventListener('error', () => {
                            revokeSingleUrl(gUrl);
                        }, { once: true });
                        stage.appendChild(objEl);
                        frag.appendChild(stage);
                        root.appendChild(frag);
                    });
                    mountedCount = 1;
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