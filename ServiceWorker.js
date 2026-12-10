/*
 * 📄 [ DISCIPLINARE TECNICO DI CONFORMITÀ ]
 *
 * ⚙️ CORE: 🪖 PANZER v7.9.62+ ( v2.x SDK ⛓️ )
 *
 * 🛡️ REQUISITI OPERATIVI DI SISTEMA :
 *
 *   1. 🧱🔀 PERIMETRO E ISOLAMENTO FLUSSI :
 *     Gestione nello Scope del Service Worker con controlli Same-Origin, schemi/metodi
 *     ammessi, validazione messaggi IPC e intestazioni difensive ('injectSecurityHeaders' e CSP).
 *
 *   2. 🔀🎭 INSTRADAMENTO POLIMORFO :
 *     Selezione dinamica 'NetworkFirst' / 'SWR' basata su profilo di rete ('getNetworkProfile')
 *     e disponibilità cache, con scansione ricorsiva 'universalScanner' e 'smartDownload'.
 *
 *   3. 🩻🪨 RESILIENZA DI RETE E FLUSSO :
 *     Retry controllati, timeout dinamici con 'AbortController' / 'AbortSignal.any',
 *     verifica connettività ('checkRealOnline') e fallback su varianti / placeholder / pagina 503.
 *
 *   4. 🪨🔬🧬 SW FORENSICS ( DNA CHECK ) :
 *     Ispezione strutturale sequenziale del payload su tre (3) fasi (quando non cifrato/trasformato):
 *       - FASE 1 ( TESTA 🤯 ): Controllo soglie, Magic Numbers, SVG/poliglotti e firma iniziale.
 *       - FASE 2 ( CODA 🚓🚓🚓 ): Verifica marcatori di chiusura (es. '%%EOF' / footer configurati).
 *       - FASE 3 ( CORPO 🪵🧬 ): Analisi strutturale PDF e ispezione stream compressi (con limite size).
 *
 *   5. ⏳💤 SCHEDULAZIONE EVENT LOOP :
 *     Cessione adattiva del turno all'Event Loop tramite 'waitTillIdle' in base allo scostamento
 *     temporale (drift) misurato, per evitare blocchi prolungati del worker.
 *
 * ⚙️ NUCLEO: [ ServiceWorker.js ]
 *   🎖 CRYPTOGRAPHIC VAULT ( 🔐 AES-GCM 256-BIT 🗄️ PWA_Vault ).
 *
 * ⚖️ Licenza di Distribuzione :
 *
 *   🇪🇺📜 EUPL v1.2 ( Conforme alle direttive CAD della PA 🏛️ )
 *
 * Sviluppo Software e Ingegnerizzazione del Protocollo a cura di :
 *
 *   👩‍💻🇮🇹 Valentino Aglianò - Perito Industriale Informatico ( 2013 )
 *   [ 🏛️ Istruttore Informatico - Idoneo Nazionale MaxConcorso ASMEL 2025 ]
 *
 *
 * 🛡️ DIRETTIVE DI SICUREZZA ATTIVA E GESTIONE CHIAVI ( 🔐 ZERO-TRUST POLICY 🚨 ) :
 *
 *   [ 🔑 MASTER KEY ]:
 *     Chiave simmetrica 'CryptoKey' (AES-GCM 256-bit, extractable: false) mantenuta in RAM
 *     quando il caveau è sbloccato, senza esportazione della chiave operativa.
 *
 *   [ 🗄️ PWA_Vault ]:
 *     Archiviazione su IndexedDB con key wrapping (PBKDF2 da PIN o HKDF da WebAuthn PRF),
 *     gestione sessione a tempo ('sessionKeyStore') e blocco/azzeramento su 3 tentativi errati.
 *
 *   [ 🐺 WATCHDOG LOOPBACK ]:
 *     Verifica periodica ('verifyVaultIntegrity' / 'deepVaultValidation') con test canarino
 *     ('vaultCanaryText') e controllo di coerenza del caveau.
 *
 *   [ 🚨🧼 EMERGENCY WIPE ]:
 *     Purga selettiva ('cleanUserCache'), evacuazione core ('CoreAssets_Destroy_Caches')
 *     o distruzione totale cache/database ('Destroy_ALL_Caches') in caso di violazione o guasto grave.
 *
 *   [ 🧹 BONIFICA BUFFER ]:
 *     Azzeramento esplicito dei buffer binari sensibili/temporanei tramite 'Uint8Array.prototype.fill(0)'
 *     al termine delle operazioni di cifratura, decrittazione, verifica o ispezione.
 *
 *   [ 🧩 WRAPPER E FUNZIONI INCAPSULATE ]:
 *     Moduli e helper congelati ('Object.freeze') per incapsulare rete, cache, crittografia,
 *     hash/impronte ('getHash') e validazione; non sostituiscono le difese di perimetro del browser.
 *
 */
 
 let encryptionKey = null;

 let isLogicEnabled = false;
 let syncAbortController = null;
const BASE_PATH = self.location.pathname.replace(/[^\/]+$/, "").replace(/\/+/g, '/');

/**
 * 📊 CONFIGURAZIONE GLOBALE ( Dizionario dei Vincoli Operativi )
 * Definisce i parametri strutturali per la resilienza di rete, crittografia e tolleranza ai guasti.
 */

let globalAbortController = new AbortController();
const CONFIG = {
    ROOT: BASE_PATH,
        cacheName:      'PA_PANZER_ENGINE_v7.9.57',
    userCacheName: 'user_PA_PANZER_ENGINE_v7.9.57',
	vaultCanaryText: 'KANARY_OK_PANZER_KEY',
	PBKDF2_PIN_Interations: 900000,
	MAX_PATH_LENGTH: 400,
	MAX_ALLOWED_ASSETS: 500, // 🛑 Tetto massimo Anti-DoS Risorse.
    ALLOWED_SCHEMES: [
        'http:',
        'https:'
    ],
    ALLOWED_METHODS: [
        'GET',
        'HEAD',
        'POST'
    ],
    ALLOWED_IPC_TYPES: [
        'INIT_DB',
        'LOCK_VAULT',
        'SUBMIT_PIN',
        'CHANGE_PIN',
        'CHECK_VAULT_STATUS',
        'GET_PRF_CONFIG',
        'UNLOCK_PRF',
        'REGISTER_PRF'
    ],
    userCacheTTL: 7,
    networkResilient: {
        maxRetries: 5,
        timeWaitSec: 3,
        profiles: {
            'Ultrafast': {
                limit: 12, timeout: 15
            },
            'Fast':      {
                limit: 8, timeout: 20
            },
            'Medium':    {
                limit: 4,  timeout: 45
            },
            'Low':       {
                limit: 2,  timeout: 90
            },
            'Verylow':   {
                limit: 1,  timeout: 120
            }
        }
    },
    /**
     * 🖼️ SEZIONE IMAGE: Soglie e controlli per formati grafici Raster & SVG
    */
    minSizeMap: {
        'image': {
             // Dimensione minima accettabile (byte) per estensione per prevenire asset vuoti o corrotti
            'webp': 500,
            'jpeg': 5000,
            'jpg': 5000,
            'png': 500,
            'avif': 500,
            'svg': 100,
            // Limiti dimensionali dei buffer di analisi
           'maxHeaderBytes': 4096,  // Byte massimi di testa da ispezionare per Magic Numbers
            'maxFooterBytes': 4096,  // Byte massimi di coda per verificare i marcatori di chiusura
            'maxSvgBytes': 65536,     // Tetto massimo di lettura per la scansione dei tag SVG
            'maxRasterBytes': 65536,  // Tetto massimo per la scansione anti-poliglotta nei raster
            'magicNumbers': {
                // Firme esadecimali ufficiali per la verifica d'integrità di testa e coda
                'header': [
                    '52494646',
                    'FFD8FF',
                    '89504E47',
                    '3C737667'
                ], // WEBP/RIFF, JPEG, PNG, SVG (<svg)
                'footer': [
                    '57454250',
                    '49454E44AE426082',
                    'FFD9',
                    '3B',
                    '3C2F7376673E'
                ] // WEBP, PNG (IEND), JPEG, SVG (; / </svg>)
            },
            'svgPatterns': {
                'forbiddenTags': /<(script|foreignobject|embed|object|iframe)[\s>]/i,
                'forbiddenEvents': /\son\w+\s*=/i,
                'forbiddenUri': /(href|xlink:href)\s*=\s*["']?\s*(javascript:|data:text\/html)/i
            },
            'rasterPatterns': {
                'executableSignatures': /<script|javascript:|eval\(|function\s*\(/i
            },
            'useHeadProbe': true,
            'tolerance': 0.30,
            'defaultMin': 500,
            'timingNoiseMs': 50
        },
        'pdf': {
            'firmato': 5000,
            'default': 10000,
            'maxHeaderBytes': 4096,
            'maxFooterBytes': 16384,
            'magicNumbers': {
                'header': [
                    '25504446',
                    '5044462D',
                    '3082',
                    '3081'
                ],
                'footer': [
                    '2525454F46',
                    '3082',
                    '3081'
                ]
            },
            'pdfMaliciousPatterns': [
                '/javascript',
                '/js',
                '/launch',
                '/submitform',
                '/importdata',
                '/uricall'
            ],
            'compressedStreamPatterns': [
                '/flatedecode',
                '/lzwdecode',
                '/objstm',
                '/crypt',
                '/asciihexdecode',
                '/ascii85decode',
                '/runlengthdecode'
            ],
            'supportedSignatures': [
                'adbe.pkcs7.detached',
                'adbe.pkcs7.sha1',
                'etsi.cades.detached',
                'application/pkcs7-mime',
                'smime.p7m'
            ],
            'chunkSize': 1048576,
            'overlapSize': 4096,
            'streamContextWindow': 300,
            'idleMinMs': 200,
            'idleTimeoutMs': 8000,
            'useHeadProbe': false,
            'tolerance': 0.30,
            'defaultMin': 2048,
            'timingNoiseMs': 50
        },
		'code': {
            'html': 100,
            'css': 100,
            'js': 100,
            'json': 10,
            'magicNumbers': {
                'header': [],
                'footer': []
            },
            'useHeadProbe': true,
            'tolerance': 0.90,
            'defaultMin': 10,
            'timingNoiseMs': 50
        },
        'universal': {
            'tolerance': 0.5,
            'minAbsoluteByte': 64,
            'fallbackToGet': true,
            'maxHeaderBytes': 4096,
            'maxFooterBytes': 8192,
            'timingNoiseMs': 50
        }
    },
    coreAssets: [ BASE_PATH ],
    manifestPath: ``,
    mappingLogic: {
		idKeys: [],
        contexts: {},
        parentSpecials: {}
    },
	defPlaceHolderLogo: ``,
    defaultExt: '.webp',
    extensions: [
        'jpg', 'jpeg', 'png', 'webp',
        'pdf'
    ],
	extExlPHr: [
		'pdf', 'zip', 'doc', 'docx'
	],
    // 🌐📄 Estensioni essenziali di codice/struttura pagina da servire via rete quando il caveau è chiuso (usa il controllo online di NetworkFirst)
    VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY: [
        'html', 'htm', 'js', 'mjs', 'css', 'json', 'webmanifest'
    ],

    get syncRegex() {
        return new RegExp(`\\.(${this.extensions.join('|')})$`, 'i');
    },
    get allVariants() {
        const variants = [];
        this.extensions.forEach(ext => {
            variants.push('.' + ext.toLowerCase(), '.' + ext.toUpperCase());
        });
        return [...new Set(variants)];
    }
};

/*
 * 🚧 SBARRAMENTO LOGICO IN CASCATA 🚧
 * ❄️ DEEP FREEZE:
 * Ciclo ricorsivo di congelamento profondo.
 * Blocca CONFIG e qualsiasi sotto-oggetto presente o futuro.
 *
 * anti-Prototype Pollution
 * Hijacking a runtime
 */
const deepFreeze = (obj) => {
    if (obj && typeof obj === 'object') {
        Object.freeze(obj);
        for (const key of Object.getOwnPropertyNames(obj)) {
            const prop = obj[key];
            if (prop !== null && typeof prop === 'object' && !Object.isFrozen(prop)) {
                deepFreeze(prop);
            }
        }
    }
};
Object.freeze(deepFreeze);
deepFreeze(CONFIG);

/** v2.0
 * 🛡📨️ Validatore e Sanitizzatore flessibile per gli asset passati via IPC.
 * Permette qualsiasi estensione pur garantendo l'isolamento nella root e la protezione anti-traversal.
 * @param {string} rawPath - Il percorso grezzo ricevuto dal client/SDK.
 * @returns {string|null} Il percorso normalizzato e sicuro, oppure null se la validazione fallisce.
 */
const validateAndSanitizeAssetPath = (rawPath) => {
    if (!rawPath || typeof rawPath !== 'string') return null;
    if (rawPath.length > (CONFIG.MAX_PATH_LENGTH || 400)) return null;
    
    // 🛑 Blocco tassativo dei tentativi di Path Traversal o injection
    if (rawPath.includes('../') || rawPath.includes('..\\') || rawPath.includes('\0')) return null;

    try {
        // 🌐 Controllo Same-Origin rigoroso e risoluzione basata su CONFIG.ROOT (previene errori sui path relativi)
        const baseSafe = new URL(CONFIG.ROOT, self.location.origin).href;
        const resolved = new URL(rawPath, baseSafe);
        if (resolved.origin !== self.location.origin) return null;
        
        const cleanPath = resolved.pathname.replace(/\/+/g, '/');
        const rootNormalized = CONFIG.ROOT.replace(/\/+/g, '/');
        
        // 🚧 Il percorso deve risiedere obbligatoriamente all'interno della root dello scope
        if (!cleanPath.startsWith(rootNormalized)) return null;

        return cleanPath;
    } catch (e) {
        return null;
    }
};
Object.freeze(validateAndSanitizeAssetPath);

/**
 * 🛡🏴‍☠️ ANTI-PROFILING: Generatore di oggetti Error sterili privi di stack trace esposto.
 * @param {string} name - Nome formale dell'errore.
 * @param {string} message - Descrizione sintetica della violazione o del blocco.
 * @returns {Readonly<Object>} Errore sigillato ed enucleato da tracciamenti interni.
 */
const createCleanError = (name, message) => {
    const cleanErr = {};
    Object.defineProperties(cleanErr, {
        name: { value: String(name), enumerable: true },
        message: { value: String(message), enumerable: true },
        stack: { value: undefined, configurable: false, writable: false, enumerable: false }
    });
    return Object.freeze(cleanErr);
};

/**
 * 🔒 CONTEXTUAL HTML ENCODING: Sanitizzatore di caratteri speciali per prevenire iniezioni DOM/XSS.
 * @param {string} str - Stringa grezza proveniente da input o URI telematici.
 * @returns {string} Stringa con caratteri riservati convertiti in entità HTML sicure.
 */
const escapeHtml = (str) => {
    if (typeof str !== 'string') return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/\//g, '&#x2F;');
};

/**
 * 🛡⏱️ SHIELD TEMPORALE (ANTI-TIMING ATTACK)
 * Livella il tempo di computazione percepito dall'esterno su una baseline fissa,
 * 🎲 aggiungendo un jitter stocastico per distruggere i profili statistici del 🔴 Red Team.
 * * PARAMETRI OPERATIVI DI INGRESSO:
 * @param {number} startTime - Marcatore temporale ad alta precisione (generato tramite performance.now())
 * acquisito all'inizio della sessione di scansione o transito di rete.
 * @param {number} targetBaselineMs - Finestra temporale minima nominale (espressa in millisecondi)
 * garantita per l'uniformazione della latenza verso l'esterno.
 */
const injectTimingNoise = async (startTime, targetBaselineMs = 45) => {
    try {
        const elapsed = performance.now() - startTime;

        if (elapsed < targetBaselineMs) {
            const padding = targetBaselineMs - elapsed;
            const jitter = Math.random() * (25 - 5) + 5;
            const totalShieldTime = Math.ceil(padding + jitter);

            await sleep(totalShieldTime);
        } else {
            const microJitter = Math.random() * (5 - 1) + 1;
            await sleep(Math.ceil(microJitter));
        }
    } catch (e) {
        // Fail-safe asettico...
    }
};
Object.freeze(injectTimingNoise);


/**
 * ⏳ Generatore di ritardo temporizzato isolato.
 * Blocca l'esecuzione sequenziale asincrona del ciclo per i secondi di resilienza configurati.
 * @param {number} ms - Tempo di sospensione espresso in millisecondi.
 * @returns {Promise<void>} Promessa risolta al termine del timeout.
 */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
Object.freeze(sleep);

/**
 * ⏳💤 Ottimizzatore adattivo del respiro della CPU per Service Worker.
 * Misura lo stress attuale dell'Event Loop e calcola la pausa ideale.
 * @param {number} [minPauseMs=50] - Pausa minima richiesta (Base assoluta: 50ms).
 * @param {number} [timeoutMs=8000] - Tempo limite massimo (guardia) di sicurezza.
 * @returns {Promise<void>}
 */
const waitTillIdle = (minPauseMs = 50, timeoutMs = 8000) => {
    return new Promise((resolve) => {
        const pausaBaseMinima = Math.max(30, minPauseMs);
        const inizioTest = performance.now();
        const ATTESA_TEST_MS = 20; // Micro-timer
        setTimeout(() => {
            const fineTest = performance.now();
            const tempoEffettivo = fineTest - inizioTest;
            // Calcola lo sfasamento reale dell'Event Loop (drift)
            const driftEventLoop = Math.max(0, tempoEffettivo - ATTESA_TEST_MS);
            const coefficienteSensibilita = 25;
            let tempoRespiroCalcolato = pausaBaseMinima + (driftEventLoop * coefficienteSensibilita);
            tempoRespiroCalcolato = Math.min(tempoRespiroCalcolato, timeoutMs);
            console.log(`⏳ SW Drift: ${driftEventLoop.toFixed(1)}ms -> Pausa applicata: ${Math.round(tempoRespiroCalcolato)}ms`);
            setTimeout(resolve, tempoRespiroCalcolato);
        }, ATTESA_TEST_MS);
    });
};
Object.freeze(waitTillIdle);

/**
 * 🔬🧬 SW Forensics & DNA Check - v5.1 (Multi-Chunk Streaming PDF Stream Decompression)
 *
 * Esegue la verifica forense e l'analisi d'integrità su `Response` o `Blob` in tre fasi:
 * 1. **Testa (Header & Magic Numbers):** Valida firma binaria/testuale iniziale, soglie minime, SVG e poliglotti raster.
 * 2. **Coda (Footer & EOF):** Verifica i marcatori di chiusura (es. `%%EOF` per PDF) escludendo wrapper CADES/p7m.
 * 3. **Corpo (Analisi Profonda PDF):** Scansiona la struttura PDF a blocchi da 1 MB (`CHUNK_SIZE`) e decomprime in streaming
 *    (`TransformStream` + `DecompressionStream`) gli stream PDF (anche multi-chunk oltre 1 MB) fino a `endstream`
 *    con tetto `MAX_DECOMPRESSED_STREAM_SIZE` e overlap testuale tra frammenti decompressi.
 *
 * @param {Response|Blob} input - Il flusso dati grezzo intercettato dal network o dal cache layer.
 * @param {string} contentType - Intestazione MIME-Type ufficiale dichiarata dal server.
 * @param {number} [expectedSize=0] - Dimensione nominale attesa (Content-Length) per verifica tolleranza.
 * @param {boolean} [isEncrypted=false] - Flag di bypass firme per i flussi già cifrati nel Bunker.
 * @param {AbortSignal} [signals=globalAbortController?.signal] - Segnale Globale di interruzione atomica per processi pendenti.
 * @returns {Promise<{valid: boolean, blob: Blob|null, response: Response|null}>}
 */
const isValidBlob = async (input, contentType, expectedSize = 0, isEncrypted = false, signals = globalAbortController?.signal) => {
    const startForensicTime = performance.now();

    let signal = signals || null;
    let blob = null;
    let encoding = null;
    let finalContentType = contentType;
    let originalResponse = null;
    let isResponseInput = false;
    const result = { valid: false, blob: null, response: null };
    let timingNoiseMs = 50; // ⏱️ dichiarata fuori dal try: serve anche nel catch per anti-timing

    let headerBuffer = null;
    let tailBuffer = null;
    const activeBuffers = [];

    // 🧹 BONIFICA RAM: azzera e rilascia tutti i buffer binari allocati nel ciclo di vita
    const wipeRAM = () => {
        if (headerBuffer) {
            try { new Uint8Array(headerBuffer).fill(0); } catch (_) {}
            headerBuffer = null;
        }
        if (tailBuffer) {
            try { new Uint8Array(tailBuffer).fill(0); } catch (_) {}
            tailBuffer = null;
        }
        while (activeBuffers.length > 0) {
            const buf = activeBuffers.pop();
            if (buf) {
                try { new Uint8Array(buf).fill(0); } catch (_) {}
            }
        }
    };

    /**
     * 🌊🔬 Scansiona in streaming uno stream PDF a partire da un offset assoluto del `Blob`,
     * leggendo blocchi da `chunkSize` byte fino a individuare `endstream`.
     * Decomprime progressivamente i dati (se `/FlateDecode`) tramite `TransformStream` + `DecompressionStream`
     * rispettando `maxDecompressedSize`, mantenendo un overlap di 64 caratteri tra frammenti decompressi
     * e verificando tutti i pattern in `maliciousPatterns`.
     *
     * @param {Blob} sourceBlob - Il `Blob` PDF sorgente da leggere a fette senza caricarlo integralmente in RAM.
     * @param {number} streamDataStartOffset - Offset assoluto in byte dell'inizio effettivo dei dati dello stream (dopo `stream` + EOL).
     * @param {number} chunkSize - Dimensione del blocco di lettura a fette in byte (es. 1 MB).
     * @param {number} maxDecompressedSize - Limite massimo in byte decomprimibili per singolo stream (50 MB).
     * @param {string[]} maliciousPatterns - Elenco di pattern ostili normalizzati in minuscolo da cercare.
     * @param {boolean} isCompressedStream - `true` se il dizionario precedente allo stream dichiara `/FlateDecode`.
     * @param {AbortSignal|null} abortSignal - Segnale di interruzione per abortire immediatamente la scansione.
     * @returns {Promise<{malicious: boolean, malformed: boolean, nextAbsoluteOffset: number}>}
     */
    const scanPdfStreamStreaming = async (
        sourceBlob,
        streamDataStartOffset,
        chunkSize,
        maxDecompressedSize,
        maliciousPatterns,
        isCompressedStream,
        abortSignal
    ) => {
        const STREAM_TEXT_OVERLAP = 64;
        const decoder = new TextDecoder('iso-8859-1', { fatal: false });
        const canDecompress = isCompressedStream && typeof DecompressionStream !== 'undefined' && typeof TransformStream !== 'undefined';

        let currentPos = streamDataStartOffset;
        let foundEndstream = false;
        let nextAbsoluteOffset = sourceBlob.size;

        let decompTransform = null;
        let decompWriter = null;
        let decompReader = null;
        let decompPumpPromise = null;
        let totalDecodedBytes = 0;
        let decompressionExceeded = false;
        let decompressionFailed = false;
        let overlapText = '';

        const normalizePdfFragment = (rawStr) => {
            let norm = rawStr.toLowerCase();
            norm = norm.replace(/#([0-9a-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)).toLowerCase());
            norm = norm.replace(/\/\*[\s\S]*?\*\//g, '');
            norm = norm.replace(/\s+/g, ' ');
            return norm;
        };

        const containsMaliciousPattern = (textChunk) => {
            if (!textChunk) return null;
            const combined = normalizePdfFragment(overlapText + textChunk);
            for (const pattern of maliciousPatterns) {
                if (pattern && combined.includes(pattern)) {
                    return pattern;
                }
            }
            overlapText = combined.slice(-STREAM_TEXT_OVERLAP);
            return null;
        };

        const cleanupDecompression = async (abortReason) => {
            const writer = decompWriter;
            const reader = decompReader;
            const pumpPromise = decompPumpPromise;

            decompWriter = null;
            decompReader = null;
            decompPumpPromise = null;
            decompTransform = null;

            if (writer) {
                try {
                    if (abortReason) {
                        await writer.abort(abortReason);
                    } else {
                        await writer.close();
                    }
                } catch (_) {}
            }
            if (reader) {
                try {
                    await reader.cancel(abortReason);
                } catch (_) {}
            }
            if (pumpPromise) {
                try { await pumpPromise; } catch (_) {}
            }
        };

        if (canDecompress) {
            try {
                // 🌊 Pipeline di decompressione incrementale: spinge i byte grezzi man mano che arrivano dai chunk da 1 MB
                decompTransform = new TransformStream({
                    transform(chunk, controller) {
                        if (decompressionExceeded || decompressionFailed) return;
                        totalDecodedBytes += chunk.byteLength;
                        if (totalDecodedBytes > maxDecompressedSize) {
                            decompressionExceeded = true;
                            controller.terminate();
                            return;
                        }
                        controller.enqueue(chunk);
                    }
                });

                const firstSliceEnd = Math.min(currentPos + 2, sourceBlob.size);
                const probeBuf = await sourceBlob.slice(currentPos, firstSliceEnd).arrayBuffer();
                const probeBytes = new Uint8Array(probeBuf);
                const zlibFormat = (probeBytes.length > 0 && (probeBytes[0] & 0x0F) === 8) ? 'deflate' : 'deflate-raw';
                try { probeBytes.fill(0); } catch (_) {}

                const pipelineStream = decompTransform.readable.pipeThrough(new DecompressionStream(zlibFormat));
                decompReader = pipelineStream.getReader();
                decompWriter = decompTransform.writable.getWriter();

                decompPumpPromise = (async () => {
                    try {
                        while (true) {
                            if (abortSignal?.aborted || decompressionExceeded || decompressionFailed) {
                                break;
                            }
                            const { done, value } = await decompReader.read();
                            if (done) break;
                            if (value && value.byteLength > 0) {
                                const decodedPart = decoder.decode(value, { stream: true });
                                try { value.fill(0); } catch (_) {}
                                const hit = containsMaliciousPattern(decodedPart);
                                if (hit) {
                                    decompressionFailed = true;
                                    break;
                                }
                            }
                        }
                        const tailDecoded = decoder.decode();
                        if (tailDecoded && !decompressionFailed && !decompressionExceeded) {
                            const hit = containsMaliciousPattern(tailDecoded);
                            if (hit) {
                                decompressionFailed = true;
                            }
                        }
                    } catch (_) {
                        // 🛡️ Resilienza su stream /FlateDecode corrotti o non standard
                    }
                })();
            } catch (_) {
                await cleanupDecompression('init_error');
            }
        }

        try {
            let carryBytes = new Uint8Array(0);

            while (currentPos < sourceBlob.size) {
                if (abortSignal?.aborted || decompressionExceeded) {
                    const exitReason = decompressionExceeded ? 'decompression_limit_exceeded' : 'aborted';
                    await cleanupDecompression(exitReason);
                    return { malicious: false, malformed: false, nextAbsoluteOffset: currentPos };
                }

                const sliceEnd = Math.min(currentPos + chunkSize, sourceBlob.size);
                const sliceBuf = await sourceBlob.slice(currentPos, sliceEnd).arrayBuffer();
                const sliceBytes = new Uint8Array(sliceBuf);

                const combinedBytes = new Uint8Array(carryBytes.length + sliceBytes.length);
                combinedBytes.set(carryBytes, 0);
                combinedBytes.set(sliceBytes, carryBytes.length);

                const prevCarryLen = carryBytes.length;
                try { carryBytes.fill(0); } catch (_) {}
                try { sliceBytes.fill(0); } catch (_) {}

                const combinedText = decoder.decode(combinedBytes);
                const lowerCombined = combinedText.toLowerCase();
                const endStreamIdx = lowerCombined.indexOf('endstream');

                if (endStreamIdx !== -1) {
                    // 📍 Trovato `endstream`: estrae solo la porzione utile dello stream prima del marcatore
                    let payloadEndIdx = endStreamIdx;
                    if (payloadEndIdx > 0 && combinedText[payloadEndIdx - 1] === '\n') {
                        payloadEndIdx--;
                        if (payloadEndIdx > 0 && combinedText[payloadEndIdx - 1] === '\r') {
                            payloadEndIdx--;
                        }
                    } else if (payloadEndIdx > 0 && combinedText[payloadEndIdx - 1] === '\r') {
                        payloadEndIdx--;
                    }

                    const finalPayloadBytes = combinedBytes.subarray(0, Math.max(0, payloadEndIdx));

                    if (decompWriter && !decompressionExceeded && !decompressionFailed && finalPayloadBytes.byteLength > 0) {
                        try {
                            await decompWriter.write(new Uint8Array(finalPayloadBytes));
                        } catch (_) {}
                    }
                    await cleanupDecompression(null);

                    if (decompressionFailed) {
                        try { combinedBytes.fill(0); } catch (_) {}
                        return { malicious: true, malformed: false, nextAbsoluteOffset: currentPos };
                    }

                    if (!canDecompress && finalPayloadBytes.byteLength > 0) {
                        const rawStreamText = decoder.decode(finalPayloadBytes);
                        const hit = containsMaliciousPattern(rawStreamText);
                        if (hit) {
                            try { combinedBytes.fill(0); } catch (_) {}
                            return { malicious: true, malformed: false, nextAbsoluteOffset: currentPos };
                        }
                    }

                    nextAbsoluteOffset = currentPos - prevCarryLen + endStreamIdx + 9;
                    foundEndstream = true;

                    try { combinedBytes.fill(0); } catch (_) {}
                    carryBytes = new Uint8Array(0);
                    break;
                }

                // ➡️ `endstream` non ancora raggiunto: inoltra i byte sicuri (lasciando 16 byte di margine per `endstream`)
                const safeForwardLen = Math.max(0, combinedBytes.length - 16);
                const forwardBytes = combinedBytes.subarray(0, safeForwardLen);

                if (decompWriter && !decompressionExceeded && !decompressionFailed && forwardBytes.byteLength > 0) {
                    try {
                        await decompWriter.write(new Uint8Array(forwardBytes));
                    } catch (_) {}
                }

                if (decompressionFailed) {
                    await cleanupDecompression('malicious_pattern');
                    try { combinedBytes.fill(0); } catch (_) {}
                    return { malicious: true, malformed: false, nextAbsoluteOffset: currentPos };
                }

                if (!canDecompress && forwardBytes.byteLength > 0) {
                    const rawPartText = decoder.decode(forwardBytes);
                    const hit = containsMaliciousPattern(rawPartText);
                    if (hit) {
                        await cleanupDecompression('malicious_pattern');
                        try { combinedBytes.fill(0); } catch (_) {}
                        return { malicious: true, malformed: false, nextAbsoluteOffset: currentPos };
                    }
                }

                const nextCarry = new Uint8Array(combinedBytes.length - safeForwardLen);
                nextCarry.set(combinedBytes.subarray(safeForwardLen));
                try { combinedBytes.fill(0); } catch (_) {}
                carryBytes = nextCarry;

                currentPos = sliceEnd;
            }

            if (!foundEndstream) {
                await cleanupDecompression('eof_without_endstream');
                try { carryBytes.fill(0); } catch (_) {}
                return { malicious: false, malformed: true, nextAbsoluteOffset: sourceBlob.size };
            }

            return { malicious: false, malformed: false, nextAbsoluteOffset };
        } finally {
            await cleanupDecompression('finally_cleanup');
            overlapText = '';
        }
    };

    try {
        let mainType = (contentType || '').split('/')[0]?.toLowerCase() || '';
        let subType = (contentType || '').split('/')[1]?.split(';')[0]?.toLowerCase() || '';
        const minMap = CONFIG?.minSizeMap || {};
        const pdfConfig = minMap?.pdf || {};
        const universal = minMap.universal || { minAbsoluteByte: 64, tolerance: 0.05, timingNoiseMs: 50 };

        let isPdfContext = subType === 'pdf' || subType.includes('pkcs7') || subType.includes('p7m') ||
                             (contentType || '').toLowerCase().includes('pdf') ||
                             (contentType || '').toLowerCase().includes('pkcs7') ||
                             (contentType || '').toLowerCase().includes('p7m');

        const section = isPdfContext ? pdfConfig : (minMap[mainType] || minMap[subType] || minMap['code'] || universal);
        timingNoiseMs = section?.timingNoiseMs || universal?.timingNoiseMs || 50;

        if (input instanceof Response) {
            if (signal?.aborted || input.bodyUsed) return result;
            originalResponse = input;
            isResponseInput = true;
            encoding = input.headers.get('Content-Encoding');
            finalContentType = contentType || input.headers.get('Content-Type') || '';
            try {
                blob = await input.clone().blob();
            } catch (e) {
                // 🏴‍☠️ ANTI-PROFILING: rumore temporale su errore di lettura risposta
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                return result;
            }
        } else if (input instanceof Blob) {
            if (signal?.aborted) return result;
            isResponseInput = false;
            finalContentType = contentType || input.type || '';
            blob = input.slice(0, input.size, finalContentType);
        } else {
            // 🏴‍☠️ ANTI-PROFILING: rumore temporale su input non supportato
            await injectTimingNoise(startForensicTime, timingNoiseMs);
            return result;
        }

        if (!blob || !(blob instanceof Blob)) {
            await injectTimingNoise(startForensicTime, timingNoiseMs);
            return result;
        }

        mainType = finalContentType.split('/')[0]?.toLowerCase() || '';
        subType = finalContentType.split('/')[1]?.split(';')[0]?.toLowerCase() || '';

        const isTransformed = encoding !== null && encoding !== undefined && encoding !== '' && encoding.toLowerCase() !== 'identity';

        let minSize = section?.defaultMin || universal.minAbsoluteByte || 64;
        if (section) {
            const tolerance = section.tolerance || universal.tolerance || 0.1;
            const baseMin = section[subType] || section.defaultMin || section.default || universal.minAbsoluteByte || 64;
            minSize = (expectedSize > 0) ? (expectedSize * (1 - tolerance)) : baseMin;
        }
        if (isEncrypted || isTransformed) minSize = universal.minAbsoluteByte || 64;

        if (blob.size < minSize) {
            await injectTimingNoise(startForensicTime, timingNoiseMs);
            console.warn("⚠️ SW Forensics: Asset scartato per dimensione insufficiente", createCleanError("SizeCheckFailed", "Dimensione inferiore alla soglia minima"));
            return result;
        }

        // 🛡️ FASE 1: ANALISI MAGIC NUMBERS & SIGNATURES...
        if (!isEncrypted && !isTransformed) {
            const maxHeaderBytes = section?.maxHeaderBytes || universal?.maxHeaderBytes || 4096;
            const headerSliceSize = Math.min(blob.size, maxHeaderBytes);
            headerBuffer = await blob.slice(0, headerSliceSize).arrayBuffer();
            activeBuffers.push(headerBuffer);

            const headerBytes = new Uint8Array(headerBuffer);
            let headerText = new TextDecoder('iso-8859-1', { fatal: false }).decode(headerBytes);
            const headerHex = Array.from(headerBytes)
                .map(b => b.toString(16).padStart(2, '0'))
                .join('').toUpperCase();

            if (headerHex.startsWith('255044462D') || headerText.startsWith('%PDF-')) {
                isPdfContext = true;
            }

            const activeSection = isPdfContext ? pdfConfig : section;
            const isSvg = subType === 'svg' || finalContentType.includes('svg');
            const isRasterImage = ['image/png', 'image/webp', 'image/jpeg', 'image/avif'].some(t => finalContentType.includes(t)) || ['png', 'webp', 'jpg', 'jpeg', 'avif'].includes(subType);

            if (isSvg) {
                const svgSliceSize = Math.min(blob.size, activeSection?.maxSvgBytes || 65536);
                const svgBuffer = await blob.slice(0, svgSliceSize).arrayBuffer();
                activeBuffers.push(svgBuffer);
                const svgArray = new Uint8Array(svgBuffer);
                let svgText = new TextDecoder('utf-8', { fatal: false }).decode(svgArray).toLowerCase();

                const svgPats = activeSection?.svgPatterns || {};
                const forbiddenTags = svgPats.forbiddenTags || /<(script|foreignobject|embed|object|iframe)[\s>]/i;
                const forbiddenEvents = svgPats.forbiddenEvents || /\son\w+\s*=/i;
                const forbiddenUri = svgPats.forbiddenUri || /(href|xlink:href)\s*=\s*["']?\s*(javascript:|data:text\/html)/i;

                if (forbiddenTags.test(svgText) || forbiddenEvents.test(svgText) || forbiddenUri.test(svgText)) {
                    svgText = null;
                    await injectTimingNoise(startForensicTime, timingNoiseMs);
                    console.warn("⚠️ SW Security: Blocco SVG con elementi/handler non sicuri", createCleanError("SvgMalwareDetected", "Tag o evento ostile rilevato nell'SVG"));
                    return result;
                }
                svgText = null;
            }

            if (isRasterImage) {
                const sampleSize = Math.min(blob.size, activeSection?.maxRasterBytes || 65536);
                const sampleBuffer = await blob.slice(0, sampleSize).arrayBuffer();
                activeBuffers.push(sampleBuffer);
                const sampleArray = new Uint8Array(sampleBuffer);
                let bodyText = new TextDecoder('utf-8', { fatal: false }).decode(sampleArray).toLowerCase();

                if (bodyText.includes('<script') || bodyText.includes('javascript:') || bodyText.includes('data:text/html')) {
                    bodyText = null;
                    await injectTimingNoise(startForensicTime, timingNoiseMs);
                    console.warn("⚠️ SW Security: Blocco file poliglotta", createCleanError("PolyglotDetected", "Signature di codice eseguibile nei dati immagine"));
                    return result;
                }
                bodyText = null;
            }

            const isTextOrCode = finalContentType.includes('text/') ||
                                 finalContentType.includes('json') ||
                                 finalContentType.includes('javascript') ||
                                 finalContentType.includes('manifest') ||
                                 !activeSection?.magicNumbers?.header ||
                                 activeSection.magicNumbers.header.length === 0;

            const magicSource = isTextOrCode ? { header: [] } : (activeSection?.magicNumbers || {});
            const supportedSignatures = isTextOrCode ? [] : (activeSection?.supportedSignatures || []);

            if (activeSection && (magicSource?.header?.length > 0 || supportedSignatures.length > 0)) {
                if (signal?.aborted) {
                    headerText = null;
                    return result;
                }

                let hasValidSig = magicSource?.header?.some(sig => {
                    const cleanSig = sig.toUpperCase();
                    if (headerHex.startsWith(cleanSig)) return true;
                    try {
                        const literalStr = cleanSig.match(/.{1,2}/g).map(byte => String.fromCharCode(parseInt(byte, 16))).join('');
                        return headerText.startsWith(literalStr);
                    } catch (_) {
                        return false;
                    }
                }) || false;

                if (!hasValidSig && isPdfContext) {
                    hasValidSig = headerHex.startsWith('25504446') || headerText.startsWith('%PDF');
                }

                if (!hasValidSig && supportedSignatures.length > 0) {
                    hasValidSig = supportedSignatures.some(sigPattern => {
                        const patternLower = sigPattern.toLowerCase();
                        return headerText.toLowerCase().includes(patternLower) || finalContentType.toLowerCase().includes(patternLower);
                    });
                }

                if (!hasValidSig && !isPdfContext && (magicSource?.header?.length > 0 || supportedSignatures.length > 0)) {
                    headerText = null;
                    await injectTimingNoise(startForensicTime, timingNoiseMs);
                    console.warn("⚠️ SW Security: Firma header non valida", createCleanError("HeaderCheckFailed", "Mismatch firma binaria di testa"));
                    return result;
                }
            }
            headerText = null;
        }

        // 🛡️ FASE 2: ANALISI MARCATORI DI CODA.
        const activeSectionFooter = isPdfContext ? pdfConfig : section;
        const magicSourceFooter = activeSectionFooter?.magicNumbers;
        if (!isEncrypted && !isTransformed && (magicSourceFooter?.footer?.length > 0 || isPdfContext)) {
            if (signal?.aborted) return result;

            const maxFooterBytes = activeSectionFooter?.maxFooterBytes || universal?.maxFooterBytes || 16384;
            const fetchSize = Math.min(blob.size, maxFooterBytes);
            tailBuffer = await blob.slice(-fetchSize).arrayBuffer();
            activeBuffers.push(tailBuffer);

            const tailBytes = new Uint8Array(tailBuffer);
            const tailHex = Array.from(tailBytes)
                .map(b => b.toString(16).padStart(2, '0'))
                .join('').toUpperCase();
            let tailText = new TextDecoder('iso-8859-1', { fatal: false }).decode(tailBytes);

            let hasValidFooter = false;
            if (magicSourceFooter?.footer?.length > 0) {
                hasValidFooter = magicSourceFooter.footer.some(foot => {
                    const cleanFoot = foot.toUpperCase();
                    if (tailHex.includes(cleanFoot)) return true;
                    try {
                        const literalFoot = cleanFoot.match(/.{1,2}/g).map(byte => String.fromCharCode(parseInt(byte, 16))).join('');
                        return tailText.includes(literalFoot);
                    } catch (_) {
                        return false;
                    }
                });
            }

            if (!hasValidFooter && isPdfContext) {
                hasValidFooter = tailText.includes('%%EOF') || tailHex.includes('2525454F46');
            }

            const headerBytesCheck = headerBuffer ? new Uint8Array(headerBuffer) : new Uint8Array(0);
            let headerTextCheck = new TextDecoder('iso-8859-1', { fatal: false }).decode(headerBytesCheck);
            const headerHexCheck = Array.from(headerBytesCheck).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
            const isCadesWrapper = headerTextCheck.includes('smime.p7m') || headerHexCheck.startsWith('3082') || headerHexCheck.startsWith('3081');

            headerTextCheck = null;
            tailText = null;

            if (!hasValidFooter && !isCadesWrapper) {
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                console.warn("⚠️ SW Security: Firma footer fallita", createCleanError("FooterCheckFailed", "Marcatore %%EOF non trovato nella coda del file"));
                return result;
            }
        }

        // 🛡️ FASE 3: ANALISI PROFONDA PDF (STRUTTURA + STREAM MULTI-CHUNK IN STREAMING).
        if (!isEncrypted && !isTransformed && isPdfContext) {
            if (signal?.aborted) return result;

            const configPdfPatterns = (pdfConfig.pdfMaliciousPatterns || [
                '/javascript', '/js', '/launch', '/submitform', '/importdata', '/uricall'
            ]).map(p => p.toLowerCase());

            const MAX_DECOMPRESSED_STREAM_SIZE = 50 * 1024 * 1024; // 50 MB tetto massimo

            // ⏳💤 Attende che l'Event Loop sia libero prima di avviare la scansione profonda
            if (typeof waitTillIdle === 'function') {
                const idleMin = pdfConfig.idleMinMs || 200;
                const idleTimeout = pdfConfig.idleTimeoutMs || 8000;
                await waitTillIdle(idleMin, idleTimeout);
            }

            const CHUNK_SIZE = pdfConfig.chunkSize || (1024 * 1024);
            const OVERLAP_SIZE = pdfConfig.overlapSize || 4096;
            let offset = 0;
            let chunkStartTime = performance.now();

            while (offset < blob.size) {
                if (signal?.aborted) return result;

                // ⏳💤 Cede il controllo all'Event Loop se il ciclo supera la soglia di 50 ms
                if (performance.now() - chunkStartTime > 50) {
                    if (typeof waitTillIdle === 'function') {
                        await waitTillIdle(10, 500);
                    }
                    chunkStartTime = performance.now();
                }

                let chunkBuffer = null;
                const chunkBuffersToClean = [];
                let rawChunkText = null;
                let pdfStructureOnly = "";
                let nextOffsetOverride = null;

                try {
                    const end = Math.min(offset + CHUNK_SIZE, blob.size);
                    chunkBuffer = await blob.slice(offset, end).arrayBuffer();
                    chunkBuffersToClean.push(chunkBuffer);
                    const chunkArray = new Uint8Array(chunkBuffer);

                    rawChunkText = new TextDecoder('iso-8859-1', { fatal: false }).decode(chunkArray);
                    const lowerRawChunk = rawChunkText.toLowerCase();

                    // 🔍 Estrae la struttura PDF fuori dagli stream per il controllo comandi/pattern strutturali
                    let structPos = 0;
                    while (structPos < rawChunkText.length) {
                        const sIdx = lowerRawChunk.indexOf('stream', structPos);
                        if (sIdx === -1) {
                            pdfStructureOnly += rawChunkText.substring(structPos);
                            break;
                        }
                        const prevChar = sIdx > 0 ? rawChunkText[sIdx - 1] : '';
                        const nextChar = sIdx + 6 < rawChunkText.length ? rawChunkText[sIdx + 6] : '';
                        const isPrevWordChar = /[a-zA-Z0-9_]/.test(prevChar);
                        const isValidStreamBoundary = !isPrevWordChar && (
                            nextChar === '\r' || nextChar === '\n' || nextChar === ' ' || nextChar === '\t' || sIdx + 6 === rawChunkText.length
                        );

                        if (!isValidStreamBoundary) {
                            pdfStructureOnly += rawChunkText.substring(structPos, sIdx + 6);
                            structPos = sIdx + 6;
                            continue;
                        }

                        pdfStructureOnly += rawChunkText.substring(structPos, sIdx);
                        let dataStartIdx = sIdx + 6;
                        if (rawChunkText[dataStartIdx] === '\r') dataStartIdx++;
                        if (rawChunkText[dataStartIdx] === '\n') dataStartIdx++;

                        const eIdx = lowerRawChunk.indexOf('endstream', dataStartIdx);
                        if (eIdx !== -1) {
                            structPos = eIdx + 9;
                        } else {
                            // 🌊 Lo stream prosegue oltre il blocco corrente da 1 MB: lo scansione in streaming fino a `endstream`
                            const streamAbsStart = offset + dataStartIdx;
                            const streamCtx = rawChunkText.substring(Math.max(0, sIdx - 300), sIdx).toLowerCase();
                            const compressedFlag = streamCtx.includes('/flatedecode');

                            const streamReport = await scanPdfStreamStreaming(
                                blob,
                                streamAbsStart,
                                CHUNK_SIZE,
                                MAX_DECOMPRESSED_STREAM_SIZE,
                                configPdfPatterns,
                                compressedFlag,
                                signal
                            );

                            if (streamReport.malicious) {
                                // 🏴‍☠️ ANTI-PROFILING: rumore temporale su payload malevolo rilevato in stream multi-chunk
                                await injectTimingNoise(startForensicTime, timingNoiseMs);
                                console.warn("⚠️ SW Security: Payload attivo rilevato in stream PDF multi-chunk", createCleanError("PdfPatternDetected", "Pattern ostile rilevato nello stream PDF"));
                                return result;
                            }

                            if (streamReport.malformed) {
                                // 🏴‍☠️ ANTI-PROFILING: rumore temporale su PDF malformato (stream senza `endstream` fino a EOF)
                                await injectTimingNoise(startForensicTime, timingNoiseMs);
                                console.warn("⚠️ SW Security: PDF malformato - stream privo di endstream fino a EOF", createCleanError("MalformedPdfStream", "Marcatore endstream assente prima di EOF"));
                                return result;
                            }
                            
                            // 🎯 Salva il riallineamento dopo `endstream`.
                        nextOffsetOverride = streamReport.nextAbsoluteOffset;
                        structPos = rawChunkText.length;
                        break;

                        }
                    }

                    pdfStructureOnly = pdfStructureOnly.toLowerCase();
                    pdfStructureOnly = pdfStructureOnly.replace(/#([0-9a-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)).toLowerCase());
                    pdfStructureOnly = pdfStructureOnly.replace(/\/\*[\s\S]*?\*\//g, '');
                    pdfStructureOnly = pdfStructureOnly.replace(/\s+/g, ' ');

                    for (const pattern of configPdfPatterns) {
                        if (pdfStructureOnly.includes(pattern)) {
                            const patternIdx = pdfStructureOnly.indexOf(pattern);
                            const surroundingContext = pdfStructureOnly.substring(
                                Math.max(0, patternIdx - 15),
                                Math.min(pdfStructureOnly.length, patternIdx + pattern.length + 15)
                            );

                            const isStructuralCommand = surroundingContext.includes('/') ||
                                                          surroundingContext.includes('<<') ||
                                                          surroundingContext.includes('>>') ||
                                                          surroundingContext.includes('obj');

                            if (isStructuralCommand) {
                                await injectTimingNoise(startForensicTime, timingNoiseMs);
                                console.warn("⚠️ SW Security: Pattern ostile strutturale nel PDF", createCleanError("PdfPatternDetected", `Pattern strutturale: ${pattern}`));
                                return result;
                            }
                        }
                    }

                    // 🔬 Scansione degli stream completi all'interno del blocco corrente (con verifica carattere precedente)
                    let pos = 0;
                    while (pos < chunkArray.length) {
                        const streamMarkerIdx = lowerRawChunk.indexOf('stream', pos);
                        if (streamMarkerIdx === -1) break;

                        const prevChar = streamMarkerIdx > 0 ? rawChunkText[streamMarkerIdx - 1] : '';
                        const nextChar = streamMarkerIdx + 6 < rawChunkText.length ? rawChunkText[streamMarkerIdx + 6] : '';
                        const isPrevWordChar = /[a-zA-Z0-9_]/.test(prevChar);

                        if (isPrevWordChar || (nextChar !== '\r' && nextChar !== '\n' && nextChar !== ' ' && nextChar !== '\t' && streamMarkerIdx + 6 < rawChunkText.length)) {
                            pos = streamMarkerIdx + 6;
                            continue;
                        }

                        let streamStartCharIdx = streamMarkerIdx + 6;
                        if (rawChunkText[streamStartCharIdx] === '\r') streamStartCharIdx++;
                        if (rawChunkText[streamStartCharIdx] === '\n') streamStartCharIdx++;

                        const endStreamIdx = lowerRawChunk.indexOf('endstream', streamStartCharIdx);
                        if (endStreamIdx === -1) {
                            pos = streamMarkerIdx + 6;
                            continue;
                        }

                        let streamEndCharIdx = endStreamIdx;
                        if (streamEndCharIdx > streamStartCharIdx && rawChunkText[streamEndCharIdx - 1] === '\n') {
                            streamEndCharIdx--;
                            if (streamEndCharIdx > streamStartCharIdx && rawChunkText[streamEndCharIdx - 1] === '\r') {
                                streamEndCharIdx--;
                            }
                        } else if (streamEndCharIdx > streamStartCharIdx && rawChunkText[streamEndCharIdx - 1] === '\r') {
                            streamEndCharIdx--;
                        }

                        const streamStartByte = streamStartCharIdx;
                        const streamEndByte = streamEndCharIdx;

                        const streamContext = rawChunkText.substring(Math.max(0, streamMarkerIdx - 300), streamMarkerIdx).toLowerCase();
                        const isCompressedStream = streamContext.includes('/flatedecode');

                        if (streamEndByte > streamStartByte) {
                            const streamAbsStart = offset + streamStartByte;
                            const streamReport = await scanPdfStreamStreaming(
                                blob,
                                streamAbsStart,
                                CHUNK_SIZE,
                                MAX_DECOMPRESSED_STREAM_SIZE,
                                configPdfPatterns,
                                isCompressedStream,
                                signal
                            );

                            if (streamReport.malicious) {
                                await injectTimingNoise(startForensicTime, timingNoiseMs);
                                console.warn("⚠️ SW Security: Payload attivo in stream decompresso", createCleanError("PdfPatternDetected", "Script attivo rilevato nello stream PDF"));
                                return result;
                            }
                        }

                        pos = endStreamIdx + 9;
                    }
                    if (nextOffsetOverride !== null) {
                        offset = nextOffsetOverride;
                    } else {
                        if (end >= blob.size) break;
                        offset = Math.max(0, end - OVERLAP_SIZE);
                    }
                } finally {
                    // 🧹 BONIFICA RAM: rilascia riferimenti testuali e azzera i buffer temporanei del chunk
                    rawChunkText = null;
                    pdfStructureOnly = null;
                    while (chunkBuffersToClean.length > 0) {
                        const buf = chunkBuffersToClean.pop();
                        if (buf) {
                            try { new Uint8Array(buf).fill(0); } catch (_) {}
                        }
                    }
                }
            }
        }

        if (signal?.aborted) return result;

        result.valid = true;
        result.blob = blob;

        if (isResponseInput) {
            result.response = originalResponse ? new Response(blob, {
                status: originalResponse.status,
                statusText: originalResponse.statusText,
                headers: new Headers(originalResponse.headers)
            }) : new Response(blob, {
                status: 200,
                statusText: 'OK',
                headers: { 'Content-Type': finalContentType || 'application/pdf' }
            });
        } else {
            result.response = null;
        }

        Object.freeze(result);
        return result;

    } catch (e) {
        // 🏴‍☠️ ANTI-PROFILING: rumore temporale uniforme anche sulle eccezioni non gestite
        await injectTimingNoise(startForensicTime, timingNoiseMs);
        return { valid: false, blob: null, response: null };
    } finally {
        wipeRAM();
    }
};
Object.freeze(isValidBlob);

/** v2.5
 * 🧲 SONDA TECNICA HEAD: Pre-ispezione preventiva delle risorse (Anti-MIME Sniffing).
 * Interroga l'endpoint remoto tramite metodo HEAD leggero per estrarre la dimensione nominale (Content-Length) ed il tipo MIME dichiarato dal server.
 * Interrompe l'esecuzione via AbortController in caso di superamento della soglia massima di latenza di 2.5 secondi.
 * @param {string} url - URI telematico della risorsa remota da scansionare.
 * @param {Object|null} rules - Configurazione dei vincoli e tolleranze estratti da CONFIG.minSizeMap.
 * @param {boolean} rules.useHeadProbe - Flag di abilitazione per l'attivazione della sonda HEAD.
 * @returns {Promise<{ok: boolean, size: number, type: string}>} Struttura di audit contenente lo stato del server, la dimensione in byte (-1 se assente) e il Content-Type.
 */
const performProbe = async (url, rules) => {

    const cleanUrlLower = url.split('?')[0].toLowerCase();

    // Elenco delle chiavi di configurazione strutturale da ignorare
    const codeConfigKeys = ['magicNumbers', 'useHeadProbe', 'tolerance', 'defaultMin', 'timingNoiseMs'];

    // Estrae dinamicamente le estensioni valide direttamente dal CONFIG.minSizeMap.code
    const codeExtensions = CONFIG.minSizeMap.code ?
        Object.keys(CONFIG.minSizeMap.code)
            .filter(k => !codeConfigKeys.includes(k))
            .map(k => k.toLowerCase()) : [];

    // Verifica se l'URL è la root o appartiene a un'estensione configurata nel blocco 'code'
    const isCodeOrCore = cleanUrlLower.endsWith('/') ||
                         codeExtensions.some(ext => cleanUrlLower.endsWith('.' + ext));

    // Salta la sonda HEAD per la root e per qualsiasi file di codice configurato
    if (!rules || rules.useHeadProbe === false || isCodeOrCore) {
        return { ok: true, size: 0, type: '' };
    }

	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), 2500);
    try {
        const probe = await fetch(url, {
            method: 'HEAD',
            cache: 'no-cache',
            mode: 'cors',
			signal: syncAbortController ?
					AbortSignal.any([syncAbortController.signal, controller.signal]) :
					controller.signal
        });
        clearTimeout(timeoutId);
        if (probe.ok && probe.status === 200) {
            const contentLength = probe.headers.get('Content-Length');
            const contentType = (probe.headers.get('Content-Type') || '').toLowerCase();

            const size = contentLength ? parseInt(contentLength, 10) : -1;
            return {
                ok: true,
                size: size,
                type: contentType
            };
        }
    } catch (e) {
        if (e.name === 'AbortError') {
            console.info(`🧲⚠️ SW: Sonda HEAD in timeout >= 2.5s per ${url}. Procedo con download.`);
        } else {
            console.info(`🧲❌ SW: Sonda HEAD fallita (CORS o Rete) per ${url}.`);
        }
    } finally {
        clearTimeout(timeoutId);
    }

    return {
        ok: CONFIG.minSizeMap.universal?.fallbackToGet ?? true,
        size: 0,
        type: ''
    };
};
Object.freeze(performProbe);

// 📄⚙️ Definizione globale iniziale dei file core (dichiarata PRIMA di normalize() per evitare la TDZ).
// Valori già normalizzati: nessuna chiamata a normalize() in fase di inizializzazione.
let activeCoreAssets = [
    BASE_PATH,
    BASE_PATH + 'index.html'
];

/**
 * 🔗 FLUSSI: Normalizzatore Strict degli URI Telematici.
 * Converte e depura qualsiasi stringa di percorso o URL in un cammino assoluto sterile privo di parametri di query superflui o doppi slash (//).
 * Reinstalla l'instradamento d'ufficio verso l'entrypoint index.html in caso di corrispondenza esatta con la radice (ROOT).
 * @param {string} url - Stringa grezza o percorso telematico intercettato dal network o dal database.
 * @returns {string} Percorso pulito e standardizzato per le chiavi di indicizzazione del database delle cache.
 */
const normalize = (url) => {
    if (!url || typeof url !== 'string' || url.startsWith('data:')) return url;

    try {
        // Pulizia preliminare: rimuove eventuali ./ superflui all'inizio per evitare conflitti nel resolver
        let cleanInput = url.trim();
        if (cleanInput.startsWith('./')) {
            cleanInput = cleanInput.substring(2);
        }

        // Se il path è assoluto rispetto alla root o relativo, lo ancoriamo in modo sicuro a CONFIG.ROOT
        const baseSafe = new URL(CONFIG.ROOT, self.location.origin).href;
        const resolved = new URL(cleanInput, baseSafe);
        let cleanPath = resolved.pathname.replace(/\/+/g, '/');

        const rootNormalized = CONFIG.ROOT.replace(/\/+/g, '/');
        
        // Se punta alla root o è vuoto/solo slash, restituisce l'entrypoint principale (.html)
        if (cleanPath === rootNormalized || cleanPath === rootNormalized + '/' || cleanPath === '/') {
            const coreList = (typeof activeCoreAssets !== 'undefined' && Array.isArray(activeCoreAssets)) 
                ? activeCoreAssets 
                : [CONFIG.ROOT, CONFIG.ROOT + 'index.html'];
            
            const mainEntry = coreList.find(asset => asset.toLowerCase().includes('.html')) || (CONFIG.ROOT + 'index.html');
            
            // Risolviamo anche l'entrypoint principale in modo assoluto
            const resolvedMain = new URL(mainEntry.startsWith('./') ? mainEntry.substring(2) : mainEntry, baseSafe);
            return resolvedMain.pathname.replace(/\/+/g, '/');
        }

        return cleanPath;
    } catch (e) {
        return url.split('?')[0].replace(/\/+/g, '/');
    }
};
Object.freeze(normalize);

/**
 * 📥🚀 Smart Download Differito con Profilazione Dinamica.
 * Gestisce l'allineamento degli asset core e dinamici applicando le barriere di controllo
 * del network profile. Integra la crittografia asincrona nativa prima dello storage finale,
 * supportando una chiave di sync dedicata per non interrompere i download massivi se la
 * sessione standard scade durante il ciclo attivo.
 * @param {string} url - Endpoint telematico della risorsa da storicizzare.
 * @param {Cache} cache - Riferimento all'istanza di destinazione (Bunker o Magazzino).
 * @param {boolean} [isCore=false] - Flag di marcatura per file critici di infrastruttura.
 * @param {string} [version=''] - Marcatore di versione telematico per l'audit di tracciabilità.
 * @param {number} [probeSize=0] - Dimensione preventiva ricavata da sonda HEAD.
 * @param {CryptoKey|null} [syncKey=null] - Chiave AES-GCM dedicata al sync attivo; se valida e non abortita evita il blocco per scadenza TTL di sessione durante il download massivo.
 * @returns {Promise<string|boolean>} Stato finale dell'operazione ("DOWNLOADED", "ALREADY_OK", "variant_new" o false).
 */
const smartDownload = async (url, cache, isCore = false, version = '', probeSize = 0, syncKey = null) => {
    // ⏱️ Marcatore di rete.
    const startNetworkTime = performance.now();
    const cleanKey = normalize(url);
    let isEncrypted = false;
    // 🛑 Verifica se il sync o l'intero worker sono stati abortiti (es. LOCK_VAULT o distruzione cache)
    const isSyncAborted = () => Boolean(syncAbortController?.signal?.aborted || globalAbortController?.signal?.aborted);
    // 🔑 La chiave dedicata di sync resta valida solo finché il processo di sync non viene abortito
    const hasActiveSyncKey = Boolean(syncKey && !isSyncAborted());

    if (!hasActiveSyncKey) {
        const isVaultReady = await verifyVaultIntegrity();
        if (!isVaultReady || !encryptionKey) {
            throw new Error("VAULT_LOCKED_NO_KEY");
        }
    }
    const existing = await cache.match(cleanKey);
    if (existing) {
        const cachedVersion = existing.headers.get('X-PWA-Version');
        isEncrypted = existing.headers.get('X-PWA-Encrypted') === 'true';

        if (!isCore) {
            try {
                const blob = await existing.blob();

                if ((await isValidBlob(blob, existing.headers.get('Content-Type'), 0, isEncrypted, syncAbortController?.signal)).valid) {
                    return "ALREADY_OK";
                }
            } catch (e) {
                // 🛡️⏱️ INNESTO: 🪝
                await injectTimingNoise(startNetworkTime, 50);
            }
        }

        if (isCore) {

            if (version && cachedVersion === version.toString()) {
                return "ALREADY_OK";
            }

            const profile = getNetworkProfile(self.navigator);
            // 🛡️ ADATTAMENTO DINAMICO: Il timeout segue il profilo...
            const dynamicTimeout = (profile.timeout * 1000);
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), dynamicTimeout);
            try {
				const fetchSignal = syncAbortController
                ? AbortSignal.any([syncAbortController?.signal, controller?.signal])
                : controller?.signal;
                const head = await fetch(url, {
					method: 'HEAD',
                    cache: 'no-store',
                    headers: { 'Cache-Control': 'no-cache' },
                    mode: 'cors',
                    signal: fetchSignal
                });
                clearTimeout(timeoutId);
                const serverLastMod = head.headers.get('Last-Modified');
                const localLastMod = existing.headers.get('X-PWA-LastMod');
                if (serverLastMod && localLastMod && serverLastMod === localLastMod) {
                    return "ALREADY_OK";
                }
            } catch (e) {
                clearTimeout(timeoutId);
                // 🛡️⏱️ INNESTO: 🪝
                await injectTimingNoise(startNetworkTime, 50);
                return "ALREADY_OK";
            }
        }

        await cache.delete(cleanKey);
    }

    // Se l'URL termina con '/' o non ha punti (es. la root '/demo/'), è l'index HTML principale
    const cleanUrlForExt = url.split('?')[0];
    const isRootOrHtml = cleanUrlForExt.endsWith('/') || !cleanUrlForExt.includes('.');
    const ext = isRootOrHtml ? 'html' : cleanUrlForExt.split('.').pop().toLowerCase();

    // Estrae in modo dinamico le regole dal blocco 'code' del config
    const codeConfigKeys = ['magicNumbers', 'useHeadProbe', 'tolerance', 'defaultMin', 'timingNoiseMs'];
    const isCodeExt = CONFIG.minSizeMap.code &&
                      CONFIG.minSizeMap.code[ext] !== undefined &&
                      !codeConfigKeys.includes(ext);

    const rules = isCodeExt ? CONFIG.minSizeMap.code :
                  (CONFIG.minSizeMap[ext] ||
                  (CONFIG.extensions.includes(ext) ? CONFIG.minSizeMap[ext === 'pdf' ? 'pdf' : 'image'] : null) ||
                  CONFIG.minSizeMap.universal);

    // 🔐 HARDENING LIVELLO INTERNO:
    if (rules) Object.freeze(rules);

    let finalProbeSize = probeSize;
    if (finalProbeSize === 0) {
        const probeResult = await performProbe(url, rules);
        if (!probeResult.ok && !rules.fallbackToGet) return false;
        finalProbeSize = probeResult.size;
    }

    const tryDL = async (targetUrl, useRetries = true, currentProbeSize = 0) => {
        const { maxRetries, timeWaitSec } = CONFIG.networkResilient;
        const attempts = useRetries ? maxRetries : 0;
        const profile = getNetworkProfile(self.navigator);
        for (let attempt = 0; attempt <= attempts; attempt++) {
            if (syncAbortController?.signal.aborted) return false;
            // 🛡️ ADATTAMENTO DINAMICO: Il timeout segue il profilo...
			const dynamicTimeout = (profile.timeout * 1000);
			const controller = new AbortController();
			const timeoutId = setTimeout(() => controller.abort(), dynamicTimeout);

            const fetchSignal = syncAbortController
                ? AbortSignal.any([syncAbortController?.signal, controller?.signal])
                : controller?.signal;
            try {
                if (attempt > 0) await sleep(timeWaitSec * 1000);
                const fetchUrl = targetUrl.includes('?') ? `${targetUrl}&cb=${Date.now()}` : `${targetUrl}?cb=${Date.now()}`;

                const r = await fetch(fetchUrl, {
                    cache: 'no-store',
                    headers: { 'Cache-Control': 'no-cache' },
                    mode: 'cors',
                    signal: fetchSignal
                });
                clearTimeout(timeoutId);
                if (r.ok || r.status === 304) {
                    try {
                        const contentType = r.headers.get('Content-Type') || '';

                        const expectedSize = parseInt(r.headers.get('Content-Length') || (currentProbeSize > 0 ? currentProbeSize : 0), 10);

                        const check = await isValidBlob(r, contentType, expectedSize, isEncrypted, fetchSignal);
                        if (!check.valid) {
                            // 🧼 BONIFICA DISTRUTTIVA: Polverizzazione immediata del payload malevolo in RAM prima del crash controllato
                            try {
                                const badBlob = check.blob || (r.clone ? await r.clone().blob() : null);
                                if (badBlob) {
                                    const badBuffer = await badBlob.arrayBuffer();
									new Uint8Array(badBuffer).fill(0);
                                }
                            } catch (clearErr) {
                                // 🛡️⏱️ INNESTO: 🪝
                                await injectTimingNoise(startNetworkTime, 50);
                                console.warn("🔬⚠️ SW Forensic: Errore durante la bonifica d'emergenza 🧼🚨", clearErr);
                            }
                            // 🏴‍☠️ ANTI-PROFILING: Lancio di un errore asettico privo di Stack Trace per accecare l'attaccante
                            const cleanError = new Error(`Integrità/DNA Fallito per ${targetUrl}`);
                            Object.defineProperty(cleanError, 'stack', { value: undefined, configurable: false, writable: false });
                            Object.freeze(cleanError);
                            throw cleanError;
                        }


						let finalBlob = check.blob;
						const newHeaders = new Headers(r.headers);
						if (version) newHeaders.set('X-PWA-Version', version.toString());
						newHeaders.set('X-PWA-Date', Date.now().toString());
						const lastMod = r.headers.get('Last-Modified');
						if (lastMod) newHeaders.set('X-PWA-LastMod', lastMod);

						// 🔐 Usa la chiave dedicata di sync (se ancora non abortita) oppure la chiave attiva globale
						const keyToUse = hasActiveSyncKey
							? (!isSyncAborted() ? syncKey : null)
							: encryptionKey;

						if (keyToUse) {
							finalBlob = await encryptBlob(finalBlob, keyToUse);
							newHeaders.set('X-PWA-Encrypted', 'true');
						}

						try {
							await cache.put(cleanKey, new Response(finalBlob, { status: 200, headers: newHeaders }));
							console.info(`📦🛡️ SW: Risorsa validata e salvata: ${targetUrl}`);
						} catch (cacheError) {
							if (await QuotaExceeded_User_Assets(cacheError) !== false) {
								try {
									await cache.put(cleanKey, new Response(finalBlob, { status: 200, headers: newHeaders }));
									console.info(`📦🛡️ SW: Risorsa salvata con successo dopo 🧹 pulizia: ${targetUrl}`);
								} catch (retryError) {
								    // 🪝🛡️⏱️ INNESTO:
								    await injectTimingNoise(startNetworkTime, 50);
									// 🏴‍☠️ ACCECAMENTO SUL RETRY:
									const cleanRetryErr = {};
									Object.defineProperties(cleanRetryErr, {
										name: { value: "FatalCacheStorageError", enumerable: true },
										message: { value: "Saturazione persistente o violazione del perimetro di archiviazione", enumerable: true },
										stack: { value: undefined, configurable: false, writable: false, enumerable: false }
									});
									Object.freeze(cleanRetryErr);

									console.error("🧹❌ SW: Fallimento critico anche dopo pulizia:", cleanRetryErr);
									throw cleanRetryErr;
								}
							} else {
							    // 🪝🛡️⏱️ INNESTO:
							    await injectTimingNoise(startNetworkTime, 50);
								throw cacheError;
							}
						} finally {
							// 🪝🛡️⏱️ INNESTO:
								await injectTimingNoise(startNetworkTime, 50);
							}

                        const uCache = await caches.open(CONFIG.userCacheName);
                        await uCache.delete(cleanKey);

                        return "DOWNLOADED";
                    } catch (e) {
                        // 🛡️⏱️ INNESTO: 🪝
                        await injectTimingNoise(startNetworkTime, 50);
                        console.info(`🔍⚠️ SW: Scarto tecnico su ${targetUrl} -> ${e.message}`);
                        return false;
                    }
                }
                if (r.status === 404) break;
            } catch (e) {
                // 🛡️⏱️ INNESTO: 🪝
                await injectTimingNoise(startNetworkTime, 50);
                clearTimeout(timeoutId);

                if (!(await checkRealOnline('sync'))) {
                    throw new Error("PWA_Offline");
                }
            }
        }
        return false;
    };
    // 🔐 HARDENING LIVELLO INTERNO:
    Object.freeze(tryDL);

    const res = await tryDL(url, true, finalProbeSize);
    if (res === "DOWNLOADED") return "DOWNLOADED";
	if (res === "ALREADY_OK") return "ALREADY_OK";

	if (res === false) {
		const dotIdx = url.lastIndexOf('.');
		if (dotIdx !== -1) {
			const basePath = url.substring(0, dotIdx);
			for (let variantExt of CONFIG.extensions) {
				if (syncAbortController?.signal.aborted) return false;
				const alt = basePath + '.' + variantExt;
				if (alt !== url) {
					const altRes = await tryDL(alt, false, 0);
					if (altRes === "DOWNLOADED") return "variant_new";
				}
			}
		}
	}
    return false;
};
Object.freeze(smartDownload);

/**
 * 📡 Calcolo empirico del profilo del canale.
 * Analizza le metriche hardware fornite dal modulo Network Information API (RTT e Downlink).
 * @param {WorkerNavigator} [nav=self.navigator] - Interfaccia di profilazione del browser.
 * @returns {{limit: number, timeout: number}} Struttura dati del profilo di rete attivo.
 */
const getNetworkProfile = (nav) => {
    const profiles = CONFIG.networkResilient.profiles;
    if (!nav || !nav.connection) return profiles['Medium'];
    const conn = nav.connection;
    const downlink = parseFloat(conn.downlink || 0);
    const eff = String(conn.effectiveType || '').toLowerCase();
    let score = 0;
    let status = '';

    if (downlink >= 15)       score += 70;
    else if (downlink >= 5)   score += 50;
    else if (downlink >= 1.5) score += 30;
    else if (downlink >= 0.4) score += 20;
    else if (downlink >= 0.2) score += 10;

    if (eff.includes('4g'))      score += 20;
    else if (eff.includes('3g')) score += 10;
    else if (eff.includes('2g')) score += 5;

    if (score >= 80)      status = 'Ultrafast';
    else if (score >= 55) status = 'Fast';
    else if (score >= 35) status = 'Medium';
    else if (score >= 20) status = 'Low';
    else                  status = 'Verylow';

    if (downlink >= 0.20 && downlink < 0.4) {
        status = 'Low';
    }

    if (downlink > 0 && downlink < 0.20) {
        status = 'Verylow';
    }

    if (!nav.onLine) status = 'Verylow';

    return profiles[status] || profiles['Medium'];
};
Object.freeze(getNetworkProfile);

/**
 * 🔀 VERIFICA CONNETTIVITÀ: Controllo di soglia reale (Anti-Lie-Fi).
 * Interroga un endpoint tramite richiesta HEAD leggera per assicurarsi che internet sia operativo.
 * @returns {Promise<boolean>} Esito formale dello stato di connettività reale.
 */
const checkRealOnline = async (mode = 'fetch') => {
    const netProfile = getNetworkProfile(self.navigator);
    const profiles = CONFIG.networkResilient.profiles;
    const profileName = Object.keys(profiles).find(key =>
        profiles[key].limit === netProfile.limit &&
        profiles[key].timeout === netProfile.timeout
    ) || 'Medium';

    let timeoutMs = 3000;
    if (mode === 'sync') {
        if (self.navigator.connection && self.navigator.connection.saveData) return false;
        timeoutMs = Math.min(netProfile.timeout * 1000, 15000);
    } else {
        timeoutMs = (profileName === 'Fast' || profileName === 'Ultrafast') ? 2500 : 5500;
    }
    
    let tId = null;
    try {
        const controller = new AbortController();
        tId = setTimeout(() => controller.abort(), timeoutMs);
        const cleanBase = BASE_PATH.endsWith('/') ? BASE_PATH : `${BASE_PATH}/`;
        const testUrl = `${cleanBase}?t=${Date.now()}`;
        
        await fetch(testUrl, {
            method: 'HEAD',
            cache: 'no-store',
            mode: 'no-cors',signal: syncAbortController ?
            AbortSignal.any([syncAbortController?.signal, controller?.signal]) :
            controller?.signal
        });

        return true;

    } catch (e) {
        console.log(`🌐❌ SW: Offline in ${mode} (Profilo: ${profileName}) - Errore: ${e.message}`);
        return false;
    } finally {
        if (tId) clearTimeout(tId);
    }
};
Object.freeze(checkRealOnline);

/**
 * 📡 REGISTRO DI CANALE: Canale di Comunicazione Inter-Processo (IPC / PostMessage).
 * Intercetta i comandi operativi e i payload relazionali trasmessi dal frontend.
 * Gestisce l'attivazione dei cicli di Smart Sync, le verifiche temporizzate del caveau,
 * l'estrazione crittografica delle chiavi e la cancellazione d'urgenza dei registri.
 * @param {ExtendableMessageEvent} e - Evento di messaggistica intercettato contenente il comando (e.data.type).
 */
let isNewInstallation = false;
let isSyncing = false;
let isScannerRunning = false;

// 🔒 Coda sequenziale (Mutex) per serializzare i tentativi PIN ed evitare race condition sui 3 errori
let pinOperationQueue = Promise.resolve();
const enqueuePinOperation = (task) => {
    const run = pinOperationQueue.then(() => task());
    pinOperationQueue = run.catch(() => {});
    return run;
};
Object.freeze(enqueuePinOperation);

self.addEventListener('message', (event) => {
    // 🛃️ ORIGIN GUARD: Blocca solo origini esplicitamente diverse da self.origin
    if (event.origin && event.origin !== self.origin) return;

    // 🔍 Controllo coerente sul client mittente (se l'URL è esposto)
    if (event.source && typeof event.source.url === 'string' && event.source.url) {
        try {
            if (new URL(event.source.url).origin !== self.origin) return;
        } catch (_) {
            return;
        }
    }

    // 🔍☑️ PAYLOAD VALIDATION: Verifica struttura, tipo e presenza nei comandi autorizzati
    if (!event?.data || typeof event?.data !== 'object' || !CONFIG.ALLOWED_IPC_TYPES.includes(event?.data?.type)) {
        console.warn("⚠️ SW: Errore durante l'elaborazione del messaggio IPC");
        return;
    }
    const eventDataSnapshot = event.data;

    // ✅ Tutto il lavoro asincrono è agganciato a waitUntil: il worker non viene terminato a metà.
    event.waitUntil((async () => {

        /**
         * 🔒🛑 Blocca immediatamente il caveau rimuovendo la Master Key dalla RAM,
         * azzerando l'ancora temporale di verifica, invalidando la sessione persistita
         * (`purgeSessionKey`), interrompendo eventuali sincronizzazioni attive e notificando
         * tutti i client con l'evento `VAULT_LOCKED`.
         * @returns {Promise<void>} Completa il blocco della sessione e notifica i client connessi.
         */
        if (eventDataSnapshot.type === 'LOCK_VAULT') {
            encryptionKey = null;
            lastVaultCheck = 0;

            try {
                if (syncAbortController && typeof syncAbortController.abort === 'function') {
                    syncAbortController.abort();
                }
            } catch (_) {}

            try {
                await purgeSessionKey();
            } catch (_) {}

            try {
                const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
                clientsList.forEach(c => {
                    try {
                        c.postMessage({ type: 'VAULT_LOCKED' });
                    } catch (_) {}
                });
            } catch (_) {}

            console.info("🔒 SW: Sessione terminata. Master Key rimossa dalla RAM.");
            return;
        }

        /**
         * 📡🔐 Verifica e allinea lo stato operativo del caveau (chiave in RAM, sessione persistita
         * con TTL e presenza della configurazione su IndexedDB) e invia l'esito `VAULT_STATUS_RESULT`
         * al client mittente preservando la compatibilità con chiavi legacy, PRF e lock concorrenti.
         * @returns {Promise<void>} Completa la verifica di stato e notifica il mittente via `postMessage`.
         */
        if (eventDataSnapshot.type === 'CHECK_VAULT_STATUS') {
            if (encryptionKey !== null) {
                // ⏳ La sessione è scaduta? Verifica la sessione persistita prima di bonificare.
                try {
                    const activeSession = await sessionKeyStore.get();
                    if (!activeSession) {
                        encryptionKey = null;
                        lastVaultCheck = 0;
                        try {
                            await sessionKeyStore.clear();
                        } catch (_) {}
                    }
                } catch (_) {
                    // 🛡️ In caso di errore transitorio dello store, non azzerare brutalmente la RAM
                    // a meno che la chiave non sia già scaduta per TTL (se gestito a monte).
                }
            } else {
                // 🔄 Ripristino dalla sessione dopo eventuale riavvio del Service Worker o reload
                try {
                    if (typeof getStoredKey === 'function') {
                        await getStoredKey();
                    }
                } catch (_) {}
            }

            const hasKey = encryptionKey !== null;
            let db = null;
            let isConfigured = false;
            let remainingMs = null;
            try {
                db = await openVaultDB();
                const vaultMeta = await new Promise((res) => {
                    try {
                        let wrappedRes = null;
                        let legacyRes = null;
                        let prfRes = null;
                        let sessionRes = null;

                        const tx = db.transaction("keys", "readonly");
                        const store = tx.objectStore("keys");
                        const req = store.get("wrapped_master_key");
                        const legacyReq = store.get("master_key");
                        const prfReq = store.get("prf_wrapped_master_key");
                        const sessReq = hasKey ? store.get("session_wrapped_key") : null;

                        req.onsuccess = () => { wrappedRes = req.result; };
                        legacyReq.onsuccess = () => { legacyRes = legacyReq.result; };
                        prfReq.onsuccess = () => { prfRes = prfReq.result; };
                        if (sessReq) {
                            sessReq.onsuccess = () => { sessionRes = sessReq.result; };
                        }

                        tx.oncomplete = () => {
                            let rem = null;
                            if (hasKey && sessionRes && typeof sessionRes.expiresAt === "number") {
                                rem = Math.max(0, sessionRes.expiresAt - Date.now());
                            }
                            res({
                                configured: Boolean(wrappedRes || legacyRes || prfRes),
                                remainingMs: rem
                            });
                        };
                        tx.onerror = () => res({ configured: false, remainingMs: null });
                        tx.onabort = () => res({ configured: false, remainingMs: null });
                    } catch (_) {
                        res({ configured: false, remainingMs: null });
                    }
                });
                isConfigured = vaultMeta.configured;
                remainingMs = vaultMeta.remainingMs;
            } catch (_) {
                isConfigured = false;
                remainingMs = null;
            } finally {
                if (db) {
                    try {
                        db.close();
                    } catch (_) {}
                }
            }

            const finalUnlocked = encryptionKey !== null;
            const finalRemainingMs = finalUnlocked ? remainingMs : null;

            const safeMaxIdleMs = (typeof SESSION_TTL_MS === 'number' && Number.isFinite(SESSION_TTL_MS) && SESSION_TTL_MS >= 60000)
                ? SESSION_TTL_MS
                : (10 * 60 * 1000);
            try {
                event.source?.postMessage({
                    type: 'VAULT_STATUS_RESULT',
                    unlocked: finalUnlocked,
                    configured: isConfigured,
                    sessionTtlMs: safeMaxIdleMs,
                    maxVaultIdleMs: safeMaxIdleMs,
                    remainingMs: finalRemainingMs
                });
            } catch (_) {}
            return;
        }

// 🛡️ VALIDAZIONE PIN / PASSPHRASE NON BANALE (setup e nuovo PIN):
const COMMON_WEAK_PATTERNS = [
    "password", "passphrase", "admin", "administrator", "root", "qwerty",
    "azerty", "qwertz", "letmein", "welcome", "changeme", "default",
    "secret", "vault", "caveau", "panzer", "bunker", "1234567890",
    "0987654321", "abcdefgh", "zyxwvuts", "iloveyou", "monkey", "dragon"
];

const validateNonTrivialPin = (pinBytes) => {
    if (!(pinBytes instanceof Uint8Array) || pinBytes.length < 16 || pinBytes.length > 32) {
        return "Il PIN deve essere compreso tra 16 e 32 caratteri.";
    }

    let text = null;
    try {
        text = new TextDecoder('utf-8', { fatal: false }).decode(pinBytes);
        const chars = Array.from(text);
        const lower = text.toLowerCase();

        // 1. Caratteri identici o quasi assenza di varietà / bassa entropia
        const uniqueChars = new Set(chars);
        if (uniqueChars.size < 6) {
            return "PIN troppo banale: usa almeno 6 caratteri differenti.";
        }

        const freqMap = new Map();
        for (let i = 0; i < chars.length; i++) {
            const ch = chars[i];
            freqMap.set(ch, (freqMap.get(ch) || 0) + 1);
        }
        let entropy = 0;
        for (const count of freqMap.values()) {
            const p = count / chars.length;
            entropy -= p * Math.log2(p);
        }
        if (entropy < 2.35) {
            return "PIN troppo prevedibile: aumenta la varietà dei caratteri.";
        }

        // 2. Sequenze monotone crescenti o decrescenti (anche parziali/a blocchi)
        let ascRun = 1;
        let descRun = 1;
        let maxRun = 1;
        for (let i = 1; i < chars.length; i++) {
            const diff = chars[i].codePointAt(0) - chars[i - 1].codePointAt(0);
            if (diff === 1) {
                ascRun++;
                descRun = 1;
            } else if (diff === -1) {
                descRun++;
                ascRun = 1;
            } else {
                ascRun = 1;
                descRun = 1;
            }
            if (ascRun > maxRun) maxRun = ascRun;
            if (descRun > maxRun) maxRun = descRun;
        }
        if (maxRun >= 6) {
            return "PIN troppo banale: evita sequenze continue o invertite.";
        }

        // 3. Pattern ripetuti (completi o a blocchi ripetuti)
        for (let patLen = 1; patLen <= Math.floor(chars.length / 2); patLen++) {
            const unit = chars.slice(0, patLen).join("");
            const repeated = unit.repeat(Math.ceil(chars.length / patLen)).slice(0, chars.length);
            if (repeated === text) {
                return "PIN troppo banale: evita blocchi o sequenze ripetute.";
            }
        }
        for (let blockLen = 3; blockLen <= 8; blockLen++) {
            for (let i = 0; i <= chars.length - (blockLen * 2); i++) {
                const b1 = chars.slice(i, i + blockLen).join("");
                const b2 = chars.slice(i + blockLen, i + (blockLen * 2)).join("");
                if (b1 === b2) {
                    return "PIN troppo banale: evita ripetizioni di blocchi.";
                }
            }
        }

        // 4. Parole o sequenze banali note
        const compact = lower.replace(/[^a-z0-9]/g, "");
        for (let i = 0; i < COMMON_WEAK_PATTERNS.length; i++) {
            const token = COMMON_WEAK_PATTERNS[i];
            if (lower.includes(token) || compact.includes(token)) {
                return "PIN troppo banale: evita parole o sequenze comuni.";
            }
        }

        return null;
    } finally {
        text = null;
    }
};

        if (eventDataSnapshot.type === 'SUBMIT_PIN') {
            const startPinTime = performance.now(); // ⏱️ Marcatore temporale.
            const pinArrayBuffer = eventDataSnapshot.pinBuffer;
            const mode = eventDataSnapshot.mode || 'unlock';
            if (!pinArrayBuffer) {
                event.source?.postMessage({ type: 'PIN_RESULT', success: false, error: "Buffer PIN non valido" });
                return;
            }
            const pinBytes = new Uint8Array(pinArrayBuffer);
            
        await enqueuePinOperation(async () => {
            try {
                let key = null;

                if (mode === 'setup') {
                    // 🛡️🔒 ANTI-OVERWRITE: Impedisce la rigenerazione del caveau se già esistente
                    let checkDb = null;
                    let vaultAlreadyExists = false;
                    try {
                        checkDb = await openVaultDB();
                        vaultAlreadyExists = await new Promise((res, rej) => {
                            const tx = checkDb.transaction("keys", "readonly");
                            const store = tx.objectStore("keys");
                            const q1 = store.get("wrapped_master_key");
                            const q2 = store.get("master_key");
                            const q3 = store.get("prf_wrapped_master_key");
                            tx.oncomplete = () => res(Boolean(q1.result || q2.result || q3.result));
                            tx.onerror = () => rej(tx.error);
                            tx.onabort = () => rej(tx.error);
                        });
                    } finally {
                        if (checkDb) { try { checkDb.close(); } catch (_) {} }
                    }

                    if (vaultAlreadyExists) {
                        if (typeof injectTimingNoise === 'function') {
                            await injectTimingNoise(startPinTime, 250);
                        }
                        event.source?.postMessage({ type: 'PIN_RESULT', success: false, error: "Caveau già configurato" });
                        return;
                    }

                    const pinStrengthError = validateNonTrivialPin(pinBytes);
                    if (pinStrengthError) {
                        event.source?.postMessage({ type: 'PIN_RESULT', success: false, error: pinStrengthError });
                        return;
                    }
                    encryptionKey = null;
                    
                    // 🛠️ SETUP:
                    let db = null;
                    let rawBytes = null;
                    try {
                        // 🛑 Bonifica...
                        await new Promise((res) => {
                            const req = indexedDB.deleteDatabase("PWA_Vault");
                            req.onsuccess = () => res();
                            req.onerror = () => res();
                        });
                        
                        db = await openVaultDB();

                        const tempKey = await crypto.subtle.generateKey(
                            { name: "AES-GCM", length: 256 },
                            true,
                            ["encrypt", "decrypt"]
                        );

                        const newSalt = crypto.getRandomValues(new Uint8Array(16));
                        const wrapped = await wrapMasterKey(tempKey, pinBytes, newSalt);

                        rawBytes = await crypto.subtle.exportKey("raw", tempKey);
                        key = await crypto.subtle.importKey(
                            "raw",
                            rawBytes,
                            { name: "AES-GCM", length: 256 },
                            false,
                            ["encrypt", "decrypt"]
                        );

                        await new Promise((res, rej) => {
                            const tx = db.transaction("keys", "readwrite");
                            const store = tx.objectStore("keys");
                            store.put(wrapped, "wrapped_master_key");
                            store.put(newSalt, "vault_salt");
                            store.put(0, "failed_pin_attempts"); // 🔄 Inizializzazione a 0 persistente dei tentativi
                            store.delete("master_key");
                            tx.oncomplete = () => res();
                            tx.onerror = () => rej(tx.error);
                        });

                        encryptionKey = key;
                        await sessionKeyStore.set(encryptionKey, SESSION_TTL_MS, rawBytes);
                        failedPinAttempts = 0;
                        console.info("🔑 SW: Setup completato. Master Key protetta e caricata in RAM.");
                    } finally {
                        if (db) { try { db.close(); } catch (_) {} }
                        if (rawBytes) {
                            try { new Uint8Array(rawBytes).fill(0); } catch (_) {}
                            rawBytes = null;
                        }
                    }
                } else {
                    // 🔓 UNLOCK: Sblocco standard gestito interamente da getStoredKey
                    key = await getStoredKey(pinBytes);
                }

                // 🛡️🏴‍☠️ ANTI-PROFILING:
                if (typeof injectTimingNoise === 'function') {
                    await injectTimingNoise(startPinTime, 250);
                }

                if (key === "WIPED") {
                    event.source?.postMessage({ type: 'PIN_RESULT', success: false, wiped: true, error: "Tentativi esauriti. Stiva distrutta." });
                } else if (key && key !== false) {
                    event.source?.postMessage({ type: 'PIN_RESULT', success: true });
                } else {
                    const persistedAttempts = failedPinAttempts;
                    const remaining = Math.max(0, 3 - persistedAttempts);

                    if (persistedAttempts >= 3) {
                        event.source?.postMessage({ type: 'PIN_RESULT', success: false, wiped: true, error: "Tentativi esauriti. Stiva distrutta." });
                    } else {
                        event.source?.postMessage({ type: 'PIN_RESULT', success: false, attemptsLeft: remaining, error: `PIN errato. Rimasti ${remaining} tentativi.` });
                    }
                }
            } catch (err) {
                if (typeof injectTimingNoise === 'function') {
                    await injectTimingNoise(startPinTime, 250);
                }
                const sterileErr = createCleanError("VaultSetupError", "Fallimento operativo durante la gestione del PIN");
                console.error("❌ SW: Errore critico in SUBMIT_PIN:", sterileErr);

                event.source?.postMessage({ type: 'PIN_RESULT', success: false, error: "Errore interno di cifratura della stiva" });
            } finally {
                if (pinBytes) pinBytes.fill(0);
            }
        });
        return;
    }

        // 📟 Cambio del PIN utente.
        if (eventDataSnapshot.type === 'CHANGE_PIN') {
            const oldBuffer = eventDataSnapshot.oldPinBuffer;
            const newBuffer = eventDataSnapshot.newPinBuffer;
            if (!oldBuffer || !newBuffer) {
                event.source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: "Buffer PIN non validi" });
                return;
            }

            const oldPinBytes = new Uint8Array(oldBuffer);
            const newPinBytes = new Uint8Array(newBuffer);

            // 🛑 CONTROLLO: Lunghezza e robustezza nuovo PIN obbligatorie (16-32 caratteri, non banale)
            const newPinStrengthError = validateNonTrivialPin(newPinBytes);
            if (newPinStrengthError) {
                oldPinBytes.fill(0);
                newPinBytes.fill(0);
                event.source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: newPinStrengthError });
                return;
            }

            // 🛑 CONTROLLO: Se i PIN sono identici, blocca subito
            if (oldPinBytes.length === newPinBytes.length) {
                let identical = true;
                for (let i = 0; i < oldPinBytes.length; i++) {
                    if (oldPinBytes[i] !== newPinBytes[i]) { identical = false; break; }
                }
                if (identical) {
                    oldPinBytes.fill(0);
                    newPinBytes.fill(0);
                    event.source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: "Il nuovo PIN deve essere diverso da quello attuale." });
                    return;
                }
            }

            let db = null;
            let rawKeyBytes = null;
            let newCiphertext = null;
            let newWrappedKey = null;
            await enqueuePinOperation(async () => {
            try {
                db = await openVaultDB();

                let wrappedKey, salt;
                await new Promise((res, rej) => {
                    const tx = db.transaction("keys", "readonly");
                    const store = tx.objectStore("keys");
                    const req1 = store.get("wrapped_master_key");
                    const req2 = store.get("vault_salt");

                    req1.onsuccess = () => { wrappedKey = req1.result; };
                    req2.onsuccess = () => { salt = req2.result; };

                    tx.oncomplete = () => res();
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                });

                if (!wrappedKey || !salt) throw new Error("VAULT_NOT_CONFIGURED");

                const cleanWrappedKey = wrappedKey instanceof ArrayBuffer
                    ? new Uint8Array(wrappedKey)
                    : ArrayBuffer.isView(wrappedKey)
                        ? new Uint8Array(wrappedKey.buffer, wrappedKey.byteOffset, wrappedKey.byteLength)
                        : new Uint8Array(wrappedKey);

                const cleanSalt = salt instanceof ArrayBuffer
                    ? new Uint8Array(salt)
                    : ArrayBuffer.isView(salt)
                        ? new Uint8Array(salt.buffer, salt.byteOffset, salt.byteLength)
                        : new Uint8Array(salt);

                if (cleanWrappedKey.byteLength <= 12) {
                    throw new Error("INVALID_WRAPPED_KEY");
                }

                // 1️⃣ Deriviamo la KEY del VECCHIO PIN per decifrare i byte grezzi della Master Key
                const oldKek = await deriveKeyFromPinBytes(oldPinBytes, cleanSalt);
                const iv = cleanWrappedKey.subarray(0, 12);
                const ciphertext = cleanWrappedKey.subarray(12);

                rawKeyBytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, oldKek, ciphertext);

                // 2️⃣ Deriviamo la KEY del NUOVO PIN e cifriamo i byte per il salvataggio
                const newSalt = crypto.getRandomValues(new Uint8Array(16));
                const newKek = await deriveKeyFromPinBytes(newPinBytes, newSalt);
                const newIv = crypto.getRandomValues(new Uint8Array(12));

                newCiphertext = await crypto.subtle.encrypt(
                    { name: "AES-GCM", iv: newIv },
                    newKek,
                    rawKeyBytes
                );

                // Assembla il nuovo pacchetto unificato [12B IV + Ciphertext]
                newWrappedKey = new Uint8Array(newIv.length + newCiphertext.byteLength);
                newWrappedKey.set(newIv);
                newWrappedKey.set(new Uint8Array(newCiphertext), newIv.length);

                // 3️⃣ Scrittura sicura nello store e azzeramento contatore tentativi falliti
                await new Promise((res, rej) => {
                    const tx = db.transaction("keys", "readwrite");
                    const store = tx.objectStore("keys");
                    store.put(newWrappedKey, "wrapped_master_key");
                    store.put(newSalt, "vault_salt");
                    store.put(0, "failed_pin_attempts");

                    tx.oncomplete = () => res();
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                });

                failedPinAttempts = 0;

                // 4️⃣ AGGIORNAMENTO CHIAVE IN RAM:
                encryptionKey = await crypto.subtle.importKey(
                    "raw",
                    rawKeyBytes,
                    { name: "AES-GCM", length: 256 },
                    false,
                    ["encrypt", "decrypt"]
                );
                await sessionKeyStore.set(encryptionKey, SESSION_TTL_MS, rawKeyBytes);

                event.source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: true });
                console.info("🔑🔄 SW: PIN cambiato con successo !");
            } catch (err) {
                const errorMsg = err.message === "VAULT_NOT_CONFIGURED" ? "Caveau non configurato." : "Vecchio PIN errato.";
                console.error(`❌🔑 SW Errore Cambio PIN: ${errorMsg}`);
                event.source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: errorMsg });
            } finally {
                if (rawKeyBytes instanceof ArrayBuffer) {
                    try { new Uint8Array(rawKeyBytes).fill(0); } catch (_) {}
                    rawKeyBytes = null;
                }
                if (newCiphertext instanceof ArrayBuffer) {
                    try { new Uint8Array(newCiphertext).fill(0); } catch (_) {}
                    newCiphertext = null;
                }
                if (newWrappedKey instanceof Uint8Array) {
                    try { newWrappedKey.fill(0); } catch (_) {}
                    newWrappedKey = null;
                }
                if (db) { try { db.close(); } catch (_) {} }
                try { oldPinBytes.fill(0); } catch (_) {}
                try { newPinBytes.fill(0); } catch (_) {}
            }
            });
            return;
        }

        // 🔐🧬 Lettura configurazione WebAuthn PRF dal caveau (senza esporre chiavi)
        if (eventDataSnapshot.type === 'GET_PRF_CONFIG') {
            let db = null;
            try {
                db = await openVaultDB();
                const { credId, salt, wrappedPrf } = await new Promise((res, rej) => {
                    const tx = db.transaction("keys", "readonly");
                    const store = tx.objectStore("keys");
                    const r1 = store.get("prf_credential_id");
                    const r2 = store.get("prf_salt");
                    const r3 = store.get("prf_wrapped_master_key");
                    tx.oncomplete = () => res({
                        credId: r1.result,
                        salt: r2.result,
                        wrappedPrf: r3.result
                    });
                    tx.onerror = () => rej(tx.error);
                });

                const enabled = Boolean(credId && salt && wrappedPrf);
                event.source?.postMessage({
                    type: 'PRF_CONFIG_RESULT',
                    enabled,
                    credentialId: enabled ? credId : null,
                    salt: enabled ? salt : null
                });
            } catch (_) {
                event.source?.postMessage({
                    type: 'PRF_CONFIG_RESULT',
                    enabled: false,
                    credentialId: null,
                    salt: null
                });
            } finally {
                if (db) { try { db.close(); } catch (_) {} }
            }
            return;
        }


        // 🔓🧬 Sblocco caveau tramite output WebAuthn PRF con bonifica immediata dei buffer
        if (eventDataSnapshot.type === 'UNLOCK_PRF') {
            const startPrfTime = performance.now();
            const prfBuffer = eventDataSnapshot.prfBuffer;
            if (!prfBuffer) {
                event.source?.postMessage({
                    type: 'PRF_UNLOCK_RESULT',
                    success: false,
                    fallbackToPin: true,
                    error: "Buffer PRF mancante"
                });
                return;
            }

            const prfBytes = new Uint8Array(prfBuffer);
            let rawMasterBytes = null;
            let db = null;

            try {
                if (prfBytes.byteLength === 0) {
                    event.source?.postMessage({
                        type: 'PRF_UNLOCK_RESULT',
                        success: false,
                        fallbackToPin: true,
                        error: "Buffer PRF vuoto"
                    });
                    return;
                }

                db = await openVaultDB();
                const { prfSalt, wrappedPrf } = await new Promise((res, rej) => {
                    try {
                        const tx = db.transaction("keys", "readonly");
                        const store = tx.objectStore("keys");
                        const r1 = store.get("prf_salt");
                        const r2 = store.get("prf_wrapped_master_key");
                        tx.oncomplete = () => res({ prfSalt: r1.result, wrappedPrf: r2.result });
                        tx.onerror = () => rej(tx.error);
                        tx.onabort = () => rej(tx.error);
                    } catch (err) {
                        rej(err);
                    }
                });

                if (!prfSalt || !wrappedPrf) {
                    event.source?.postMessage({
                        type: 'PRF_UNLOCK_RESULT',
                        success: false,
                        fallbackToPin: true,
                        error: "Credenziale PRF non associata"
                    });
                    return;
                }

                const cleanSalt = prfSalt instanceof ArrayBuffer
                    ? new Uint8Array(prfSalt)
                    : ArrayBuffer.isView(prfSalt)
                        ? new Uint8Array(prfSalt.buffer, prfSalt.byteOffset, prfSalt.byteLength)
                        : new Uint8Array(prfSalt);

                const cleanWrapped = wrappedPrf instanceof ArrayBuffer
                    ? new Uint8Array(wrappedPrf)
                    : ArrayBuffer.isView(wrappedPrf)
                        ? new Uint8Array(wrappedPrf.buffer, wrappedPrf.byteOffset, wrappedPrf.byteLength)
                        : new Uint8Array(wrappedPrf);

                if (cleanWrapped.byteLength <= 12) {
                    throw new Error("INVALID_PRF_WRAPPED_KEY");
                }

                const kek = await deriveKeyFromPrfBytes(prfBytes, cleanSalt);
                const iv = cleanWrapped.subarray(0, 12);
                const ciphertext = cleanWrapped.subarray(12);

                rawMasterBytes = await crypto.subtle.decrypt(
                    { name: "AES-GCM", iv },
                    kek,
                    ciphertext
                );

                const key = await crypto.subtle.importKey(
                    "raw",
                    rawMasterBytes,
                    { name: "AES-GCM", length: 256 },
                    false,
                    ["encrypt", "decrypt"]
                );

                // 🐺 Test canarino di validazione isolato
                const canaryText = CONFIG.vaultCanaryText;
                const canaryIv = crypto.getRandomValues(new Uint8Array(12));
                const canaryPlain = new TextEncoder().encode(canaryText);
                const canaryCipher = await crypto.subtle.encrypt(
                    { name: "AES-GCM", iv: canaryIv },
                    key,
                    canaryPlain
                );
                canaryPlain.fill(0);

                const combined = new Uint8Array(canaryIv.length + canaryCipher.byteLength);
                combined.set(canaryIv);
                combined.set(new Uint8Array(canaryCipher), canaryIv.length);

                const decryptedCanary = await crypto.subtle.decrypt(
                    { name: "AES-GCM", iv: combined.subarray(0, 12) },
                    key,
                    combined.subarray(12)
                );
                combined.fill(0);

                const decryptedText = new TextDecoder().decode(decryptedCanary);
                new Uint8Array(decryptedCanary).fill(0);

                if (decryptedText !== canaryText) {
                    throw new Error("CANARY_MISMATCH");
                }

                encryptionKey = key;
                if (typeof lastVaultCheck !== "undefined") {
                    lastVaultCheck = Date.now();
                }
                await sessionKeyStore.set(encryptionKey, SESSION_TTL_MS, rawMasterBytes);

                if (typeof injectTimingNoise === 'function') {
                    await injectTimingNoise(startPrfTime, 150);
                }

                event.source?.postMessage({
                    type: 'PRF_UNLOCK_RESULT',
                    success: true,
                    fallbackToPin: false,
                    error: null
                });
                console.info("🔓🧬 SW: Caveau sbloccato tramite WebAuthn PRF.");
            } catch (_) {
                if (typeof injectTimingNoise === 'function') {
                    await injectTimingNoise(startPrfTime, 150);
                }
                event.source?.postMessage({
                    type: 'PRF_UNLOCK_RESULT',
                    success: false,
                    fallbackToPin: true,
                    error: "Sblocco PRF non riuscito, fallback al PIN"
                });
            } finally {
                if (rawMasterBytes) {
                    try { new Uint8Array(rawMasterBytes).fill(0); } catch (_) {}
                }
                try { prfBytes.fill(0); } catch (_) {}
                if (db) { try { db.close(); } catch (_) {} }
            }
            return;
        }

        // 🔐📝 Registrazione e associazione credenziale WebAuthn PRF al caveau esistente
        if (eventDataSnapshot.type === 'REGISTER_PRF') {
            const startRegTime = performance.now();
            const credBuffer = eventDataSnapshot.credentialIdBuffer;
            const saltBuffer = eventDataSnapshot.prfSaltBuffer;
            const prfBuffer = eventDataSnapshot.prfBuffer;
            const pinBuffer = eventDataSnapshot.pinBuffer;

            if (!credBuffer || !saltBuffer || !prfBuffer || !pinBuffer) {
                event.source?.postMessage({
                    type: 'PRF_REGISTER_RESULT',
                    success: false,
                    error: "Parametri di registrazione PRF incompleti o PIN mancante"
                });
                return;
            }

            const credIdBytes = new Uint8Array(credBuffer);
            const prfSaltBytes = new Uint8Array(saltBuffer);
            const prfBytes = new Uint8Array(prfBuffer);
            const pinBytes = new Uint8Array(pinBuffer);
            let rawMasterBytes = null;
            let wrappedForPrf = null;
            let db = null;

            try {
                if (credIdBytes.byteLength === 0 || prfSaltBytes.byteLength === 0 || prfBytes.byteLength === 0 || pinBytes.byteLength === 0) {
                    event.source?.postMessage({
                        type: 'PRF_REGISTER_RESULT',
                        success: false,
                        error: "Buffer PRF o PIN vuoti"
                    });
                    return;
                }

                db = await openVaultDB();
                const { wrappedKey, vaultSalt } = await new Promise((res, rej) => {
                    try {
                        const tx = db.transaction("keys", "readonly");
                        const store = tx.objectStore("keys");
                        const r1 = store.get("wrapped_master_key");
                        const r2 = store.get("vault_salt");
                        tx.oncomplete = () => res({ wrappedKey: r1.result, vaultSalt: r2.result });
                        tx.onerror = () => rej(tx.error);
                        tx.onabort = () => rej(tx.error);
                    } catch (err) {
                        rej(err);
                    }
                });

                if (!wrappedKey || !vaultSalt) {
                    event.source?.postMessage({
                        type: 'PRF_REGISTER_RESULT',
                        success: false,
                        error: "Caveau non inizializzato: esegui prima il setup con PIN"
                    });
                    return;
                }

                const cleanWrappedKey = wrappedKey instanceof ArrayBuffer
                    ? new Uint8Array(wrappedKey)
                    : ArrayBuffer.isView(wrappedKey)
                        ? new Uint8Array(wrappedKey.buffer, wrappedKey.byteOffset, wrappedKey.byteLength)
                        : new Uint8Array(wrappedKey);

                const cleanVaultSalt = vaultSalt instanceof ArrayBuffer
                    ? new Uint8Array(vaultSalt)
                    : ArrayBuffer.isView(vaultSalt)
                        ? new Uint8Array(vaultSalt.buffer, vaultSalt.byteOffset, vaultSalt.byteLength)
                        : new Uint8Array(vaultSalt);

                if (cleanWrappedKey.byteLength <= 12) {
                    throw new Error("INVALID_WRAPPED_MASTER_KEY");
                }

                const pinKek = await deriveKeyFromPinBytes(pinBytes, cleanVaultSalt);
                const iv = cleanWrappedKey.subarray(0, 12);
                const ciphertext = cleanWrappedKey.subarray(12);

                rawMasterBytes = await crypto.subtle.decrypt(
                    { name: "AES-GCM", iv },
                    pinKek,
                    ciphertext
                );

                wrappedForPrf = await wrapMasterKeyWithPrf(rawMasterBytes, prfBytes, prfSaltBytes);

                const credIdCopy = new Uint8Array(credIdBytes);
                const saltCopy = new Uint8Array(prfSaltBytes);

                await new Promise((res, rej) => {
                    try {
                        const tx = db.transaction("keys", "readwrite");
                        const store = tx.objectStore("keys");
                        store.put(credIdCopy, "prf_credential_id");
                        store.put(saltCopy, "prf_salt");
                        store.put(wrappedForPrf, "prf_wrapped_master_key");
                        tx.oncomplete = () => res();
                        tx.onerror = () => rej(tx.error);
                        tx.onabort = () => rej(tx.error);
                    } catch (err) {
                        rej(err);
                    }
                });

                if (typeof injectTimingNoise === 'function') {
                    await injectTimingNoise(startRegTime, 200);
                }

                event.source?.postMessage({
                    type: 'PRF_REGISTER_RESULT',
                    success: true
                });
                console.info("🔐✅ SW: Credenziale WebAuthn PRF associata al caveau.");
            } catch (_) {
                if (typeof injectTimingNoise === 'function') {
                    await injectTimingNoise(startRegTime, 200);
                }
                event.source?.postMessage({
                    type: 'PRF_REGISTER_RESULT',
                    success: false,
                    error: "Impossibile associare la credenziale PRF (verifica PIN o supporto authenticator)"
                });
            } finally {
                if (rawMasterBytes) {
                    try { new Uint8Array(rawMasterBytes).fill(0); } catch (_) {}
                }
                if (wrappedForPrf) {
                    try { wrappedForPrf.fill(0); } catch (_) {}
                }
                try { prfBytes.fill(0); } catch (_) {}
                try { prfSaltBytes.fill(0); } catch (_) {}
                try { credIdBytes.fill(0); } catch (_) {}
                try { pinBytes.fill(0); } catch (_) {}
                if (db) { try { db.close(); } catch (_) {} }
            }
            return;
        }

        
    // 🔄📥 Comando Di Sync Download...
        if (eventDataSnapshot.type === 'INIT_DB') {

            if (isSyncing) {
                if (syncAbortController) {
                    syncAbortController.abort();
                    console.info("🚫⚠️ PWA: Abort old Process...");
                }
                isSyncing = false;
            }

            const customCoreAssets = eventDataSnapshot.overrideCoreAssets; // SDK wrapper passa i coreAssets.

            // ✅ Validazione PRIMA di modificare lo stato globale: se fallisce, isSyncing non resta bloccato a true.
            if (customCoreAssets && Array.isArray(customCoreAssets) && customCoreAssets.length > ( CONFIG.MAX_ALLOWED_ASSETS || 500 ) ) {
                console.error("🚫⚠️ SW: CORE_ASSETS_LIMIT_EXCEEDED");
                (await self.clients.matchAll()).forEach(c => c.postMessage({ type: 'SYNC_RETRY' }));
                return;
            }

            const localController = new AbortController();
            const combinedSignal = globalAbortController?.signal
                ? AbortSignal.any([globalAbortController.signal, localController.signal])
                : localController.signal;
            syncAbortController = {
                signal: combinedSignal,
                abort: () => localController.abort()
            };

            isSyncing = true;
            const currentVersion = eventDataSnapshot.version;
            isLogicEnabled = true;

            if (customCoreAssets && Array.isArray(customCoreAssets)) {
                activeCoreAssets = customCoreAssets
                    .map(asset => validateAndSanitizeAssetPath(asset))
                    .filter(Boolean);

                if (activeCoreAssets.length === 0) {
                    activeCoreAssets = CONFIG.coreAssets;
                }
            } else {
                activeCoreAssets = CONFIG.coreAssets;
            }
            CORE_ASSETS_SET = new Set(activeCoreAssets);

                        const performSync = async (event) => {
                // ⏱️ Marcatore di rete.
                const startNetworkTime = performance.now();
                let vaultLockedAbort = false;
                let hasActuallyChanged = false;
                let realServerVersion = currentVersion;
                const clients = await self.clients.matchAll();
                const broadcast = (msg) => clients.forEach(c => c.postMessage(msg));

                // 🔑 Acquisisce il riferimento alla chiave attiva all'avvio del sync così il download massivo
                // può completarsi anche se la sessione standard scade durante il ciclo, senza esporla fuori dal sync.
                const vaultReadyAtStart = await verifyVaultIntegrity();
                let syncEncryptionKey = (vaultReadyAtStart && encryptionKey) ? encryptionKey : null;
                const clearSyncKey = () => {
                    syncEncryptionKey = null;
                };

                let uniqueList = [];
                let List_File_Download = null;
                let completed = 0;
                let completed_ok = 0;
                let failed = 0;
                let rfailed = 0;
                let variantsFound = 0;

                const netProfile = getNetworkProfile(self.navigator);
                const isCriticalLow = (netProfile.limit === CONFIG.networkResilient.profiles['Verylow'].limit);
                broadcast({ type: 'SYNC_START' });
                try {
                    if ((!await checkRealOnline('sync')) || isCriticalLow) {
                        console.log("📡❌ SW: Rete assente al decollo. Abort !");
                        clearSyncKey();
                        if (syncAbortController) syncAbortController.abort();
                        isSyncing = false;
                        broadcast({ type: 'SYNC_RETRY' });
                        return;
                    }
                    const cache = await caches.open(CONFIG.cacheName);

                    const cacheKeys = await cache.keys();
                    const isCacheEmpty = cacheKeys.length === 0;

                    let IsCFUD = false;
                    const jsonAssets = activeCoreAssets.filter(a => a.toLowerCase().includes('.json'));
                    if (jsonAssets.length > 0 && !isNewInstallation && !isCacheEmpty) {
                        let radarSuccess = false;

                        for (const mainEntry of jsonAssets) {
                            try {
                                const radarRes = await fetch(mainEntry + '?t=' + Date.now(), {
                                    cache: 'no-store',
                                    signal: syncAbortController?.signal
                                });

                                if (radarRes.ok && radarRes.status === 200) {
                                    const radarText = await radarRes.text();
                                    const match = radarText.match(/"version"\s*:\s*['"]([^'"]+)['"]/i);
                                    const serverV = match ? match[1] : null;
                                    
                                    if (serverV) {
                                        radarSuccess = true;
                                        // ✅ verifica che currentVersion esista prima di confrontare i Major Update.
                                        if (currentVersion && serverV !== currentVersion) {
                                            const vServer = serverV.split('.');
                                            const vLocal = String(currentVersion).split('.');

                                            if (vServer[0] !== vLocal[0] || vServer[1] !== vLocal[1]) {
                                                console.info(`💥 SW Radar: Rilevato Major Update (${currentVersion} -> ${serverV}). Tabula Rasa Core File !`);
                                                clearSyncKey();
                                                await CoreAssets_Destroy_Caches(serverV);
                                                return;
                                            }
                                        }

                                        console.info(`⚙️🎯 SW Radar: Patch rilevata (${serverV})`);
                                        realServerVersion = serverV;
                                        IsCFUD = true;
                                        hasActuallyChanged = true;
                                        break;
                                    }
                                }
                            } catch (e) {
                                // 🏴‍☠️ ANTI-PROFILING:
                                console.warn("⚠️ SW: Fallimento sul file JSON corrente, proseguo con il successivo.", createCleanError("CoreFileError", "Procedura di sincronizzazione degradata"));
                            }
                        }
                    }
                    console.info(`⚙️📥 SW: Avvio download file core...`);
                    broadcast({ type: 'SYNC_PROGRESS' });
                    const coreResults = [];
                    let coreLimit = getNetworkProfile(self.navigator).limit;
                    for (let i = 0; i < activeCoreAssets.length; i += coreLimit) {
                        if (syncAbortController?.signal.aborted) {
                            throw new Error("SYNC_ABORTED_DURING_CORE");
                        }
                        coreLimit = getNetworkProfile(self.navigator).limit;
                        const coreChunk = activeCoreAssets.slice(i, i + coreLimit);
                        // 🔐 Passa la chiave dedicata di sync ai download dei file core
                        const chunkPromises = coreChunk.map(url => smartDownload(url, cache, true, realServerVersion, 0, syncEncryptionKey));
                        let coreAbortListener;
                        const coreAbortPromise = new Promise((_, reject) => {
                            if (syncAbortController?.signal.aborted) {
                                reject(new Error("SYNC_ABORTED_DURING_CORE"));
                                return;
                            }
                            coreAbortListener = () => reject(new Error("SYNC_ABORTED_DURING_CORE"));
                            syncAbortController?.signal.addEventListener('abort', coreAbortListener);
                        });
                        let chunkResults;
                        try {
                            chunkResults = await Promise.race([
                                Promise.allSettled(chunkPromises),
                                coreAbortPromise
                            ]);
                            if (coreAbortListener) syncAbortController?.signal.removeEventListener('abort', coreAbortListener);
                        } catch (coreRaceError) {
                            if (coreAbortListener) syncAbortController?.signal.removeEventListener('abort', coreAbortListener);
                            throw coreRaceError;
                        }
                        coreResults.push(...chunkResults);
                        if (IsCFUD) {
                            chunkResults.forEach((res, index) => {
                                const url = coreChunk[index];
                                const isDownloaded = res.status === 'fulfilled' && res.value === "DOWNLOADED";
                                if (isDownloaded) {
                                    console.info(`⚙️ SW: asset core scaricato: ${url}`);
                                }
                            });
                        }
                        await waitTillIdle();
                    }
                    const core_Down_OK = coreResults.filter(r => r.status === 'fulfilled' && r.value === "DOWNLOADED").length;
                    console.info(`✅⚙️ SW: Core File Scaricati effettivi da rete: ${core_Down_OK}/${coreResults.length}`);

                    console.info(`⚙️📜 SW: Estrazione Lista File dal Manifesto IPC...`);
                    const manifestList = [];
                    try {
                        broadcast({ type: 'SYNC_PROGRESS' });

                        // 🎯 LETTURA: manifesto passato dall'SDK
                        const structured = eventDataSnapshot.data;

                        if (!structured) {
                            throw new Error("MANIFEST_DATA_MISSING");
                        }

                        if (structured.assets && Array.isArray(structured.assets)) {
                            if (structured.assets.length > ( CONFIG.MAX_ALLOWED_ASSETS || 500 ) ) {
                                throw new Error("MANIFEST_ASSETS_LIMIT_EXCEEDED");
                            }
                            structured.assets.forEach(item => {
                                if (item && item.url) {
                                    const rawFullPath = CONFIG.ROOT + item.url.replace(/^\.\//, '');
                                    const securePath = validateAndSanitizeAssetPath(rawFullPath);
                                    if (securePath) {
                                        manifestList.push(securePath);
                                    } else {
                                        console.warn(`⚠️ SW Security: Asset scartato dal manifesto -> ${item.url}`);
                                    }
                                }
                            });
                        }

                        // Eventuale supporto formato ( se strutturato come array di gruppi )
                        else if (Array.isArray(structured)) {
                            if (structured.length > ( CONFIG.MAX_ALLOWED_ASSETS || 500 ) ) {
                                throw new Error("MANIFEST_GROUPS_LIMIT_EXCEEDED");
                            }
                            structured.forEach(group => {
                                const directory = group.dir || "";
                                if (group.files && Array.isArray(group.files)) {
                                    group.files.forEach(f => {
                                        const rawFullPath = CONFIG.ROOT + directory + f;
                                        const securePath = validateAndSanitizeAssetPath(rawFullPath);
                                        if (securePath) {
                                            manifestList.push(securePath);
                                        }
                                    });
                                }
                            });
                        }

                        console.info(`✅📜 SW: Lista completata. File raccolti dal manifest: ${manifestList.length}`);
                    } catch (e) {
                        console.error("🚫⚠️ SW: Errore Critico durante l'elaborazione dell'Assets Manifest:", e.message);
                        throw new Error("ASSETS_MANIFEST_CORRUPTED");
                    }

                    const db = eventDataSnapshot.data;
                    const scanSet = new Set();
                    const knownDirs = new Set(Object.values(CONFIG.mappingLogic.contexts).map(c => c.path));

                    /**
                     * 🧠🧬 Universal Object Scanner
                     * Deep Validation & Safe Fallback ( 🪨 Hardened 🪖 v7.9+ ).
                     * Esegue la scansione ricorsiva polimorfa del database fornito in input,
                     * isolando chiavi identificative e percorsi per agganciare in modo predittivo gli asset extra correlati.
                     * Mantiene la profondità di 12 livelli con protezione anti-DoS (Cap a 250 nodi, Sanitizzazione Path & Yielding CPU).
                     * @param {Object} obj - Il nodo o sotto-albero JSON da sottoporre a ispezione.
                     * @param {string} [currentCtx='base'] - Contesto logico di instradamento per l'assegnazione delle directory.
                     * @param {string} [parentKey=''] - Identificativo del nodo padre per l'attivazione di logiche speciali.
                     * @param {number} [depth=0] - Contatore di profondità per la prevenzione di loop di memoria (Stack Overflow).
                     * @param {Object} [nodeState={ count: 0 }] - Contatore atomico di nodi per il bounding anti-JSON-Bomb.
                     */
                    const universalScanner = async (obj, currentCtx = 'base', parentKey = '', depth = 0, nodeState = { count: 0 }) => {
                        if (!obj || typeof obj !== 'object' || depth > 12) return;
                        if (syncAbortController?.signal.aborted) return;

                        const MAX_NODES_LIMIT = 999;

                        for (const [key, val] of Object.entries(obj)) {
                            if (syncAbortController?.signal.aborted) return;

                            // 🪨️ HARDENING 1: Cap del numero totale di nodi per albero (Anti JSON-Bomb / DoS)
                            nodeState.count++;
                            if (nodeState.count > MAX_NODES_LIMIT) {
                                console.warn("⚠️ SW Scanner: Limite massimo nodi superato... Scansione interrotta.");
                                return;
                            }
                            // 🪨️ HARDENING 2: Sanitizzazione Nomi Chiavi (Anti Path Traversal / Injection)
                            if (typeof key === 'string' && (key.includes('../') || key.includes('..\\') || key.includes('\0'))) {
                                continue;
                            }
                            // 🪨️ HARDENING 3: Micro-pausa ogni X nodi per non congelare il worker...
                            if (nodeState.count % 250 === 0) {
                                await sleep(10);
                            }

                            if (typeof val === 'object' && val !== null) {
                                let nextCtx = currentCtx;
                                if (parentKey === 'pdf' && (key === 'it' || key === 'en')) nextCtx = `docs_${key}`;
                                else if (CONFIG?.mappingLogic?.contexts && CONFIG.mappingLogic.contexts[key]) nextCtx = key;
                                await universalScanner(val, nextCtx, key, depth + 1, nodeState);
                                continue;
                            }

                            if (typeof val === 'string') {
                                const trimmed = val.trim();
                                if (trimmed.length > 150 || (trimmed.split(' ').length - 1) > 2) {
                                    continue;
                                }
                            }

                            const valStr = String(val).trim();
                            if (valStr.length < 2) continue;

                            // 🛡️ HARDENING 4: Sanitizzazione Valori di Percorso (Anti Path Traversal / Injection)
                            if (valStr.includes('../') || valStr.includes('..\\') || valStr.includes('\0')) {
                                continue;
                            }

                            // 🛡️ SICUREZZA TOTALE: Fallimento zero anche se contexts o parentSpecials sono vuoti
                            const logic = CONFIG?.mappingLogic?.parentSpecials?.[parentKey] ||
                                          CONFIG?.mappingLogic?.contexts?.[currentCtx] ||
                                          CONFIG?.mappingLogic?.contexts?.['base'] ||
                                          { path: './', prefix: '', ext: CONFIG.defaultExt, isSequential: false };

                            const isExplicitFile = CONFIG.syncRegex.test(valStr);
                            const isIdKey = (CONFIG?.mappingLogic?.idKeys || []).includes(key.toLowerCase()) || /^[0-9]+$/.test(valStr);

                            if (isExplicitFile || isIdKey) {
                                let fileToProbe = valStr;
                                if (isIdKey && !isExplicitFile) {
                                    fileToProbe = (logic.prefix || "") + valStr + (logic.ext || CONFIG.defaultExt);
                                }

                                const rawPath = logic.path || './';
                                const cleanDir = rawPath.replace(/^(\.\.\/|\.\/)+/, '');
                                const primaryUrl = normalize(CONFIG.ROOT + cleanDir + fileToProbe);

                                const targets = [primaryUrl];

                                if (isExplicitFile) {
                                    knownDirs.forEach(d => {
                                        targets.push(normalize(CONFIG.ROOT + d.replace(/^(\.\.\/|\.\/)+/, '') + valStr));
                                    });
                                }
                                await Promise.all([...new Set(targets)].map(async (url) => {

                                    if (scanSet.has(url) || manifestList.includes(url)) return;

                                    try {
                                        const timeoutSignal = AbortSignal.timeout(2500);
                                        const combinedSignal = syncAbortController ?
                                            AbortSignal.any([syncAbortController.signal, timeoutSignal]) :
                                            timeoutSignal;
                                        const probe = await fetch(url, {
                                            method: 'HEAD',
                                            cache: 'no-cache',
                                            signal: combinedSignal
                                        });
                                        if (probe.ok && probe.status === 200) {
                                            scanSet.add(url);
                                            console.info(`🎯🕵️‍♂️ SW Scanner: Asset Agganciato -> ${url}`);

                                            if (logic?.isSequential && /\d+/.test(fileToProbe)) {
                                                const nextUrl = url.replace(/\d+/, n => parseInt(n) + 1);
                                                if (!scanSet.has(nextUrl) && !manifestList.includes(nextUrl)) {
                                                    const nextProbe = await fetch(nextUrl, {
                                                        method: 'HEAD',
                                                        cache: 'no-cache',
                                                        signal: combinedSignal
                                                    });
                                                    if (nextProbe.ok && nextProbe.status === 200) scanSet.add(nextUrl);
                                                }
                                            }
                                        }
                                    } catch (e) {
                                        // 🪝🛡️⏱️ INNESTO:
                                        await injectTimingNoise(startNetworkTime, 45);
                                    }
                                }));
                            }
                        }
                    };
                    // 🔐 HARDENING LIVELLO INTERNO:
                    Object.freeze(universalScanner);

                    console.info("️🧠🧬 SW: Avvio Universal Scanner...");
                    await universalScanner(db);
                    console.info(`🎯🏁 SW: Analisi terminata. Asset extra trovati: ${scanSet.size}`);

                    const fullWorkSet = new Set([...manifestList, ...Array.from(scanSet)]);
                    const coreNormalized = activeCoreAssets;
                    console.info(`⛓️ SW: Unificazione completata. Risorse totali da elaborare: ${fullWorkSet.size}`);

                    uniqueList = Array.from(fullWorkSet).filter(url => {
                        const norm = normalize(url);

                        // 1. Salta se è un asset core o la root
                        if (coreNormalized.includes(norm) || norm === '/' || norm === CONFIG.ROOT) {
                            return false;
                        }

                        // 2. Estraiamo l'estensione in modo sicuro da 'norm'
                        const cleanPathWithoutQuery = norm.split('?')[0].split('#')[0];
                        const lastSegment = cleanPathWithoutQuery.split('/').pop();

                        // Se il segmento non ha un punto, non ha un'estensione valida
                        if (!lastSegment.includes('.')) {
                            console.log(`📄⚠️ SW: Risorsa senza estensione esclusa: ${url}`);
                            return false;
                        }

                        const ext = lastSegment.split('.').pop().toLowerCase();
                        const isAllowed = CONFIG.extensions.includes(ext);

                        if (!isAllowed) {
                            console.log(`📄⚠️ SW: Estensione .${ext} non autorizzata, risorsa esclusa: ${url}`);
                        }
                        return isAllowed;
                    });

                    console.info(`🚜 SW: Rastrellamento terminato. ${uniqueList.length} risorse pronte per la stiva (esclusi Core Assets).`);

                    let limit = getNetworkProfile(self.navigator).limit;
                    List_File_Download = uniqueList.length;
                    let Ccheckonline = await checkRealOnline('sync');
                    for (let i = 0; i < List_File_Download; i += limit) {
                        if (syncAbortController?.signal.aborted) {
                            clearSyncKey();
                            return;
                        }

                        if (!Ccheckonline || (limit === CONFIG.networkResilient.profiles['Verylow'].limit)) {
                            console.log("📡❌ SW Stop: Rete persa o Verylow, durante il 🔄 sync.");
                            clearSyncKey();
                            if (syncAbortController) {
                                syncAbortController.abort();
                            }
                            isSyncing = false;
                            broadcast({ type: 'SYNC_RETRY' });
                            return;
                        }
                        limit = getNetworkProfile(self.navigator).limit;
                        const group = uniqueList.slice(i, i + limit);

                        console.info(`🗃️🚀 SW: Sync 🗂️ [ ${Math.floor(i / limit) + 1} / ${Math.ceil(List_File_Download / limit)} ] (${group.length} 📄)`);
                        await waitTillIdle(50);

                        let abortListener;
                        const abortPromise = new Promise((_, reject) => {
                            if (syncAbortController?.signal.aborted) {
                                reject(new Error("SYNC_ABORTED_DURING_CHUNK"));
                                return;
                            }
                            abortListener = () => reject(new Error("SYNC_ABORTED_DURING_CHUNK"));
                            syncAbortController?.signal.addEventListener('abort', abortListener);
                        });
                        let results;
                        try {
                            // 🔐 Passa la chiave dedicata di sync ai download massivi del chunk
                            results = await Promise.race([
                                Promise.allSettled(group.map(url => smartDownload(url, cache, false, realServerVersion, 0, syncEncryptionKey))),
                                abortPromise
                            ]);
                            if (abortListener) syncAbortController?.signal.removeEventListener('abort', abortListener);
                        } catch (raceError) {
                            if (abortListener) syncAbortController?.signal.removeEventListener('abort', abortListener);
                            throw raceError;
                        }
                        results.forEach((res, index) => {
                            const url = group[index];
                            if (res.status === 'fulfilled') {
                                const val = res.value;
                                if (val === "DOWNLOADED" || val === "variant_new") {
                                    completed++;
                                    if (val.includes("variant")) variantsFound++;
                                } else if (val === "ALREADY_OK" || val === "variant" || val === true) {
                                    console.info(`📄✅ SW: Già aggiornato: ${url}`);
                                    completed_ok++;
                                } else if (val === false) {
                                    console.info(`📄❌ SW: Fallimento validazione/download su: ${url}`);
                                    failed++;
                                    completed++;
                                }
                            } else {
                                console.info(`📄⚠️ SW: Errore critico nel processo per: ${url}`, res.reason);
                                if (res.reason && res.reason.message && res.reason.message.includes('VAULT')) {
                                    throw res.reason;
                                }
                                rfailed++;
                                completed++;
                            }
                        });

                        if (completed > 0) {
                            broadcast({
                                type: 'SYNC_PROGRESS',
                                details: {
                                    percent: Math.floor((completed / List_File_Download) * 100),
                                    current: completed,
                                    total: uniqueList.length,
                                    request_failed: rfailed,
                                    failed_assets: failed
                                }
                            });
                        }
                    }

                    if (syncAbortController?.signal.aborted) {
                        clearSyncKey();
                        return;
                    }
                    const expectedPaths = new Set([...coreNormalized, normalize(CONFIG.ROOT), ...uniqueList]);
                    const allCachedRequests = await cache.keys();
                    for (const request of allCachedRequests) {
                        const cleanPathInCache = normalize(new URL(request.url).pathname);
                        if (!expectedPaths.has(cleanPathInCache)) {
                            await cache.delete(request);
                        }
                    }

                } catch (err) {
                    // 🧹 Bonifica immediata del riferimento di sync in caso di errore o abort
                    clearSyncKey();
                    // 🪝🛡️⏱️ INNESTO:
                    await injectTimingNoise(startNetworkTime, 50);
                    // Interruzione immediata e atomica delle pipeline di rete pendenti
                    if (syncAbortController) syncAbortController.abort();
                    // Estrazione preventiva dei metadati dell'errore prima della sterilizzazione
                    const errorMessage = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
                    if (errorMessage.includes('VAULT_LOCKED_NO_KEY') || errorMessage.includes('VAULT')) {
                        vaultLockedAbort = true;
                        if (syncAbortController) syncAbortController.abort();
                    }
                    const isIntegritaError = errorMessage.includes('Integrità');

                    // 🏴‍☠️ ANTI-PROFILING: Generazione di un clone d'errore asettico e privo di Stack Trace
                    if (isIntegritaError) {
                        console.error("🚨 SW: Errore di Integrità critico rilevato su un asset.", createCleanError("SyncError", "Errore di Integrità rilevato su un asset"));
                    } else {
                        console.warn("🔄⚠️ SW: Errore Sync", createCleanError("SyncError", "Errore operativo durante il Sync"));
                    }
                } finally {
                    // 🧹 Bonifica garantita del riferimento di sync a fine ciclo
                    clearSyncKey();
                    console.info(`✅ SW: SYNC Completata. Total file Download: ${completed} - Exclud(IsBunker): ${completed_ok}`);
                    isNewInstallation = false;
                    isSyncing = false;
                    if (syncAbortController?.signal.aborted || vaultLockedAbort) {
                        syncAbortController = null;
                        broadcast({ type: 'SYNC_RETRY' });
                        return;
                    }
                    syncAbortController = null;
                    await sleep(500);

                    broadcast({
                        type: 'SYNC_END',
                        hasChanged: hasActuallyChanged,
                        serverVersion: realServerVersion,
                        details: {
                            total: (List_File_Download - completed_ok),
                            completed: completed,
                            failed: failed,
                            request_failed: rfailed,
                            FileVarExt: variantsFound
                        }
                    });
                }
            };
            // 🔐 HARDENING LIVELLO INTERNO:
            Object.freeze(performSync);
            await performSync(event);
        }

    })().catch((err) => {
        // 🛡️ Rete di sicurezza.
        isSyncing = false;
        console.warn("⚠️ SW: Errore IPC non gestito", createCleanError("IpcError", String(err?.message || err)));
    }));
});
// end IPC.

/**
 * 🚦👮‍♂️ Regolatore di Flusso Polimorfo.
 * Determina in tempo reale la strategia di erogazione (Network-First o Stale-While-Revalidate)
 * analizzando lo stato hardware della rete (RTT/Downlink) e la disponibilità della cache locale.
 * @param {Response} hasCache - Istanza della risorsa eventualmente già presente a livello locale.
 * @param {WorkerNavigator} [nav=self.navigator] - Interfaccia di profilazione delle metriche hardware di rete.
 * @returns {string} Stringa di comando identificativa della strategia strategica ('NetworkFirst' | 'SWR').
 */
const assegnaFlussoPolimorfo = (hasCache, nav = self.navigator) => {
	const netProfile = getNetworkProfile(nav);
	const profiles = CONFIG?.networkResilient?.profiles;
	const profileName = Object.keys(profiles).find(key =>
        profiles[key].limit === netProfile.limit &&
        profiles[key].timeout === netProfile.timeout
    ) || 'Medium';

	const isDegradedNetwork = (profileName !== 'Ultrafast' && profileName !== 'Fast');

    switch (profileName) {
        case 'Ultrafast':
        case 'Fast':
            return 'NetworkFirst';
        case 'Medium':
        case 'Low':
        case 'Verylow':
        default:
            if ( hasCache || isDegradedNetwork ) {
                return 'SWR';
            }
            return 'NetworkFirst';
    }
}
Object.freeze(assegnaFlussoPolimorfo);

// 📄⚙️ normaliza file core...
// (activeCoreAssets è dichiarato più in alto, prima di normalize(), per evitare la TDZ)
let CORE_ASSETS_SET = new Set(activeCoreAssets);

/**
 * 🛡️ Security Headers Injector- v2.0
 * ( 🪨 Hardened 🪖 v7.9.x+ ).
 * Intercetta la Response (da rete) e inietta le intestazioni HTTP
 * di sicurezza difensive, gestendo in sicurezza i flussi e i codici di stato speciali (204/304).
 * @param {Response} response - Istanza della risorsa originale.
 * @returns {Response} Nuova istanza Response con header di sicurezza riscritti.
 */
const injectSecurityHeaders = (response) => {
    // Le risposte opache (cross-origin senza CORS) o non valide non permettono la manipolazione
    if (!response || response.type === 'opaque' || response.status === 0) {
        return response;
    }

    // Evita eccezioni se il corpo della risposta è già stato letto/consumato
    if (response.bodyUsed) {
        return response;
    }

    const newHeaders = new Headers(response.headers);

    // Previene il MIME-sniffing costringendo il browser a rispettare il Content-Type dichiarato
    newHeaders.set('X-Content-Type-Options', 'nosniff');

    // Impedisce l'inclusione della pagina all'interno di iframe/frame esterni (Anti-Clickjacking)
    newHeaders.set('X-Frame-Options', 'DENY');

    // Mantiene riservato il Referrer nei passaggi verso origini esterne
    newHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Limita il caricamento delle risorse allo stesso dominio di origine
    newHeaders.set('Cross-Origin-Resource-Policy', 'same-origin');

    // Abilita la protezione XSS nativa dei browser legacy
    newHeaders.set('X-XSS-Protection', '1; mode=block');

    // I codici di stato 204 (No Content) e 304 (Not Modified) non possono possedere un corpo
    if (response.status === 204 || response.status === 304) {
        return new Response(null, {
            status: response.status,
            statusText: response.statusText,
            headers: newHeaders
        });
    }

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders
    });
};
Object.freeze(injectSecurityHeaders);


/**
 * 🚦 SMITIZZAZIONE E INTERCETTAZIONE: Vigile Urbano e Gateway di Sicurezza Net-Layer.
 * Intercetta ogni singola richiesta telematica in uscita dal frontend dell'applicazione.
 * Applica i filtri di normalizzazione degli URI, isola le richieste core e devia l'instradamento
 * verso le strategie crittografiche del Bunker (AES-GCM) o verso il Magazzino di cache utente.
 * @param {FetchEvent} e - Evento di recupero della risorsa telematica.
 * @returns {void} Sblocca il thread rispondendo direttamente tramite e.respondWith().
 */
const BROKEN_IMAGE_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="#444" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="21" x2="21" y2="3"/><path d="M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M21 15l-5-5L5 21"/></svg>`;
const GLOBAL_BROKEN_BLOB = new Blob([BROKEN_IMAGE_SVG_STRING], { type: 'image/svg+xml' });
Object.freeze(GLOBAL_BROKEN_BLOB);

let globalPlaceholderBlob = null;

self.addEventListener('fetch', (event) => {
    // 🚧 SEZIONE I A : NORMALIZZAZIONE E FILTRAGGIO FLUSSI IN INGRESSO
    // Isola lo scope della richiesta, valida metodo/schema telematico ed esegue il check di Same-Origin.
	const url = new URL(event.request.url);
	const cleanPath = normalize(url.pathname);
        try {
            // 🪨️ HARDENING: Schema ( http/https ), Metodi ( GET/HEAD/POST ) ed Origine Stretta
            const currentScheme = url.protocol.toLowerCase();
            const currentMethod = event.request.method.toUpperCase();
            const allowedSchemes = CONFIG.ALLOWED_SCHEMES.map(s => s.toLowerCase());
            const allowedMethods = CONFIG.ALLOWED_METHODS.map(m => m.toUpperCase());
            if ( !allowedSchemes.includes(currentScheme) ||
             !allowedMethods.includes(currentMethod) ||
             url.origin !== self.location.origin
             ) {
                 return; // ⏩ Delegato direttamente al browser
        }

        // 🛑 Intercetta il segnale di chiusura scheda/PWA inviato in keepalive (funziona anche offline)
        if (url.pathname.endsWith('__panzer_close_vault__') && currentMethod === 'POST') {
            event.respondWith((async () => {
                // 🧹 Azzera la chiave di cifratura volatile in RAM e forza un nuovo controllo caveau
                encryptionKey = null;
                lastVaultCheck = 0;

                // 🗄️ Svuota la chiave di sessione persistita per impedire il riutilizzo dopo la chiusura
                try {
                    await purgeSessionKey();
                } catch (_) {}

                // ✅ Risponde in locale con 204 No Content senza toccare la rete
                return new Response(null, { status: 204 });
            })());
            return;
        }
    } catch (e) {
        return; // 🛑 Blocco difensivo in caso di URL telematico corrotto o non parsabile
    }

    // 🚧 SEZIONE I B : GESTIONE CACHE & FALLBACK...
    event.respondWith((async () => {
        // ⏱️ Marcatore iniziale:
        const startFetchTime = performance.now();
        let finalPath = cleanPath;

		if (finalPath === normalize(BASE_PATH) || finalPath.endsWith('/')) {
			const mainEntry = activeCoreAssets.find(asset => asset.toLowerCase().includes('.html'));
			finalPath = normalize(mainEntry);
		}
        const mainCache = await caches.open(CONFIG.cacheName);
        const userCache = await caches.open(CONFIG.userCacheName);
        const existsInMain = await mainCache.match(finalPath, { ignoreSearch: true });
		const cached = existsInMain || await userCache.match(finalPath, { ignoreSearch: true });

		const isCoreAsset = CORE_ASSETS_SET.has(finalPath);
        const shouldBeEncrypted = isCoreAsset || existsInMain;
		const targetCache = shouldBeEncrypted ? "📦🛡️ (Bunker)" : "📦🔓 (Magazzino)";

		// Scarto Tecnico mio !
		if (event.request.url.includes('favicon.ico')) {
            return new Response(null, { status: 204 });
        }
		// 🛡️ DEFINIZIONI ANTICIPATE ...
		const contentsType = event.request.headers.get('Accept') || "";
        const isHTML = contentsType.includes('text/html') || finalPath.endsWith('.html') || finalPath === normalize(BASE_PATH);

        // v2.0 - 🛡️ BLOCCO CONDIVISO: Elaborazione, validazione forense, cifratura e salvataggio nel bunker/magazzino
        const processAndStore = async (responseToProcess, controllerSignal) => {
            //await waitTillIdle(50);
            if (event.request.method.toUpperCase() !== 'GET') {
                return;
            }
			try {
                const isOk = await verifyVaultIntegrity();
                if (!isOk || !encryptionKey) throw new Error("VAULT_LOCKED_NO_KEY");
                if (!responseToProcess || !isLogicEnabled || isSyncing) return;

                const contentType = responseToProcess.headers.get('Content-Type') || '';
                const lastMod = responseToProcess.headers.get('Last-Modified');
                const localLastMod = existsInMain ? existsInMain.headers.get('X-PWA-LastMod') : null;
                const UserlocalLastMod = cached ? cached.headers.get('X-PWA-LastMod') : null;

                if (lastMod && ((localLastMod && lastMod === localLastMod) || (UserlocalLastMod && lastMod === UserlocalLastMod))) {
					console.info(`👮‍♂🚫♻️ SW: Risorsa Fresca Esistente !\n🌐💾🚫 SALVATAGGIO Anullato :\n ${finalPath}`);
					return;
                }
				
                const check = await isValidBlob(responseToProcess, contentType, 0, false, controllerSignal);
                if (check.valid) {
                    let finalBlob = check.blob;
                    const updatedHeaders = new Headers(responseToProcess.headers);
                    const pwaDate = Date.now().toString();
                    updatedHeaders.set('X-PWA-Date', pwaDate);
                    if (lastMod) updatedHeaders.set('X-PWA-LastMod', lastMod);

					console.info(`👮‍♂⚡️ SW: SALVA RISORSA da WEB In Background :\n🔄💾 [ ${targetCache} ]\n♻️ File: ${finalPath}`);

                    if (shouldBeEncrypted) {
                        finalBlob = await encryptBlob(finalBlob);
                        updatedHeaders.set('X-PWA-Encrypted', 'true');
                    } else {
                        // 🧬 Impronta vincolata a blob, percorso, MIME, data/Last-Modified e salt di sessione (se sbloccata)
                        const integrityTag = await getHash(finalBlob, 'SHA-256', {
                            mode: 'sign',
                            context: {
                                path: finalPath,
                                type: contentType,
                                date: pwaDate,
                                lastMod: lastMod || ''
                            }
                        });
                        if (integrityTag) {
                            updatedHeaders.set('X-PWA-Hash', integrityTag);
                        }
                    }

                    const targetCacheObj = shouldBeEncrypted ? mainCache : userCache;
                    let bufferToClear = (finalBlob instanceof Uint8Array) ? finalBlob : null;

                    try {
                        await targetCacheObj.put(finalPath, new Response(finalBlob, {
                            status: responseToProcess.status,
                            statusText: responseToProcess.statusText,
                            headers: updatedHeaders
                        }));
                        console.info(`✅🔄💾 SW: [ ${targetCache} ], Aggiornamento - File: ${finalPath}`);
                    } catch (cacheError) {
                        // 🏴‍☠️ ACCECAMENTO INTERMEDIO:
                        const cleanCacheErr = {};
                        Object.defineProperties(cleanCacheErr, {
                            name: { value: "CacheWriteError", enumerable: true },
                            message: { value: "Impossibile allocare la risorsa nel segmento isolato", enumerable: true },
                            stack: { value: undefined, configurable: false, writable: false, enumerable: false }
                        });
                        Object.freeze(cleanCacheErr);
                        console.error(`💥⚠️ SW: Fallimento scrittura in ${targetCache} - File: ${finalPath}`, cleanCacheErr);
                        if (await QuotaExceeded_User_Assets(cacheError) !== false) {
                            try {
                                await targetCacheObj.put(finalPath, new Response(finalBlob, {
                                    status: responseToProcess.status,
                                    statusText: responseToProcess.statusText,
                                    headers: updatedHeaders
                                }));
                                console.info(`✅🔄💾 SW: [ ${targetCache} ], Salvataggio riuscito dopo pulizia: ${finalPath}`);
                            } catch (retryError) {
                                // 🏴‍☠️ ACCECAMENTO SUL RETRY: Distruzione dello Stack Trace sul fallimento definitivo
                                const cleanRetryErr = {};
                                Object.defineProperties(cleanRetryErr, {
                                    name: { value: "FatalCacheStorageError", enumerable: true },
                                    message: { value: "Saturazione persistente o violazione del perimetro di archiviazione", enumerable: true },
                                    stack: { value: undefined, configurable: false, writable: false, enumerable: false }
                                });
                                Object.freeze(cleanRetryErr);
                                console.error("🧹❌ SW: Fallimento critico anche dopo pulizia:", cleanRetryErr);
                                throw cleanRetryErr; // Rilanciamo l'errore già accecato verso il catch superiore
                            }
                        } else {
                            console.warn("📦⚠️ SW: Update cache fallito:", cleanCacheErr);
                            throw cleanCacheErr; // Rilanciamo l'errore già accecato verso il catch superiore
                        }
                    } finally {
                        if (bufferToClear) {
                            bufferToClear.fill(0);
                            console.log(`🛡️🧹 SW: Bonifica RAM eseguita per: ${finalPath}`);
                        }
                    }
                } else {
                    throw new Error(`Integrità/DNA Fallito per ${finalPath}`);
                }
            } catch (err) {
                // 🪝🛡️⏱️ INNESTO TEMPORALE ANTI-PROFILING NELLA PIPELINE DI BACKGROUND
                if (typeof injectTimingNoise === 'function') await injectTimingNoise(startFetchTime, 30);

                // 🏴‍☠️ ANTI-PROFILING: Sterilizzazione radicale dello Stack Trace del fallimento DNA/Scrittura
                console.error("💥💾 SW: Errore fatale nel flusso di salvataggio in fetch: ", createCleanError("ForensicValidationError", err && err.message ? String(err.message) : "Eccezione controllata nel modulo Fetch Vault"));
            }
        };
        
        		const SWR_SAVE = async (event, C_Method, requireValid = false) => {
			if (C_Method === 'GET') {
				const isOnline = await checkRealOnline('fetch');
				if (!isOnline) {
					return null;
				}
			}
			// 🌐 SEZIONE II.I: FLUSSO DI INSTRADAMENTO, LA RETE E ATTIVA ( ONLINE GATEWAY )
			// CACHE MISS: Nessuna cache locale, fetch di rete immediato per la Ux
			let tId = null;
			try {
				const currentProfile = getNetworkProfile(self.navigator);
				const baseTimeoutMs = currentProfile.timeout * 1000;
				const TIMEOUT_MS = (C_Method === 'HEAD')
					? Math.min(baseTimeoutMs, 5500)
					: baseTimeoutMs;
				const controller = new AbortController();
				tId = setTimeout(() => controller.abort(), TIMEOUT_MS);
				const fetchSignal = globalAbortController
					? AbortSignal.any([globalAbortController?.signal, controller?.signal])
					: controller?.signal;

				const networkResponse = await fetch(event.request, {
					cache: 'no-cache',
					signal: fetchSignal
				});
				clearTimeout(tId);

				if (!networkResponse) {
					return null;
				}

				// 🛡️ Se il server risponde con errore 5xx, lasciamo spazio all'eventuale copia valida in cache
				if (networkResponse.status >= 500) {
					return null;
				}

				// 🛡️🚧 SBARRAMENTO & VALIDAZIONE RISPOSTA DI RETE (escluso HEAD)
				if (networkResponse.ok && C_Method !== 'HEAD') {
					if (requireValid) {
						const contentType = networkResponse.headers.get('Content-Type') || '';
						const expectedSize = parseInt(networkResponse.headers.get('Content-Length') || '0', 10);
						const check = await isValidBlob(networkResponse.clone(), contentType, expectedSize, false, fetchSignal);
						if (!check.valid) {
							if (typeof injectTimingNoise === 'function') {
								await injectTimingNoise(startFetchTime, 45);
							}
							return null;
						}
					}

					if (C_Method === 'GET' && isLogicEnabled && !isSyncing) {
						event.waitUntil(processAndStore((networkResponse.clone()), fetchSignal));
					}
				}

				// 💉🔰️ Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser.
				return injectSecurityHeaders(networkResponse);
			} catch (_) { // 🔇
				clearTimeout(tId);
				return null;
			}
		};
		// 🌐 SEZIONE II: FLUSSO DI INSTRADAMENTO RETE ( SWR / NetworkFirst )
		// Se la telemetria rileva connettività reale, attiva il canale polimorfo dando priorità alla rete
		// o avviando la routine di sincronizzazione asincrona e aggiornamento dei magazzini in background.
		const finalStrategy = assegnaFlussoPolimorfo(cached, self.navigator);
		const currentMethod = event.request.method.toUpperCase();

		// 🔐🌐 Estensione essenziale di pagina web a caveau chiuso: delegata a NetworkFirst (che verifica la rete reale tramite fetch)
		const cleanReqPath = finalPath.split('?')[0].split('#')[0].toLowerCase();
		const isRootEntry = cleanReqPath === '/' || cleanReqPath === normalize(BASE_PATH).toLowerCase() || cleanReqPath.endsWith('/');
		const reqExt = isRootEntry
			? 'html'
			: (cleanReqPath.includes('.') ? cleanReqPath.split('.').pop() : '');
		const isVaultClosedCodeOnlineOnly = !encryptionKey &&
			Array.isArray(CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY) &&
			CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY.includes(reqExt);

		// 🎯 STRATEGIA: Network-First, altrimenti SWR se c'è cache ( zero attese su reti lente ).
		if (finalStrategy === 'NetworkFirst' || (isCoreAsset && !cached) || isNewInstallation || isVaultClosedCodeOnlineOnly) {
			// 🌐❌ Se NetworkFirst fallisce per rete assente, errore 5xx o DNA non valido ma c'è la cache, passiamo alla cache
			const netRes = await SWR_SAVE(event, currentMethod, true);
			if (netRes !== null) {
				return netRes;
			}
		} else if (finalStrategy === 'SWR') {
			// 🚀 SWR Immediato: Save Background ...
			if (currentMethod === 'GET' && !isSyncing) {
				event.waitUntil(SWR_SAVE(event, currentMethod, false));
			}
			// 🗄️ CADE NELLA SEZIONE III: ( CACHE HIT LAYER )
			//console.info(`👮‍♂🗄️ SW: Erogazione Risorsa da Cached ( 🚀 SWR ) :\n ${finalPath} ]`);
		}
		if ( cached ) {
			// 🗄️ SEZIONE III: FALLBACK LOCALE E COERENZA INTERNA ( CACHE HIT LAYER )
			// Intercetta la risorsa memorizzata localmente nelle stive. Se l'asset appartiene al Bunker Core,
			// devia il flusso verso il modulo di decrittazione asincrona nativa per ripristinare il plaintext.
            if (cached.headers.get('X-PWA-Encrypted') === 'true') {
                let buffer = null;
                let decrypted = null;
                let exactBuffer = null;
                let plainBytesView = null;

                try {
                    const isOk = await verifyVaultIntegrity();
                    if (!isOk || !encryptionKey) throw new Error("VAULT_LOCKED_NO_KEY");

                    buffer = await cached.clone().arrayBuffer();
                    decrypted = await decryptBuffer(buffer);
                    buffer = null;

                    if (decrypted && decrypted.byteLength > 0) {
                        const detectedContentType = cached.headers.get('Content-Type') || '';
                        const dotIdx = finalPath.lastIndexOf('.');
                        const ext = dotIdx !== -1 ? finalPath.substring(dotIdx + 1).toLowerCase() : '';

                        const decryptedBytes = new Uint8Array(decrypted);
                        exactBuffer = decryptedBytes.buffer.slice(
                            decryptedBytes.byteOffset,
                            decryptedBytes.byteOffset + decryptedBytes.byteLength
                        );
                        decryptedBytes.fill(0);
                        decrypted = null;

                        // 🛡️ DNA CHECK FORENSE POST-DECRITTAZIONE SUL PLAINTEXT
                        const decryptedBlob = new Blob([exactBuffer], { type: detectedContentType });
                        const forensicCheck = await isValidBlob(decryptedBlob, detectedContentType, 0, true, globalAbortController?.signal);
                        if (!forensicCheck.valid) {
                            throw new Error("VAULT_PLAINTEXT_DNA_CORRUPTED");
                        }

                        plainBytesView = new Uint8Array(exactBuffer);
                        const safePayloadBlob = new Blob([plainBytesView], { type: detectedContentType });
                        plainBytesView.fill(0);
                        plainBytesView = null;
                        exactBuffer = null;

                        const secureHeaders = new Headers({
                            'Content-Type': detectedContentType,
                            'X-PWA-Source': 'Bunker-Decrypted',
                            'Content-Length': safePayloadBlob.size.toString(),
                            'Cache-Control': 'private, no-cache, max-age=0',
                            'Pragma': 'no-cache',
                            'Expires': '0'
                        });
                        if (ext && CONFIG.extExlPHr.includes(ext)) {
                            secureHeaders.set('Content-Disposition', `inline; filename="secure_document.${ext}"`);
                        }

                        const outResponse = new Response(safePayloadBlob, { status: 200, headers: secureHeaders });
                        console.info(`💾🛡️ SW: Risorsa estratta dal, ${targetCache}\nURL : ${finalPath}\n🛡️🧹 SW: Bonifica RAM eseguita.`);
                        return injectSecurityHeaders(outResponse);
                    }

                    throw new Error("VAULT_PLAINTEXT_EMPTY");
                } catch (err) {
                    const isVaultError = err && err.message === 'VAULT_LOCKED_NO_KEY';
                    // 🪝🛡️⏱️ INNESTO TEMPORALE SU FALLIMENTO DECRITTAZIONE (PREVIENE TIMING ATTACKS SULLE CHIAVI)
                    if (typeof injectTimingNoise === 'function') {
                        await injectTimingNoise(startFetchTime, isVaultError ? 150 : 120);
                    }

                    // 🏴‍☠️ ACCECAMENTO: Rimozione totale delle tracce crittografiche dall'oggetto errore
                    const cleanDecryptErr = createCleanError(
                        "CryptoShieldError",
                        isVaultError ? "VAULT_LOCKED_NO_KEY" : "Decryption integrity violation"
                    );
                    console.error(`❌🔑 SW: Decrittazione fallita per :\n ${finalPath}`, cleanDecryptErr);

                    if (isVaultError) {
                        // 🚧🔐 Errore temporaneo: caveau bloccato o chiave assente. Nessuna cancellazione della risorsa.
                        // 🖥️ Navigazione HTML: il SW genera la pagina di sblocco (PIN / Passkey) al posto dell'errore.
                        // 🛡️ Risorse non HTML (immagini, PDF, script): restano negate (403) finché il caveau è chiuso.
                        if (isHTML && event.request.mode === 'navigate') {
                            return generateUnlockPage();
                        }
                        return new Response("⚠️🛡️Security Violation: 🗄️🚫 Vault Error...", { status: 403 });
                    }

                    // 🗑️ Errore strutturale/corruzione accertata: la risorsa viene eliminata dalla cache.
                    let deletedMain = false;
                    try {
                        deletedMain = await mainCache.delete(finalPath, { ignoreSearch: true });
                    } catch (_) {
                        deletedMain = false;
                    }
                    if (deletedMain) {
                        console.log(`⚠️🧹 SW: Risorsa Corrotta nel ( 🛡️ Bunker )\n✅ eliminata correttamente: ${finalPath}`);
                    }
                    if (isHTML) {
                        return await generateErrorPage(globalPlaceholderBlob, url.pathname);
                    }
                    return new Response(null, {
                        status: deletedMain ? 404 : 500,
                        statusText: deletedMain ? "Resource Corrupted & Deleted" : "Vault Decryption Error"
                    });
                } finally {
                    // 🧼 BONIFICA GARANTITA RAM:
                    if (plainBytesView instanceof Uint8Array) {
                        try { plainBytesView.fill(0); } catch (_) {}
                        plainBytesView = null;
                    }
                    if (exactBuffer instanceof ArrayBuffer) {
                        try { new Uint8Array(exactBuffer).fill(0); } catch (_) {}
                        exactBuffer = null;
                    }
                    if (decrypted instanceof ArrayBuffer) {
                        try { new Uint8Array(decrypted).fill(0); } catch (_) {}
                        decrypted = null;
                    }
                    if (buffer instanceof ArrayBuffer) {
                        try { new Uint8Array(buffer).fill(0); } catch (_) {}
                        buffer = null;
                    }
                }
            } else {
                try {
                    const blob = await cached.clone().blob();
                    const mimeType = cached.headers.get('Content-Type') || '';
                    const storedHash = cached.headers.get('X-PWA-Hash');
                    const isVaultUnlocked = Boolean(encryptionKey);

                    if (isVaultUnlocked && storedHash) {
                        const isHashValid = await getHash(blob, 'SHA-256', {
                            mode: 'verify',
                            expectedHash: storedHash,
                            context: {
                                path: finalPath,
                                type: mimeType,
                                date: cached.headers.get('X-PWA-Date') || '',
                                lastMod: cached.headers.get('X-PWA-LastMod') || ''
                            }
                        });

                        if (!isHashValid) {
                            console.info(`🧬❌ SW: Impronta userCache non valida o manomessa per: ${finalPath}`);
                            try {
                                await userCache.delete(finalPath, { ignoreSearch: true });
                            } catch (_) {}
                            if (isHTML) {
                                return await generateErrorPage(globalPlaceholderBlob, url.pathname);
                            }
                            return new Response(null, { status: 404, statusText: "Resource Tampered & Deleted" });
                        }
                    } else {
                        if (!isVaultUnlocked && storedHash) {
                            console.info(`🧬⏳ SW: Impronta X-PWA-Hash presente ma caveau bloccato; ripiego su DNA check per: ${finalPath}`);
                        }
                        const check = await isValidBlob(blob, mimeType, 0, false, globalAbortController?.signal);
                        if (!check.valid) {
                            try {
                                await userCache.delete(finalPath, { ignoreSearch: true });
                            } catch (_) {}
                            if (isHTML) {
                                return await generateErrorPage(globalPlaceholderBlob, url.pathname);
                            }
                            return new Response(null, { status: 404, statusText: "Resource Corrupted & Deleted" });
                        }
                    }
                } catch (_) {}
                console.info(`💾🛡️ SW: Risorsa estratta dal, ${targetCache}\nURL : ${finalPath}`);
                // 💉🔰️ Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser.
                return injectSecurityHeaders( cached.clone() );
            }
		} else {
		    // 🖼️ SEZIONE IV.I: FILTRO MULTIMEDIALE
		    // Gestisce gli asset grafici analizzando l'estensione del percorso. Il blocco opera su due livelli:
		    // Rilevamento e deviazione su estensioni varianti (altPath) con tracciamento forense via console.info.
		    const dotIdx = finalPath.lastIndexOf('.');
		    let altPath = null;
			let altCached_Find = false;
			const isExcluded = CONFIG.extExlPHr.some(ext => finalPath.toLowerCase().endsWith('.' + ext));
			const imageExtensions = CONFIG.extensions.filter(ext => !CONFIG.extExlPHr.includes(ext));
			const imgRegex = new RegExp(`\\.(${imageExtensions.join('|')})$`, 'i');
			const isImageRequest = (contentsType.includes('image/') && !isHTML) || imgRegex.test(finalPath);
			
		    if (isImageRequest && dotIdx > 0) {
                const basePath = finalPath.substring(0, dotIdx);

		        for (let variantExt of CONFIG.extensions) {
		            altPath = basePath + '.' + variantExt;
		            if (altPath === finalPath) continue;
                    let buffer = null;
                    let decrypted = null;
                    let exactBufferIMG = null;
                    let plainImgView = null;
                    try {
                        const fromMain = await mainCache.match(altPath, { ignoreSearch: true });
                        const fromUser = fromMain ? null : await userCache.match(altPath, { ignoreSearch: true });
                        const altCached = fromMain || fromUser;
                        if (altCached) {
                            const contentTypeIMG = altCached.headers.get('Content-Type') || '';
                            if (contentTypeIMG.includes('image/')) {
                                console.info(`🛸🎯 SW Recovery: Trovata variante :\n ${altPath}`);
                                altCached_Find = true;
                                if (altCached.headers.get('X-PWA-Encrypted') === 'true') {
                                    const isAltOk = await verifyVaultIntegrity();
                                    if (!isAltOk || !encryptionKey) {
                                        altCached_Find = false;
                                        continue;
                                    }
                                    buffer = await altCached.clone().arrayBuffer();
                                    decrypted = await decryptBuffer(buffer);
                                    buffer = null;
                                    if (decrypted && decrypted.byteLength > 0) {
                                        const variantExtLower = variantExt.toLowerCase();

                                        const decryptedBytesIMG = new Uint8Array(decrypted);
                                        exactBufferIMG = decryptedBytesIMG.buffer.slice(
                                            decryptedBytesIMG.byteOffset,
                                            decryptedBytesIMG.byteOffset + decryptedBytesIMG.byteLength
                                        );
                                        decryptedBytesIMG.fill(0);
                                        decrypted = null;

                                        plainImgView = new Uint8Array(exactBufferIMG);
                                        const safeImgBlob = new Blob([plainImgView], { type: contentTypeIMG || 'image/png' });
                                        plainImgView.fill(0);
                                        plainImgView = null;
                                        exactBufferIMG = null;

                                        const secureHeaders = new Headers({
                                            'Content-Type': contentTypeIMG,
                                            'X-PWA-Source': 'Bunker-Decrypted',
                                            'Content-Length': safeImgBlob.size.toString(),
                                            'Cache-Control': 'private, no-cache, max-age=0',
                                            'Pragma': 'no-cache',
                                            'Expires': '0'
                                        });
                                        if (CONFIG.extExlPHr.includes(variantExtLower)) {
                                            secureHeaders.set('Content-Disposition', `inline; filename="secure_document.${variantExtLower}"`);
                                        }

                                        const variantResponse = new Response(safeImgBlob, { status: 200, headers: secureHeaders });
                                        // 💉🔰️ Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser.
                                        return injectSecurityHeaders(variantResponse);
                                    }
                                } else if (fromUser) {
                                    const altBlob = await altCached.clone().blob();
                                    const altStoredHash = altCached.headers.get('X-PWA-Hash');
                                    const isVaultUnlocked = Boolean(encryptionKey);

                                    if (isVaultUnlocked && altStoredHash) {
                                        const isAltHashValid = await getHash(altBlob, 'SHA-256', {
                                            mode: 'verify',
                                            expectedHash: altStoredHash,
                                            context: {
                                                path: altPath,
                                                type: contentTypeIMG,
                                                date: altCached.headers.get('X-PWA-Date') || '',
                                                lastMod: altCached.headers.get('X-PWA-LastMod') || ''
                                            }
                                        });

                                        if (!isAltHashValid) {
                                            console.info(`🧬❌ SW: Variante userCache non valida o manomessa: ${altPath}`);
                                            try {
                                                await userCache.delete(altPath, { ignoreSearch: true });
                                            } catch (_) {}
                                            altCached_Find = false;
                                            continue;
                                        }
                                    } else {
                                        const altCheck = await isValidBlob(altBlob, contentTypeIMG, 0, false, globalAbortController?.signal);
                                        if (!altCheck.valid) {
                                            try {
                                                await userCache.delete(altPath, { ignoreSearch: true });
                                            } catch (_) {}
                                            altCached_Find = false;
                                            continue;
                                        }
                                    }
                                }
                                // 💉🔰️ Iniezione chirurgica delle intestazioni di sicurezza prima di servire la risposta al browser.
                                return injectSecurityHeaders( altCached.clone() );
                            }
                        }
                    } catch (decryptErr) { // 🔇
                        altCached_Find = false;
                        continue;
                    } finally {
                        // 🧼 BONIFICA GARANTITA RAM:
                        if (plainImgView instanceof Uint8Array) {
                            try { plainImgView.fill(0); } catch (_) {}
                            plainImgView = null;
                        }
                        if (exactBufferIMG instanceof ArrayBuffer) {
                            try { new Uint8Array(exactBufferIMG).fill(0); } catch (_) {}
                            exactBufferIMG = null;
                        }
                        if (buffer instanceof ArrayBuffer) {
                            try { new Uint8Array(buffer).fill(0); } catch (_) {}
                            buffer = null;
                        }
                        if (decrypted instanceof ArrayBuffer) {
                            try { new Uint8Array(decrypted).fill(0); } catch (_) {}
                            decrypted = null;
                        }
                    }
		        }
		    }
			// 🖼️ SEZIONE IV.II: EROGAZIONE PLACEHOLDER ( GRAPHIC RESILIENCE )
			 // Fallback finale con iniezione del vettore statico base64 o SVG di emergenza.
			if ( isImageRequest || isHTML ) {
				if( !altCached_Find && currentMethod === 'HEAD' ) {
					return new Response(null, { status: 404, statusText: "HEAD RES IMG NOT FOUND" });
				}
			    const placeholderPath = normalize(CONFIG.defPlaceHolderLogo);
			    const placeholder = await caches.match(placeholderPath);
			    if ( placeholder ) {
			        let bufferP = null;
			        let decryptedP = null;
			        let exactBufferP = null;
			        let plainPlaceholderView = null;
			        try {
			            if (globalPlaceholderBlob === null) {
			                if (placeholder.headers.get('X-PWA-Encrypted') === 'true') {
			                    const isPhOk = await verifyVaultIntegrity();
			                    if (isPhOk && encryptionKey) {
			                        bufferP = await placeholder.clone().arrayBuffer();
			                        decryptedP = await decryptBuffer(bufferP);
			                        bufferP = null;

			                        if (decryptedP && decryptedP.byteLength > 0) {
			                            const decryptedBytesP = new Uint8Array(decryptedP);
			                            exactBufferP = decryptedBytesP.buffer.slice(
			                                decryptedBytesP.byteOffset,
			                                decryptedBytesP.byteOffset + decryptedBytesP.byteLength
			                            );
			                            decryptedBytesP.fill(0);
			                            decryptedP = null;

			                            plainPlaceholderView = new Uint8Array(exactBufferP);
			                            globalPlaceholderBlob = new Blob(
			                                [plainPlaceholderView],
			                                { type: placeholder.headers.get('Content-Type') || 'image/png' }
			                            );
			                            plainPlaceholderView.fill(0);
			                            plainPlaceholderView = null;
			                            exactBufferP = null;
			                        }
			                    }
							} else {
		                        globalPlaceholderBlob = await placeholder.clone().blob();
		                    }
		                }
			            if (isImageRequest && !isHTML && !isExcluded && globalPlaceholderBlob ) {
			                console.info(`🖼️🩹 SW Placeholder: Emergenza -> ${finalPath}`);
			                return new Response(globalPlaceholderBlob, {
			                    status: 200,
			                    headers: {
			                        'Content-Type': placeholder.headers.get('Content-Type') || 'image/png',
			                        'Content-Length': globalPlaceholderBlob.size.toString(),
			                        'X-PWA-Source': 'Bunker-Placeholder'
                                }
			                });
			            }
			        } catch (err) { // 🔇
			            // 🧼 BONIFICA DI EMERGENZA RAM:
			            if (plainPlaceholderView instanceof Uint8Array) {
			                try { plainPlaceholderView.fill(0); } catch (_) {}
			                plainPlaceholderView = null;
			            }
			            if (exactBufferP instanceof ArrayBuffer) {
			                try { new Uint8Array(exactBufferP).fill(0); } catch (_) {}
			                exactBufferP = null;
			            }
			            if (bufferP instanceof ArrayBuffer) {
			                try { new Uint8Array(bufferP).fill(0); } catch (_) {}
			                bufferP = null;
			            }
			            if (decryptedP instanceof ArrayBuffer) {
			                try { new Uint8Array(decryptedP).fill(0); } catch (_) {}
			                decryptedP = null;
			            }
			        }
			    }
				// 🎯 FALLBACK DI EMERGENZA.
				if (isImageRequest && !isHTML && !isExcluded) {
				    console.info(`🖼️🩹❌ SW Placeholder Fallback: Emergenza :\n ${finalPath}`);
				    return new Response(GLOBAL_BROKEN_BLOB, {
		                status: 200,
				        headers: {
				           'Content-Type': 'image/svg+xml',
				            'X-PWA-Source': 'Bunker-Placeholder'
				        }
				    });
			    }
			}
		    // 🖥️ SEZIONE V: DISPOSITIVO DI TOLLERANZA AI GUASTI ( CRITICAL FALLBACK BLOCK )
		    if ( !isImageRequest && isExcluded ) {
		        console.info(`📦❌ SW: Recupero fallito per: ${finalPath}`);
		    }
		    if ( isCoreAsset && !isNewInstallation ) {
		        const isOnlineCore = await checkRealOnline('fetch');
		        if (isOnlineCore) {
		            console.info(`⚠️📡 SW CORE: Risorsa critica non recuperabile con rete attiva:\n ${finalPath}`);
		            await CoreAssets_Destroy_Caches();
		        } else {
		            console.info(`📡❌ SW CORE: Rete off-line per risorsa critica:\n ${finalPath}`);
		        }
	     	}
	     	if (isHTML) {
		        return await generateErrorPage(globalPlaceholderBlob, url.pathname);
		    }
		    const fallbackBody = currentMethod === 'HEAD'
		        ? null
		        : `📡🚫 Resource Off-line :\n ${finalPath}`;
		    return injectSecurityHeaders(new Response(fallbackBody, {
		        status: 503,
		        statusText: 'Service Unavailable',
		        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
		    }));
        }
		
    })());
});


self.addEventListener('online', () => {
    console.info("📡📶 SW: Rete rilevata! Pronto per nuovi comandi.");
});

/**
 * 📥🏛️ INSTALLAZIONE SW: Inizializzazione Core e Pre-Cache.
 * Dispone il caricamento forzato dei moduli di sistema e impone il bypass
 * dei tempi di attesa tramite self.skipWaiting() per l'allineamento immediato del Panzer.
 * @param {ExtendableEvent} e - Evento di installazione intercettato dal browser.
 */
self.addEventListener('install', (event) => {
	isNewInstallation = true;
    console.info("🛠️ SW: Installazione in corso...");
    event.waitUntil((async () => {
        console.info("🛠️ SW: Installazione completata, skipWaiting in corso...");
		self.skipWaiting();
        await caches.open(CONFIG.cacheName);
        await caches.open(CONFIG.userCacheName);
    })());
});

/**
 * ⚡⚙️ ATTIVAZIONE SW: Bonifica Archivi e Sblocco Interfaccia.
 * Esegue il subentro immediato nei frontend attivi (clients.claim) e avvia
 * la purga automatica dei magazzini di cache obsoleti non conformi alla versione corrente.
 * @param {ExtendableEvent} e - Evento di attivazione del ciclo di vita.
 */
self.addEventListener('activate', (event) => {
	console.info("⚡ SW: attivazione...");
    event.waitUntil(
        Promise.all([
            self.registration.navigationPreload ? self.registration.navigationPreload.disable() : Promise.resolve(),

            caches.keys().then(keys => {
                return Promise.all(
                    keys.map(k => {
                        if (k !== CONFIG.cacheName && k !== CONFIG.userCacheName) {
							console.info(`🧹📦 SW: Remove Old cache version: ${k}`);
							return caches.delete(k);
                        }
                    })
                );
            }),

            (async () => {
				try {
					const key = await getStoredKey();
					if (key) {
						encryptionKey = key;
						console.info("🗄️✅ SW: Vault Unlock Ok.");
						console.info("🛡️🔍 SW: Check di Sicurezza...");
						await deepVaultValidation();
						console.info("🛡️✅ SW: Integrità Bunker confermata.");
					} else {
						console.info("🗄️🔒 SW: Attivazione completata. Caveau presente ma in attesa di sblocco PIN via IPC ( o prima installazione... ).");
					}

					await cleanUserCache();
				} catch (_) {
					console.info("ℹ️ SW: Stato stiva in attivazione ( Normale al primo avvio in attesa di PIN ).");
				}
            })()
        ]).then(() => self.clients.claim())
    );
});

/**
 * 🚨💾 GESTIONE EMERGENZA STORAGE: Risoluzione errore di quota superata.
 * Interviene quando il Service Worker rileva un errore di 'QuotaExceededError' causato dal riempimento dello spazio di archiviazione disponibile.
 * Avvia una procedura di emergenza per tentare la pulizia della cache utente e ripristinare la funzionalità del sistema.
 * Restituisce true se l'errore era di tipo QuotaExceeded (e la procedura è stata tentata), false altrimenti.
 * In caso di fallimento della procedura di pulizia, logga l'errore critico per il debug diagnostico e restituisce l'errore.
 * @param {Error} e - L'oggetto errore catturato che ha scatenato la procedura.
 * @returns {Promise<boolean|Error>} - True se l'errore è stato gestito, False se l'errore non era di quota, Error in caso di fallimento.
 */
const QuotaExceeded_User_Assets = async (e) => {
	if (e.name === 'QuotaExceededError') {
		console.log("🚨 SW: Storage Pieno!\n Emergency !\n🧹 cleanUserCache !");
		try {
			await cleanUserCache(true);
			await waitTillIdle(500);
			return true;
		} catch(err) {
			console.error("🧹❌ SW: Errore critico durante la pulizia della cache: ", err);
			return err;
		}
	} else {
		return false;
	}
};
Object.freeze(QuotaExceeded_User_Assets);

/**
 * 🗑️ EVACUAZIONE E AGGIORNAMENTO: Purga mirata dei file d'infrastruttura critica.
 * Interviene in caso di Major Update o disallineamento atomico per distruggere esclusivamente i Core Assets da tutte le cache di sistema.
 * Invia una notifica di emergenza in broadcast a tutti i client attivi imponendo il ricaricamento forzato (Reload) dell'applicazione.
 * Protegge il browser da attacchi di Denial of Service interni bloccando l'esecuzione se richiamata a distanza inferiore di 20 secondi dall'ultima esecuzione.
 * @param {string|null} [serverV=null] - Stringa identificativa della nuova versione telematica rilevata dal Radar del server.
 * @returns {Promise<void>}
 */
let lastReloadCommandTime = 0;
const CoreAssets_Destroy_Caches = async (serverV = null) => {
	const now = Date.now();
	if (now - lastReloadCommandTime < 20000) { return; }
	lastReloadCommandTime = now;
	try {
		const keys = await caches.keys();
		await Promise.all(keys.map(async (k) => {
			const cacheX = await caches.open(k);
			await Promise.all(Array.from(CORE_ASSETS_SET).map(asset => cacheX.delete(asset)));
		}));
		console.log("🗑️ SW: Asset core Distrutti con successo...");
		const allClients = await self.clients.matchAll();
		allClients.forEach(client => {
			client.postMessage({
				type: 'CORE_UPDATE_RELOAD',
				sSV: serverV,
				timestamp: now
			});
		});
	} catch (err) {
	    // 🏴‍☠️ ANTI-PROFILING:
		console.error("🚫 SW: Fallimento Distruzione dei file [ ⚙️ CORE ] dalla cache.", createCleanError("CacheEvacuationError", "Fallimento procedura di emergenza evacuazione"))
	}
};
Object.freeze(CoreAssets_Destroy_Caches);

/**
 * 💣🔥 PROCEDURA DISTRUTTIVA D'URGENZA: Tabula Rasa dei DATI.
 * Esegue l'epurazione perentoria e simultanea di tutti i segmenti di cache memorizzati
 * (Bunker e Magazzino) a seguito di un alert di sicurezza o violazione dei dati (Data Breach).
 * @param {string} reason - Verbale motivazionale che ha scatenato la purga di sistema.
 * @returns {Promise<boolean>} Conferma di avvenuta cancellazione dei registri locali.
 */
const Destroy_ALL_Caches = async (err = null) => {
	globalAbortController.abort();
    globalAbortController = new AbortController();
	console.error("💣 SW: Errore critico rilevato, Avvio Distruzione Totale!", err);
	 // 🧹 Reset dello stato in RAM
    encryptionKey = null;
    failedPinAttempts = 0;
    await sessionKeyStore.clear();
    
	const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
    
    // 🧹 Elimina anche il database IndexedDB della stiva
    try {
        await new Promise((res) => {
            const req = indexedDB.deleteDatabase("PWA_Vault");
            req.onsuccess = () => res();
            req.onerror = () => res();
        });
    } catch (_) {}

    const allClients = await self.clients.matchAll();
	allClients.forEach(client => {
		client.postMessage({ type: 'CORE_UPDATE_RELOAD', msg: 'DESTROY_ALL_CACHE', msg_err: err });
	});
};
Object.freeze(Destroy_ALL_Caches);

/**
 * 🗄🐺️🐤 WATCHDOG DI SICUREZZA: Ispezione Forense dell'Integrità Crittografica.
 * Esegue un test di cifratura/decrittazione simmetrica ( Canary Loopback ) per rilevare violazioni hardware.
 * Integra una gara asincrona adattiva ( Thermal Shield Race via waitTillIdle ) per isolare falsi positivi di I/O Con X tentativi prima di dichiarare l'Attacco reale !
 * @throws {Error} VAULT_COMPROMISED_AND_CLEANED - Se viene rilevata una violazione strutturale dei DATI.
 */
const deepVaultValidation = async () => {
    // Se la chiave è già attiva in RAM, il caveau è sbloccato e sicuro
    if (encryptionKey !== null) {
        return;
    }

    const MAX_RETRIES = 3;
    let attempt = 0;

    while (attempt < MAX_RETRIES) {
        attempt++;
        let db = null;
        // 🎲 JITTERING: tempo casuale tra 250ms e 600ms (fuori dal try: serve anche nel catch)
        const randomTimeoutMs = (Math.random() * (600 - 250) + 250) * attempt;
        try {
            let hasKeyMaterial = false;
            let isIOStable = false;
            // ⏳💤  Il Timeout si adatta dinamicamente allo stress attuale dell'Event Loop
            const thermalShieldRace = (async () => {
                await waitTillIdle(250, Math.ceil(randomTimeoutMs));
                throw new Error("THERMAL_SHIELD_TIMEOUT");
            })();

            // 🏁 GARA ADATTIVA: L'operazione sul disco contro il respiro della CPU (Verifica wrapped_master_key)
            try {
                hasKeyMaterial = await Promise.race([
                    (async () => {
                        db = await new Promise((resolve, reject) => {
                            const req = indexedDB.open("PWA_Vault", 1);
                            req.onsuccess = () => resolve(req.result);
                            req.onerror = () => reject(new Error("VAULT_DB_ACCESS_ERROR"));
                        });
                        const hasWrapped = await new Promise((resolve, reject) => {
                            const tx = db.transaction("keys", "readonly");
                            const req = tx.objectStore("keys").get("wrapped_master_key");
                            req.onsuccess = () => resolve(!!req.result);
                            req.onerror = () => reject(new Error("VAULT_KEY_READ_ERROR"));
                        });
                        db.close();
                        db = null;
                        return hasWrapped;
                    })(),
                    thermalShieldRace
                ]);

                // Se IndexedDB vince la gara contro il respiro della CPU, il canale I/O è reattivo e stabile
                isIOStable = true;

            } catch (raceErr) {
                if (raceErr.message === "THERMAL_SHIELD_TIMEOUT") {
                    console.warn(`🌡️🛡️ SW: ( Tentativo ${attempt}/${MAX_RETRIES} ) : THERMAL SHIELD \n L'Event Loop 🔁 o 1️⃣/0️⃣ sono saturi.\n 🚧 Sbarramento adattivo ✅.`);
                    isIOStable = false;
                } else {
                    if (db) { try { db.close(); } catch(e){} db = null; }
                    throw raceErr;
                }
            }

            // --- 👨‍⚖️ VERDETTO SULL'ASSENZA DEL PACCHETTO CHIAVE ---
            if (!hasKeyMaterial) {
                if (isIOStable) {
                    // Potrebbe essere un ritardo di transazione: riproviamo prima di gridare all'attacco
                    if (attempt < MAX_RETRIES) {
                        console.warn(`🗄️⚠️ SW: Pacchetto chiave non ancora visibile al tentativo ${attempt}, Ritento.`);
                        await waitTillIdle(250, Math.ceil(randomTimeoutMs));
                        continue;
                    }
                    // 🚨 SCENARIO ATTACCO: Canale sano ma record rimosso dolosamente dal disco.
                    console.error("🗄️🚨 SW: CANALE REATTIVO MA PACCHETTO CHIAVE ASSENTE!\n Rilevata rimozione dolosa dal disco. 💾");
                    throw new Error("VAULT_SECURITY_BREACH_INTEGRITY");
                } else {
                    // FALSO POSITIVO: La CPU o il disco erano bloccati. Attivazione Bunker Shield protettivo.
                    throw new Error("VAULT_EMPTY_TEMPORARY");
                }
            }

            // Se la chiave non è ancora in RAM ma il pacchetto su disco c'è, richiede lo sblocco tramite PIN ma non blocca la stiva
            if (encryptionKey === null) {
                return; 
            }

            // --- DECRITTAZIONE REGOLARE DEL CANARINO ---
            const canaryText = CONFIG.vaultCanaryText;
            const testKey = encryptionKey;
            try {
                const testBlob = new Blob([canaryText], { type: "text/plain" });
                const encryptedBlob = await encryptBlob(testBlob);
                const decryptedBuffer = await decryptBuffer(await encryptedBlob.arrayBuffer());
                const decryptedText = new TextDecoder().decode(decryptedBuffer);
                if (decryptedText !== canaryText) {
                    throw new Error("VAULT_SECURITY_BREACH_INTEGRITY");
                }
                encryptionKey = testKey;
                return; // 🟢
            } catch (cryptoErr) {
                encryptionKey = null;
                throw new Error("VAULT_SECURITY_BREACH_INTEGRITY");
            }

        } catch (err) {
            if (db) {
                try {
                    db.close();
                } catch(e){
                    if (typeof injectTimingNoise === 'function') await injectTimingNoise(performance.now(), 35);
                }
            }

            // Se l'errore è temporaneo o siamo sotto il limite dei tentativi...
            if (err.message !== "VAULT_SECURITY_BREACH_INTEGRITY" && attempt < MAX_RETRIES) {
                console.warn(`🗄️🔄 SW: Tentativo ${attempt} - fallito, Riprovo !`);
                await waitTillIdle(250, Math.ceil(randomTimeoutMs));
                continue;
            }

            if (err.message === "VAULT_SECURITY_BREACH_INTEGRITY") {
                // 💣 EMERGENCY WIPE
                console.error("🗄️🚨 SW: INTEGRITÀ CRITTOGRAFICA FALLITA! - Avvio distruzione Dati...");
                try {
                    await Destroy_ALL_Caches("VAULT_COMPROMISED");
                    await new Promise((resolve) => {
                        const req = indexedDB.deleteDatabase("PWA_Vault");
                        req.onsuccess = () => resolve();
                        req.onerror = () => resolve();
                    });
                    console.log("🗄️🔥 SW: Tabula rasa completata con successo.");
                } catch (purgErr) {
                    console.error("🗄️⚠️ SW: Errore durante la purga del sistema:", purgErr);
                }
                encryptionKey = null;
                throw new Error("VAULT_COMPROMISED_AND_CLEANED");
            }
            console.error("🗄️⚠️ SW: Accesso Vault -> (Security Violation)");
            throw new Error("VAULT_TEMPORARILY_LOCKED");
        }
    }
};
Object.freeze(deepVaultValidation);

/**
 * 🗄️⏳ VERIFICA: Controllo Temporizzato del Caveau.
 * Gestisce l'ancora temporale del Watchdog assicurando la validità della chiave a intervalli regolari.
 * @returns {Promise<boolean>} Esito dello stato di sblocco e integrità del caveau.
 */
let lastVaultCheck = 0;
let isCanaryLock = false;
const CHECK_INTERVAL = 300000;
const verifyVaultIntegrity = async () => {
    const now = Date.now();
    if (encryptionKey === null) {
        await getStoredKey(); // ripristina sessione se non scaduta !
    }
    if (encryptionKey === null) {
        lastVaultCheck = 0;
        try {
            await sessionKeyStore.clear();
        } catch (_) {}
        return false;
    }
    const activeSession = await sessionKeyStore.get();
    if (!activeSession) {
        encryptionKey = null;
        lastVaultCheck = 0;
        try {
            await sessionKeyStore.clear();
        } catch (_) {}
        return false;
    }
    if (now - lastVaultCheck < CHECK_INTERVAL) return true;
    // 🛡️ CONTROLLO ADATTIVO ANTI-CONCORRENZA
    if (isCanaryLock) {
        const inizioInseguimento = Date.now();
        const TIMEOUT_GUARDIA_MS = 8000;
        // Ciclo finché il primo thread non finisce e rilascia il lock
        while (isCanaryLock) {
            // Se superiamo gli 8 secondi di guardia totale, interrompiamo per evitare deadlock di sistema
            if (Date.now() - inizioInseguimento > TIMEOUT_GUARDIA_MS) {
                console.log("🗄🐺️🚨 SW: Timeout di guardia superato in coda di attesa!");
                break;
            }
            // applica la pausa proporzionale al carico hardware
            await waitTillIdle(200, 5000);
        }
        return encryptionKey !== null;
    }
    isCanaryLock = true;
    try {
        await deepVaultValidation();
        lastVaultCheck = Date.now();
        return true;
    } catch (err) {
        console.warn("🗄🐺️⚠️ SW: Validazione temporaneamente fallita: ", err.message);
        return false;
    } finally {
        isCanaryLock = false;
    }
};
Object.freeze(verifyVaultIntegrity);

// 🕐 Contatore globale tentativi falliti in RAM per anti-brute-force
let failedPinAttempts = 0;

/**
 * 🔑🗝️ DERIVAZIONE CHIAVE KEK (Key Encryption Key) :
 * Deriva una chiave crittografica simmetrica sicura a 256 bit dai byte grezzi del PIN utente
 * combinandoli con un Salt casuale tramite l'algoritmo standard industriale PBKDF2
 * (numero di iterazioni configurabile tramite CONFIG.PBKDF2_PIN_Interations, default 100.000, SHA-256).
 * @param {Uint8Array} pinBytes - Array binario contenente i byte del PIN inserito dall'operatore.
 * @param {Uint8Array} salt - Vettore di salt crittografico casuale (16 byte) recuperato dal database.
 * @returns {Promise<CryptoKey>} L'istanza della chiave derivata utilizzata esclusivamente per il Key Wrapping.
 */
const deriveKeyFromPinBytes = async (pinBytes, salt) => {
    const keyMaterial = await crypto.subtle.importKey(
        "raw",
        pinBytes,
        { name: "PBKDF2" },
        false,
        ["deriveKey"]
    );
    const pinIterations = (typeof CONFIG?.PBKDF2_PIN_Interations === "number" && Number.isFinite(CONFIG.PBKDF2_PIN_Interations) && CONFIG.PBKDF2_PIN_Interations > 0)
        ? CONFIG.PBKDF2_PIN_Interations
        : 100000;
    return await crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: salt, iterations: pinIterations, hash: "SHA-256" },
        keyMaterial,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
};
Object.freeze(deriveKeyFromPinBytes);

/**
 * 🔑🎁 KEY WRAPPING (Protezione Master Key a Riposo) :
 * Esporta la Master Key in formato grezzo e la cifra simmetricamente tramite AES-GCM (256-bit)
 * utilizzando la KEK derivata dal PIN dell'utente. Genera un IV (Initialization Vector) casuale da 12 byte
 * e bonifica in RAM i buffer temporanei sensibili al termine dell'operazione.
 * @param {CryptoKey} masterKey - L'istanza originale della Master Key (extractable: false).
 * @param {Uint8Array} pinBytes - Array binario contenente i byte del PIN per la cifratura del pacchetto.
 * @param {Uint8Array} salt - Vettore di salt casuale associato al caveau.
 * @returns {Promise<Uint8Array>} Il pacchetto binario protetto unificato contenente [12B IV + Ciphertext].
 */
const wrapMasterKey = async (masterKey, pinBytes, salt) => {
    let exportedKey = null;
    let wrapped = null;
    try {
        const kek = await deriveKeyFromPinBytes(pinBytes, salt);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        exportedKey = await crypto.subtle.exportKey("raw", masterKey);
        wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, kek, exportedKey);

        const combined = new Uint8Array(iv.length + wrapped.byteLength);
        combined.set(iv);
        combined.set(new Uint8Array(wrapped), iv.length);
        return combined;
    } finally {
        if (exportedKey instanceof ArrayBuffer) {
            try { new Uint8Array(exportedKey).fill(0); } catch (_) {}
        }
        if (wrapped instanceof ArrayBuffer) {
            try { new Uint8Array(wrapped).fill(0); } catch (_) {}
        }
        exportedKey = null;
        wrapped = null;
    }
};
Object.freeze(wrapMasterKey);

/**
 * 🔑📂 KEY UNWRAPPING (Ripristino Master Key in RAM) :
 * Estrae il vettore IV da 12 byte dal pacchetto cifrato e decifra il payload protetto
 * tramite la KEK derivata dal PIN, reimportando la Master Key come oggetto `CryptoKey` non esportabile
 * e bonificando in RAM i byte decifrati grezzi al termine dell'operazione.
 * @param {ArrayBuffer|ArrayBufferView} wrappedData - Il pacchetto binario cifrato estratto dalla stiva IndexedDB.
 * @param {Uint8Array} pinBytes - Array binario contenente i byte del PIN digitato dall'utente.
 * @param {Uint8Array} salt - Vettore di salt associato al caveau.
 * @returns {Promise<CryptoKey>} L'istanza rigenerata della Master Key pronta per il caricamento in RAM volatile.
 * @throws {TypeError} Se wrappedData non è un ArrayBuffer o una vista ArrayBufferView valida.
 */
const unwrapMasterKey = async (wrappedData, pinBytes, salt) => {
    let unwrappedRaw = null;
    try {
        let data = null;
        if (wrappedData instanceof ArrayBuffer) {
            data = new Uint8Array(wrappedData);
        } else if (ArrayBuffer.isView(wrappedData)) {
            data = new Uint8Array(wrappedData.buffer, wrappedData.byteOffset, wrappedData.byteLength);
        } else {
            throw new TypeError("wrappedData deve essere un ArrayBuffer o una vista ArrayBufferView.");
        }

        const kek = await deriveKeyFromPinBytes(pinBytes, salt);
        const iv = data.subarray(0, 12);
        const ciphertext = data.subarray(12);

        unwrappedRaw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, kek, ciphertext);
        return await crypto.subtle.importKey(
            "raw",
            unwrappedRaw,
            { name: "AES-GCM", length: 256 },
            false,
            ["encrypt", "decrypt"]
        );
    } finally {
        if (unwrappedRaw instanceof ArrayBuffer) {
            try { new Uint8Array(unwrappedRaw).fill(0); } catch (_) {}
        }
        unwrappedRaw = null;
    }
};
Object.freeze(unwrapMasterKey);

/**
 * 🔐🧬 DERIVAZIONE CHIAVE KEK PRF (WebAuthn Pseudo-Random Function):
 * Deriva una chiave simmetrica non esportabile a 256 bit (AES-GCM) dall'output binario
 * generato dall'authenticator WebAuthn (estensione PRF) tramite HKDF-SHA256,
 * isolando il dominio crittografico con un info-tag dedicato e un salt casuale.
 * @param {Uint8Array} prfBytes - Materiale binario grezzo restituito da `prf.results.first`.
 * @param {Uint8Array} prfSalt - Salt crittografico casuale associato alla credenziale PRF.
 * @returns {Promise<CryptoKey>} Chiave AES-GCM 256-bit non esportabile per il Key Wrapping PRF.
 */
const deriveKeyFromPrfBytes = async (prfBytes, prfSalt) => {
    const ikm = await crypto.subtle.importKey(
        "raw",
        prfBytes,
        "HKDF",
        false,
        ["deriveKey"]
    );
    const info = new TextEncoder().encode("PANZER_WEBAUTHN_PRF_KEK_V1");
    return await crypto.subtle.deriveKey(
        { name: "HKDF", hash: "SHA-256", salt: prfSalt, info },
        ikm,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
};
Object.freeze(deriveKeyFromPrfBytes);

/**
 * 🛡️🎁 KEY WRAPPING PRF (Protezione Master Key tramite Passkey):
 * Cifra i byte grezzi della Master Key in AES-GCM 256-bit usando la KEK derivata
 * dall'output WebAuthn PRF e un vettore d'inizializzazione (IV) casuale da 12 byte,
 * restituendo un pacchetto binario unificato [12B IV + Ciphertext] e bonificando
 * in RAM la copia temporanea in chiaro al termine dell'operazione.
 * @param {ArrayBuffer|ArrayBufferView} rawMasterBytes - Byte grezzi della Master Key da proteggere (ArrayBuffer o vista tipizzata).
 * @param {Uint8Array} prfBytes - Materiale binario grezzo restituito dall'estensione PRF.
 * @param {Uint8Array} prfSalt - Salt crittografico casuale associato al record PRF.
 * @returns {Promise<Uint8Array>} Pacchetto cifrato unificato [12B IV + Ciphertext].
 * @throws {TypeError} Se rawMasterBytes non è un ArrayBuffer o una vista ArrayBufferView valida.
 */
const wrapMasterKeyWithPrf = async (rawMasterBytes, prfBytes, prfSalt) => {
    let plainCopy = null;
    try {
        if (rawMasterBytes instanceof ArrayBuffer) {
            plainCopy = new Uint8Array(rawMasterBytes.slice(0));
        } else if (ArrayBuffer.isView(rawMasterBytes)) {
            plainCopy = new Uint8Array(
                rawMasterBytes.buffer.slice(
                    rawMasterBytes.byteOffset,
                    rawMasterBytes.byteOffset + rawMasterBytes.byteLength
                )
            );
        } else {
            throw new TypeError("rawMasterBytes deve essere un ArrayBuffer o una vista ArrayBufferView.");
        }

        const kek = await deriveKeyFromPrfBytes(prfBytes, prfSalt);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, kek, plainCopy);

        const combined = new Uint8Array(iv.length + wrapped.byteLength);
        combined.set(iv);
        combined.set(new Uint8Array(wrapped), iv.length);
        return combined;
    } finally {
        if (plainCopy instanceof Uint8Array) {
            plainCopy.fill(0);
        }
        plainCopy = null;
    }
};
Object.freeze(wrapMasterKeyWithPrf);

/**
 * 🗄️🔓 APERTURA CAVEAU: Connessione e Inizializzazione Strutturata (IndexedDB Vault).
 * Apre o aggiorna in modo asincrono l'istanza del database locale cifrato "PWA_Vault",
 * provvedendo alla creazione automatica dello object store "keys" se assente.
 * @returns {Promise<IDBDatabase>} L'istanza attiva del database IndexedDB per la stiva crittografica.
 */
const openVaultDB = () => {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open("PWA_Vault", 1);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains("keys")) {
                db.createObjectStore("keys");
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
};
Object.freeze(openVaultDB);

/** v2.0
 * 🔑⏳ GESTIONE CHIAVE DI SESSIONE: Stiva temporanea opaca con TTL e difesa Anti-Rollback in IndexedDB.
 * Avvolge i byte della chiave attiva tramite AES-GCM 256-bit (chiave di wrapping non esportabile)
 * associandole sia l'istante di creazione (`createdAt`) sia la scadenza temporale (`expiresAt`)
 * per sopravvivere all'ibernazione del Service Worker senza esporre chiavi in chiaro,
 * estendere la sessione oltre il limite o subire manomissioni dell'orologio di sistema (clock rollback).
 */
const SESSION_TTL_MS = 10 * 60 * 1000;
const CLOCK_ROLLBACK_TOLERANCE_MS = 10 * 1000; // ⏱️ Tolleranza anti-falso positivo per micro-sync NTP/rete

// 🔒 Coordinamento blocco/ripristino: dopo un blocco nessuna lettura concorrente può riportare la chiave in RAM.
let vaultLockEpoch = 0;
let vaultLockInFlight = null;
const purgeSessionKey = () => {
    vaultLockEpoch++;
    const task = sessionKeyStore.clear().finally(() => {
        if (vaultLockInFlight === task) vaultLockInFlight = null;
    });
    vaultLockInFlight = task;
    return task;
};

const sessionKeyStore = {
    /**
     * Salva in IndexedDB la chiave di sessione avvolta con AES-GCM, ancorando
     * l'istante di creazione (`createdAt`) e la scadenza temporale (`expiresAt`).
     * @param {CryptoKey|null} key - Chiave simmetrica non esportabile attiva in sessione.
     * @param {number} [ttlMs=SESSION_TTL_MS] - Durata della validità in millisecondi (default 10 minuti).
     * @param {ArrayBuffer|ArrayBufferView|null} [rawBytes=null] - Byte grezzi della chiave da avvolgere.
     * @returns {Promise<void>}
     */
    async set(key, ttlMs = SESSION_TTL_MS, rawBytes = null) {
        if (!key && !rawBytes) return;
        if (!rawBytes) return;

        let db = null;
        let plainCopy = null;
        let packed = null;

        try {
            const sourceBytes = rawBytes instanceof ArrayBuffer
                ? new Uint8Array(rawBytes)
                : ArrayBuffer.isView(rawBytes)
                    ? new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength)
                    : null;

            if (!sourceBytes || sourceBytes.byteLength === 0) return;

            plainCopy = new Uint8Array(sourceBytes.byteLength);
            plainCopy.set(sourceBytes);

            const safeTtl = (typeof ttlMs === "number" && Number.isFinite(ttlMs) && ttlMs > 0)
                ? ttlMs
                : SESSION_TTL_MS;

            const encKey = await crypto.subtle.generateKey(
                { name: "AES-GCM", length: 256 },
                false,
                ["encrypt", "decrypt"]
            );
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const cipher = await crypto.subtle.encrypt(
                { name: "AES-GCM", iv },
                encKey,
                plainCopy
            );

            const cipherBytes = new Uint8Array(cipher);
            packed = new Uint8Array(iv.length + cipherBytes.byteLength);
            packed.set(iv, 0);
            packed.set(cipherBytes, iv.length);

            const now = Date.now();
            db = await openVaultDB();
            await new Promise((res, rej) => {
                try {
                    const tx = db.transaction("keys", "readwrite");
                    const store = tx.objectStore("keys");
                    store.put(encKey, "session_wrap_key");
                    store.put(
                        { wrapped: packed, createdAt: now, expiresAt: now + safeTtl },
                        "session_wrapped_key"
                    );
                    tx.oncomplete = () => res();
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                } catch (err) {
                    rej(err);
                }
            });
        } catch (_) {
        } finally {
            if (packed) {
                try { packed.fill(0); } catch (_) {}
            }
            if (plainCopy) {
                try { plainCopy.fill(0); } catch (_) {}
            }
            if (db) {
                try { db.close(); } catch (_) {}
            }
        }
    },

    /**
     * Recupera e scompatta la chiave di sessione da IndexedDB se valida.
     * Se il TTL è superato o viene rilevato un rollback dell'orologio di sistema
     * (`Date.now() < createdAt - CLOCK_ROLLBACK_TOLERANCE_MS`), elimina il record e restituisce null.
     * @returns {Promise<CryptoKey|null>} Chiave AES-GCM non esportabile ripristinata, oppure null.
     */
    async get() {
        let db = null;
        let decryptedView = null;

        try {
            while (vaultLockInFlight) await vaultLockInFlight;
            const epochAtStart = vaultLockEpoch;
            db = await openVaultDB();
            const { wrapKey, rec } = await new Promise((res, rej) => {
                try {
                    const tx = db.transaction("keys", "readonly");
                    const store = tx.objectStore("keys");
                    const r1 = store.get("session_wrap_key");
                    const r2 = store.get("session_wrapped_key");
                    tx.oncomplete = () => res({ wrapKey: r1.result, rec: r2.result });
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                } catch (err) {
                    rej(err);
                }
            });

            if (!wrapKey || !rec || !rec.wrapped) return null;

            const now = Date.now();
            const isExpired = typeof rec.expiresAt === "number" && now > rec.expiresAt;
            const isClockRolledBack = typeof rec.createdAt === "number" && now < (rec.createdAt - CLOCK_ROLLBACK_TOLERANCE_MS);

            if (isExpired || isClockRolledBack) {
                await sessionKeyStore.clear();
                return null;
            }

            const rawArr = rec.wrapped instanceof ArrayBuffer
                ? new Uint8Array(rec.wrapped)
                : ArrayBuffer.isView(rec.wrapped)
                    ? new Uint8Array(rec.wrapped.buffer, rec.wrapped.byteOffset, rec.wrapped.byteLength)
                    : new Uint8Array(rec.wrapped);

            if (rawArr.byteLength <= 12) return null;

            const iv = rawArr.subarray(0, 12);
            const ct = rawArr.subarray(12);
            const decryptedRaw = await crypto.subtle.decrypt(
                { name: "AES-GCM", iv },
                wrapKey,
                ct
            );

            decryptedView = new Uint8Array(decryptedRaw);
            const imported = await crypto.subtle.importKey(
                "raw",
                decryptedRaw,
                { name: "AES-GCM", length: 256 },
                false,
                ["encrypt", "decrypt"]
            );

            return epochAtStart === vaultLockEpoch ? imported : null;
        } catch (_) {
            return null;
        } finally {
            if (decryptedView) {
                try { decryptedView.fill(0); } catch (_) {}
            }
            if (db) {
                try { db.close(); } catch (_) {}
            }
        }
    },

    /**
     * Cancella in modo esplicito chiave di wrapping e record di sessione da IndexedDB.
     * @returns {Promise<void>}
     */
    async clear() {
        let db = null;
        try {
            db = await openVaultDB();
            await new Promise((res, rej) => {
                try {
                    const tx = db.transaction("keys", "readwrite");
                    const store = tx.objectStore("keys");
                    store.delete("session_wrapped_key");
                    store.delete("session_wrap_key");
                    tx.oncomplete = () => res();
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                } catch (err) {
                    rej(err);
                }
            });
        } catch (_) {
        } finally {
            if (db) {
                try { db.close(); } catch (_) {}
            }
        }
    }
};
Object.freeze(sessionKeyStore);

/**
 * 🔑 GESTIONE STORAGE CHIAVI: Estrazione e Clonazione Strutturata (Key Wrapped & PIN Protected).
 * Recupera l'oggetto CryptoKey opaco da IndexedDB tramite sblocco PIN o ripristina la chiave
 * di sessione ancora valida tramite sessionKeyStore, bonificando i buffer temporanei
 * (inclusi quelli del test canarino) in RAM al termine delle operazioni.
 * @param {Uint8Array|null} [pinBytes=null] - Byte del PIN opzionali per setup o sblocco.
 * @returns {Promise<CryptoKey|null|boolean|string>} L'istanza della chiave simmetrica non esportabile (extractable: false), oppure `"WIPED"` / `false` / `null`.
 */
const getStoredKey = async (pinBytes = null) => {
    if (encryptionKey !== null) return encryptionKey;

    if (!pinBytes) {
        const epochAtStart = vaultLockEpoch;
        const restored = await sessionKeyStore.get();
        if (restored && epochAtStart === vaultLockEpoch) {
            encryptionKey = restored;
            if (typeof lastVaultCheck !== "undefined") {
                lastVaultCheck = Date.now();
            }
            return encryptionKey;
        }
        return null;
    }

    let db = null;
    try {
        db = await openVaultDB();

        let wrappedKey, salt, legacyKey;
        await new Promise((resolve, reject) => {
            try {
                const tx = db.transaction("keys", "readonly");
                const store = tx.objectStore("keys");
                const req1 = store.get("wrapped_master_key");
                const req2 = store.get("vault_salt");
                const req3 = store.get("master_key");

                tx.oncomplete = () => {
                    wrappedKey = req1.result;
                    salt = req2.result;
                    legacyKey = req3.result;
                    resolve();
                };
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(tx.error);
            } catch (err) {
                reject(err);
            }
        });

        // Fallback di retrocompatibilità
        if (!wrappedKey && legacyKey) {
            const newSalt = crypto.getRandomValues(new Uint8Array(16));
            wrappedKey = await wrapMasterKey(legacyKey, pinBytes, newSalt);
            salt = newSalt;

            await new Promise((resolve, reject) => {
                try {
                    const tx = db.transaction("keys", "readwrite");
                    const store = tx.objectStore("keys");
                    store.put(wrappedKey, "wrapped_master_key");
                    store.put(salt, "vault_salt");
                    store.delete("master_key");
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => reject(tx.error);
                    tx.onabort = () => reject(tx.error);
                } catch (err) {
                    reject(err);
                }
            });
        }

        // Se mancano chiave avvolta o salt, il caveau non è inizializzato!
        if (!wrappedKey || !salt) {
            return null;
        }

        // Sblocco e unwrapping con bonifica immediata dei byte grezzi
        const kek = await deriveKeyFromPinBytes(pinBytes, salt);
        const data = wrappedKey instanceof ArrayBuffer
            ? new Uint8Array(wrappedKey)
            : ArrayBuffer.isView(wrappedKey)
                ? new Uint8Array(wrappedKey.buffer, wrappedKey.byteOffset, wrappedKey.byteLength)
                : new Uint8Array(wrappedKey);

        if (data.byteLength <= 12) {
            throw new Error("INVALID_WRAPPED_KEY");
        }

        const iv = data.subarray(0, 12);
        const ciphertext = data.subarray(12);
        const unwrappedRaw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, kek, ciphertext);

        let key = null;
        let buffer = null;
        let canaryCiphertext = null;
        let combined = null;
        let decrypted = null;

        try {
            key = await crypto.subtle.importKey(
                "raw",
                unwrappedRaw,
                { name: "AES-GCM", length: 256 },
                false,
                ["encrypt", "decrypt"]
            );

            // Test canarino di validazione isolato
            const canaryText = CONFIG.vaultCanaryText;
            const testBlob = new Blob([canaryText], { type: "text/plain" });

            const canaryIv = crypto.getRandomValues(new Uint8Array(12));
            buffer = await testBlob.arrayBuffer();
            canaryCiphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: canaryIv }, key, buffer);
            new Uint8Array(buffer).fill(0);
            buffer = null;

            combined = new Uint8Array(canaryIv.length + canaryCiphertext.byteLength);
            combined.set(canaryIv);
            combined.set(new Uint8Array(canaryCiphertext), canaryIv.length);
            new Uint8Array(canaryCiphertext).fill(0);
            canaryCiphertext = null;

            decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: combined.subarray(0, 12) }, key, combined.subarray(12));
            combined.fill(0);
            combined = null;

            const decryptedText = new TextDecoder().decode(decrypted);
            new Uint8Array(decrypted).fill(0);
            decrypted = null;

            if (decryptedText !== canaryText) {
                throw new Error("CANARY_MISMATCH");
            }

            encryptionKey = key;
            if (typeof lastVaultCheck !== "undefined") {
                lastVaultCheck = Date.now();
            }
            await sessionKeyStore.set(encryptionKey, SESSION_TTL_MS, unwrappedRaw);
        } finally {
            if (buffer instanceof ArrayBuffer) {
                try { new Uint8Array(buffer).fill(0); } catch (_) {}
                buffer = null;
            }
            if (canaryCiphertext instanceof ArrayBuffer) {
                try { new Uint8Array(canaryCiphertext).fill(0); } catch (_) {}
                canaryCiphertext = null;
            }
            if (combined instanceof Uint8Array) {
                try { combined.fill(0); } catch (_) {}
                combined = null;
            }
            if (decrypted instanceof ArrayBuffer) {
                try { new Uint8Array(decrypted).fill(0); } catch (_) {}
                decrypted = null;
            }
            try { new Uint8Array(unwrappedRaw).fill(0); } catch (_) {}
        }

        failedPinAttempts = 0;

        // Resetta i tentativi falliti persistenti nello store
        await new Promise((resolve) => {
            try {
                const tx = db.transaction("keys", "readwrite");
                tx.objectStore("keys").put(0, "failed_pin_attempts");
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
                tx.onabort = () => resolve();
            } catch (_) {
                resolve();
            }
        });

        return key;

    } catch (cryptoErr) {
        encryptionKey = null;

        // Gestione persistente dei tentativi falliti tramite IndexedDB
        let currentAttempts = 1;
        if (db) {
            try {
                currentAttempts = await new Promise((resolve, reject) => {
                    try {
                        const tx = db.transaction("keys", "readwrite");
                        const store = tx.objectStore("keys");
                        const getReq = store.get("failed_pin_attempts");
                        getReq.onsuccess = () => {
                            const next = (getReq.result || 0) + 1;
                            store.put(next, "failed_pin_attempts");
                            tx.oncomplete = () => resolve(next);
                            tx.onerror = () => reject(tx.error);
                            tx.onabort = () => reject(tx.error);
                        };
                        getReq.onerror = () => reject(getReq.error);
                        tx.onabort = () => reject(getReq.error);
                    } catch (err) {
                        reject(err);
                    }
                });
            } catch (_) {
                failedPinAttempts++;
                currentAttempts = failedPinAttempts;
            }
        } else {
            failedPinAttempts++;
            currentAttempts = failedPinAttempts;
        }

        failedPinAttempts = currentAttempts;

        if (currentAttempts >= 3) {
            console.error("🚨 SW: 3 tentativi PIN falliti! Tabula Rasa totale di sicurezza.");

            // 🚀 Esecuzione in background...
            (async () => {
                try {
                    await Destroy_ALL_Caches("PIN_BRUTE_FORCE_DETECTED");
                    await new Promise((res) => {
                        const req = indexedDB.deleteDatabase("PWA_Vault");
                        req.onsuccess = () => res();
                        req.onerror = () => res();
                    });
                } catch (_) {}
            })();
            return "WIPED";
        }
        return false;
    } finally {
        if (db) {
            try { db.close(); } catch (_) {}
        }
    }
};
Object.freeze(getStoredKey);

/**
 * 🔐 ARCHITETTURA BUNKER: Cifratura asincrona dei flussi di memoria.
 * Cifra un Blob tramite algoritmo simmetrico AES-GCM a 256 bit usando una chiave dedicata
 * opzionale (es. durante un ciclo di sync attivo) oppure la `encryptionKey` attiva in RAM,
 * ripulendo i buffer temporanei in RAM tramite `.fill(0)`.
 * @param {Blob} blob - Il file binario grezzo da sottoporre a cifratura.
 * @param {CryptoKey|null} [overrideKey=null] - Chiave AES-GCM opzionale dedicata al flusso corrente (es. sync attivo); se assente usa `encryptionKey`.
 * @returns {Promise<Blob>} Il pacchetto protetto unificato contenente [12B IV + Ciphertext].
 */
const encryptBlob = async (blob, overrideKey = null) => {
    // 🔑 Utilizza la chiave dedicata se fornita, altrimenti ripiega sulla chiave di sessione in RAM
    const activeKey = overrideKey || encryptionKey;
    if (!activeKey) {
        throw new Error("CRYPTO_KEY_UNAVAILABLE_IN_RAM");
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    let buffer = await blob.arrayBuffer();
    let ciphertext = null;
    let combined = null;
    try {
        ciphertext = await crypto.subtle.encrypt(
            { name: "AES-GCM", iv: iv },
            activeKey,
            buffer
        );
        // 🚨 ZERO-TRUST: Sovrascrittura immediata del plaintext in RAM per prevenire Memory Inspection di terze parti.
        new Uint8Array(buffer).fill(0);
        buffer = null;

        combined = new Uint8Array(iv.length + ciphertext.byteLength);
        combined.set(iv);
        combined.set(new Uint8Array(ciphertext), iv.length);

        const outBlob = new Blob([combined], { type: blob.type });
        return outBlob;
    } catch (err) {
        console.error("❌🛡️ SW: Errore durante la cifratura del file.");
        throw err;
    } finally {
        if (buffer instanceof ArrayBuffer) {
            try { new Uint8Array(buffer).fill(0); } catch (_) {}
            buffer = null;
        }
        if (ciphertext instanceof ArrayBuffer) {
            try { new Uint8Array(ciphertext).fill(0); } catch (_) {}
            ciphertext = null;
        }
        if (combined instanceof Uint8Array) {
            try { combined.fill(0); } catch (_) {}
            combined = null;
        }
    }
};
Object.freeze(encryptBlob);

/**
 * 🔓 DISPOSITIVO DECRITTAZIONE: Ripristino Flussi protetti estratti da Bunker.
 * Isola il vettore IV da 12 byte, decifra il payload e azzera immediatamente i buffer cifrati di transito.
 * @param {ArrayBuffer} buffer - Il blocco binario grezzo estratto dalla stiva cache.
 * @returns {Promise<ArrayBuffer>} Il buffer plaintext decifrato pronto per l'erogazione sterile al frontend.
 */
const decryptBuffer = async (buffer) => {
    if (!encryptionKey) {
        throw new Error("CRYPTO_KEY_UNAVAILABLE_IN_RAM");
    }
    let data = new Uint8Array(buffer);
    try {
        const iv = data.subarray(0, 12);
        const ciphertext = data.subarray(12);

        const decrypted = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: iv },
            encryptionKey,
            ciphertext
        );
		// 🚨 ZERO-TRUST: Distruzione perentoria del buffer cifrato originale dopo il completamento della decrittazione.
        data.fill(0);
        data = null;

        return decrypted;
    } catch (err) {
        console.error("❌🛡️ SW: Fallimento decrittazione.\nDati non integri o chiave errata.");
        if (data) data.fill(0);
        throw new Error("VAULT_LOCKED_DECRYPTION", { cause: err });
    }
};
Object.freeze(decryptBuffer);

/** v2.0
 * 🧬 INTEGRITÀ FORENSE & IMPRONTA USER-CACHE: Calcolo e Verifica Checksum.
 * Genera l'hash esadecimale di un Blob (compatibilità piena con chiamata classica a 1-2 argomenti)
 * oppure calcola/verifica un'impronta vincolata a contesto (path, MIME, timestamp/Last-Modified)
 * e al salt derivato dalla Master Key in RAM (`encryptionKey`) tramite cifratura deterministica
 * di una costante di dominio con IV fisso dedicato.
 * Garantisce la bonifica immediata dei buffer binari in RAM tramite `.fill(0)` e la protezione
 * anti-timing in caso di errore.
 * @param {Blob} blob - Flusso binario grezzo su cui calcolare o verificare l'impronta.
 * @param {string} [algo='SHA-256'] - Algoritmo di digest Web Crypto ('SHA-256' | 'SHA-384' | 'SHA-512').
 * @param {Object|null} [options=null] - Opzioni opzionali per modalità avanzata:
 *   - `mode`: `'digest'` (default) | `'sign'` | `'verify'`
 *   - `expectedHash`: stringa esadecimale attesa (obbligatoria quando `mode === 'verify'`)
 *   - `context`: `{ path?: string, type?: string, date?: string, lastMod?: string }`
 *   - `useVaultSalt`: boolean (default `true` quando presente `encryptionKey` in RAM)
 * @returns {Promise<string|boolean|null>} Hash hex, `true`/`false` in modalità `'verify'`, oppure `null` in caso di errore.
 */
const getHash = async (blob, algo = 'SHA-256', options = null) => {
    let buffer = null;
    let hashBuffer = null;
    let saltPlainBuf = null;
    let saltCipherBuf = null;

    const mode = options?.mode || 'digest';
    const context = options?.context || null;
    const expectedHash = typeof options?.expectedHash === 'string' ? options.expectedHash.toLowerCase() : '';
    const useVaultSalt = options?.useVaultSalt !== false;

    const wipeSensitiveBuffers = () => {
        if (buffer instanceof ArrayBuffer) {
            try { new Uint8Array(buffer).fill(0); } catch (_) {}
            buffer = null;
        }
        if (saltPlainBuf instanceof ArrayBuffer) {
            try { new Uint8Array(saltPlainBuf).fill(0); } catch (_) {}
            saltPlainBuf = null;
        }
        if (saltCipherBuf instanceof ArrayBuffer) {
            try { new Uint8Array(saltCipherBuf).fill(0); } catch (_) {}
            saltCipherBuf = null;
        }
    };

    try {
        if (!blob || !(blob instanceof Blob)) {
            return mode === 'verify' ? false : null;
        }

        // 🧱 FASE 1: Digest binario del payload grezzo con bonifica immediata del buffer
        buffer = await blob.arrayBuffer();
        hashBuffer = await crypto.subtle.digest(algo, buffer);
        try { new Uint8Array(buffer).fill(0); } catch (_) {}
        buffer = null;

        const payloadHex = Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
        hashBuffer = null;

        // ⚡ Modalità standard retrocompatibile (senza contesto né modalità firma/verifica)
        if (!context && mode === 'digest') {
            return payloadHex;
        }

        // 🔐 FASE 2: Derivazione opaca e deterministica del salt dalla Master Key in RAM (se sbloccata)
        /* ℹ️🛡️ NOTA AUDIT (CWE-329): L'IV statico è impiegato esclusivamente su input fisso costante
        - ('PANZER_USERCACHE_SALT_V1') per derivare un tag deterministico dalla CryptoKey non esportabile,
        - senza mai cifrare messaggi variabili e limitato agli asset pubblici in userCache ( con TTL a giorni 7d default ).
        */
        let vaultSaltHex = '';
        if (useVaultSalt && typeof encryptionKey !== 'undefined' && encryptionKey) {
            const domainTag = 'PANZER_USERCACHE_SALT_V1';
            const fixedIv = new Uint8Array([
                0x50, 0x41, 0x4E, 0x5A, 0x45, 0x52,
                0x55, 0x53, 0x52, 0x53, 0x4C, 0x54
            ]);
            saltPlainBuf = new TextEncoder().encode(domainTag).buffer;
            saltCipherBuf = await crypto.subtle.encrypt(
                { name: 'AES-GCM', iv: fixedIv },
                encryptionKey,
                saltPlainBuf
            );
            try { new Uint8Array(saltPlainBuf).fill(0); } catch (_) {}
            saltPlainBuf = null;

            vaultSaltHex = Array.from(new Uint8Array(saltCipherBuf))
                .map(b => b.toString(16).padStart(2, '0'))
                .join('');
            try { new Uint8Array(saltCipherBuf).fill(0); } catch (_) {}
            saltCipherBuf = null;
        }

        // 🧩 FASE 3: Composizione canonica vincolata a percorso, MIME, data/Last-Modified e salt di sessione
        const canonicalString = [
            payloadHex,
            context?.path || '',
            (context?.type || '').toLowerCase(),
            context?.date || '',
            context?.lastMod || '',
            vaultSaltHex
        ].join('|');

        const canonicalBytes = new TextEncoder().encode(canonicalString);
        const finalDigestBuf = await crypto.subtle.digest(algo, canonicalBytes);
        canonicalBytes.fill(0);

        const computedHex = Array.from(new Uint8Array(finalDigestBuf))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');

        // 🛡️ FASE 4: Verifica a tempo costante sui byte esadecimali se richiesto
        if (mode === 'verify') {
            if (!expectedHash || expectedHash.length !== computedHex.length) {
                return false;
            }
            let diff = 0;
            for (let i = 0; i < computedHex.length; i++) {
                diff |= computedHex.charCodeAt(i) ^ expectedHash.charCodeAt(i);
            }
            return diff === 0;
        }

        return computedHex;
    } catch (err) {
        // 🏴‍☠️ ANTI-PROFILING: Rumore temporale e errore asettico privo di stack trace
        if (typeof injectTimingNoise === 'function') await injectTimingNoise(performance.now(), 35);
        console.error('🧬❌ SW: Errore calcolo/verifica Hash:', createCleanError('HashCalculationError', 'Impossibile processare o verificare impronta digitale'));
        return mode === 'verify' ? false : null;
    } finally {
        wipeSensitiveBuffers();
    }
};
Object.freeze(getHash);

/**
 * 🧹 MANUTENZIONE ORDINARIA: Purga selettiva e monitoraggio dello spazio di archiviazione (TTL).
 * Analizza le intestazioni di tracciabilità 'X-PWA-Date' per eliminare dal Magazzino i file che hanno superato il Time-To-Live massimo di X giorni.
 * In caso di saturazione dello storage (QuotaExceededError) o comando di sicurezza, esegue d'ufficio la tabula rasa radicale dell'intera userCache.
 * @param {boolean} [forceAll=false] - Se impostato su true, forza l'azzeramento perentorio e immediato di tutto il Magazzino senza controlli temporali.
 * @returns {Promise<void>}
 */
const cleanUserCache = async (forceAll = false) => {
    try {
        const cacheName = CONFIG.userCacheName || CONFIG.CACHE_NAME;
        const ttlDays = CONFIG.userCacheTTL || 7;
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        const now = Date.now();
        const maxAge = (ttlDays * 24 * 60 * 60 * 1000);

        for (const request of requests) {
            if (forceAll) {
                await cache.delete(request);
                continue;
            }

            const response = await cache.match(request);
            const date = response?.headers.get('X-PWA-Date');
            if (date && (now - parseInt(date, 10)) > maxAge) {
                console.info(`📜📦 SW: TTL Scaduto, Del: ${request.url}`);
                await cache.delete(request);
            }
        }
        if (forceAll) {
            console.info("🧹 SW: UserCache svuotata, recupera spazio critico.");
        }
    } catch (e) {
        // ⚠️🏴‍☠️ LOG ANTI-PROFILING: Segnalazione protetta di errore durante la manutenzione della cache
        console.warn("⚠️ SW: Errore durante la pulizia cache utente", createCleanError("CacheWipeError", "Fallimento nell'esecuzione di cleanUserCache"));
    }
};
Object.freeze(cleanUserCache);

/** v2.0
 * 🖥️🚨 INTERFACCIA DI CORTESIA: Generatore Statico Fallback Digitale (503).
 * Rilascia al frontend un documento HTML sterile d'emergenza in modalità provvisoria Della Risorsa Non Trovata.
 * @param {Blob|string|null} logoBlob - Blob di byte del logo dell Ente, se null inserisce una generica icona (!) rossa.
 * @param {string} failedPath - URI telematico della risorsa che ha generato il blocco.
 * @returns {Promise<Response>} Flusso HTML di cortesia iniettato con header di sicurezza.
 */
const generateErrorPage = async (logoBlob, failedPath) => {
    const svgNewLogo = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmY0NDQ0IiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIxMiIgY3k9IjEyIiByPSIxMCIvPjxsaW5lIHgxPSIxMiIgeTE9IjgiIHgyPSIxMiIgeTI9IjEyIi8+PGxpbmUgeDE9IjEyIiB5MT0iMTYiIHgyPSIxMi4wMSIgeTI9IjE2Ii8+PC9zdmc+";
    let imgContent = svgNewLogo;

    if (typeof Blob !== 'undefined' && logoBlob instanceof Blob) {
        try {
            imgContent = await new Promise((res, rej) => {
                const r = new FileReader();
                r.onloadend = () => (typeof r.result === 'string' && r.result ? res(r.result) : rej(new Error("EmptyDataUrl")));
                r.onerror = () => rej(new Error("ReadFailed"));
                r.readAsDataURL(logoBlob);
            });
        } catch (e) {
            if (typeof createCleanError === 'function') {
                // ⚠️🏴‍☠️ LOG ANTI-PROFILING:
                console.warn("⚠️ SW: ErrorPage B64 Not Blob...", createCleanError("AssetLoadingError", "Fallimento decodifica risorsa grafica di fallback"));
            } else {
                console.warn("⚠️ SW: ErrorPage B64 Not Blob...");
            }
            imgContent = svgNewLogo;
        }
    }

    // 🔒 PARSING & SANITIZZAZIONE URI: Protezione da sequenze malformate e troncatura preventiva
    const maxPathLen = (typeof CONFIG !== 'undefined' && Number.isFinite(Number(CONFIG.MAX_PATH_LENGTH)))
        ? Number(CONFIG.MAX_PATH_LENGTH)
        : 200;

    let decodedPath = '???';
    try {
        decodedPath = decodeURIComponent(failedPath || '???').slice(0, maxPathLen);
    } catch (e) {
        decodedPath = 'URI non valido';
    }

    // 🛡️ ENTITY ENCODING: Neutralizzazione sicura anche senza helper esterno
    const fallbackEscapeHtml = (str) => String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const safePath = typeof escapeHtml === 'function'
        ? escapeHtml(decodedPath)
        : fallbackEscapeHtml(decodedPath);

    const html = `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Risorsa non disponibile (503)</title><style>*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0;width:100%;min-height:100vh;min-height:100dvh;background:#000;color:#fff;font-family:system-ui,-apple-system,sans-serif}body{display:flex;justify-content:center;align-items:center;padding:12px;overflow-x:hidden;overflow-y:auto}.box{width:100%;max-width:960px;min-height:calc(100vh - 24px);min-height:calc(100dvh - 24px);border:2px solid #ff4444;border-radius:10px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px 16px;gap:8px}h2{color:#ff4444;margin:4px 0;font-size:clamp(1.05rem,2.5vw,1.45rem);line-height:1.3}small{color:#aaa;margin-top:18px;font-size:clamp(0.65rem,1.8vw,0.8rem);line-height:1.4;word-break:break-word;overflow-wrap:anywhere;max-width:100%;border-top:1px solid #222;padding-top:12px}img{max-width:140px;width:auto;height:auto;max-height:26dvh;margin-bottom:14px;object-fit:contain}</style></head><body><div class="box"><img src="${imgContent}" alt="Icona avviso"><h2>Risorsa non disponibile &#x1F4E1;&#x274C;</h2><h2>Resource not available &#x1F4E1;&#x274C;</h2><small>&#x1F4C4;&#x274C; ${safePath}</small></div></body></html>`;

    return new Response(html, {
        status: 503,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'no-store, private'
        }
    });
};
Object.freeze(generateErrorPage);

/** v2.3
 * 🔐🪖 INTERFACCIA DI SBLOCCO: Generatore Pagina Caveau Bloccato (PIN + Passkey).
 * Rilascia al frontend una pagina HTML autonoma, generata dal Service Worker, quando una risorsa
 * HTML cifrata nel Bunker non può essere decifrata perché la Master Key non è in RAM.
 * Replica l'aspetto del modale PIN dell'SDK e dialoga col SW via IPC
 * ('SUBMIT_PIN', 'GET_PRF_CONFIG', 'UNLOCK_PRF'): a sblocco avvenuto ricarica la pagina,
 * il SW decifra il vero documento e l'applicazione riparte normalmente.
 * Lo script inline è autorizzato da un nonce crittografico casuale per ogni risposta (CSP strict).
 * @returns {Response} Flusso HTML di sblocco iniettato con header di sicurezza.
 */
const generateUnlockPage = () => {
    const nonceBytes = crypto.getRandomValues(new Uint8Array(16));
    const nonce = btoa(String.fromCharCode(...nonceBytes));
    nonceBytes.fill(0);

    const UI_STRINGS = Object.freeze({
        pageTitle: 'Sblocco Caveau',
        heroEmoji: '🔐🪖',
        heading: 'SICUREZZA BUNKER PA',
        promptUnlock: '🔒🔑 Inserisci il PIN per sbloccare il caveau:',
        pinPlaceholder: 'Inserisci PIN (16-32 caratteri)',
        clearTitle: 'Svuota campo',
        clearLabel: '❌',
        prfButton: '🔐🧬 Entra con Passkey / Biometria',
        unlockButton: 'Sblocca Caveau',
        wipedError: '🚨💣 3 tentativi falliti! La stiva è stata distrutta per sicurezza.',
        wrongPinError: '❌🔒 PIN errato. Riprova.',
        prfFallbackError: '🔐 Passkey non disponibile o annullata: inserisci il PIN.',
        pinLengthWarning: '⚠️🔢 Inserisci un PIN valido (da 16 a 32 caratteri).',
        noControllerWarning: '⚠️ Controller non attivo. Ricarica la pagina.',
        checkingPin: '⏳ Verifica PIN...',
        sendPinError: '⚠️ Errore invio PIN al Service Worker.',
        checkingPrf: '⏳ Verifica Passkey / Biometria...',
        prfUnavailableWarning: '🔐 Passkey non disponibile: inserisci il PIN.',
        prfCancelledWarning: '⚠️ Passkey annullata: inserisci il PIN.'
    });

    const escapeHtml = (str) => String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const stringsJson = JSON.stringify(UI_STRINGS).replace(/</g, '\\u003c');

    const script = `
(function(){
  var T=${stringsJson};
  var m=document.getElementById('m'),p=document.getElementById('p'),
      clr=document.getElementById('clr'),b=document.getElementById('b'),k=document.getElementById('k');
  var prfCfg=null;
  var getSW=function(){return navigator.serviceWorker&&navigator.serviceWorker.controller;};
  var zeroBuf=function(ab){try{if(ab instanceof ArrayBuffer&&!ab.detached&&ab.byteLength>0){new Uint8Array(ab).fill(0);}}catch(_){}};
  var wipeClipboard=function(){
    try{
      if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
        navigator.clipboard.writeText('').catch(function(){});
      }
    }catch(_){}
  };
  var done=function(){
    wipeClipboard();
    try{
      sessionStorage.setItem('panzer_tab_active','true');
      sessionStorage.removeItem('panzer_vault_locked_v1');
      sessionStorage.removeItem('panzer_hidden_at_v1');
    }catch(_){}
    location.reload();
  };
  var fail=function(t,c){m.textContent=t;m.style.color=c||'#f87171';b.disabled=false;k.disabled=false;};

  if(navigator.serviceWorker){
    navigator.serviceWorker.addEventListener('message',function(e){
      if(e.origin&&e.origin!==location.origin)return;
      var d=e.data||{};
      if(d.type==='PIN_RESULT'){
        if(d.success){done();}
        else if(d.wiped){
          try{localStorage.removeItem('panzer_has_ever_synced');localStorage.removeItem('panzer_vault_synced');sessionStorage.removeItem('panzer_active_session');}catch(_){}
          m.textContent=T.wipedError;
          m.style.color='#f87171';
          setTimeout(function(){location.reload();},1500);
        } else { fail(d.error?('❌🔒 '+d.error):T.wrongPinError); p.focus(); }
      } else if(d.type==='PRF_CONFIG_RESULT'){
        if(d.enabled&&d.credentialId&&d.salt&&window.PublicKeyCredential&&(location.protocol==='https:'||location.hostname==='localhost')){
          prfCfg=d;k.style.display='block';
        }
      } else if(d.type==='PRF_UNLOCK_RESULT'){
        if(d.success){done();}
        else{fail(T.prfFallbackError,'#fbbf24');}
      }
    });
  }

  var go=function(){
    var v=p.value;
    if(v.length<16||v.length>32){fail(T.pinLengthWarning,'#fbbf24');return;}
    var sw=getSW();
    if(!sw){fail(T.noControllerWarning,'#fbbf24');return;}
    p.value='';b.disabled=true;m.style.color='#cbd5e1';m.textContent=T.checkingPin;
    var buf=new TextEncoder().encode(v).buffer;
    v='';
    try{
      sw.postMessage({type:'SUBMIT_PIN',pinBuffer:buf,mode:'unlock'},[buf]);
    }catch(_){
      zeroBuf(buf);
      fail(T.sendPinError,'#fbbf24');
    }
  };

  var goPrf=async function(){
    var sw=getSW(); if(!sw||!prfCfg)return;
    k.disabled=true;m.style.color='#cbd5e1';m.textContent=T.checkingPrf;
    var ch=crypto.getRandomValues(new Uint8Array(32));
    var copy=null;
    try{
      var a=await navigator.credentials.get({publicKey:{
        challenge:ch,rpId:location.hostname,userVerification:'required',
        allowCredentials:[{type:'public-key',id:new Uint8Array(prfCfg.credentialId)}],
        extensions:{prf:{eval:{first:new Uint8Array(prfCfg.salt)}}}}});
      var ext=a&&typeof a.getClientExtensionResults==='function'?a.getClientExtensionResults():null;
      var first=ext&&ext.prf&&ext.prf.results&&ext.prf.results.first;
      if(first instanceof ArrayBuffer&&first.byteLength>0){
        copy=first.slice(0);
        sw.postMessage({type:'UNLOCK_PRF',prfBuffer:copy},[copy]);
        copy=null;
      } else {fail(T.prfUnavailableWarning,'#fbbf24');}
    }catch(_){fail(T.prfCancelledWarning,'#fbbf24');}
    finally{
      try{ch.fill(0);}catch(_){}
      if(copy){zeroBuf(copy);}
    }
  };

  if(clr){clr.addEventListener('click',function(){p.value='';m.textContent=T.promptUnlock;m.style.color='#cbd5e1';p.focus();});}
  b.addEventListener('click',go);
  k.addEventListener('click',goPrf);
  p.addEventListener('keydown',function(e){if(e.key==='Enter')go();});
  p.focus();
  var ask=function(){var sw=getSW();if(sw)sw.postMessage({type:'GET_PRF_CONFIG'});};
  ask();
  if(navigator.serviceWorker){
    navigator.serviceWorker.addEventListener('controllerchange',ask);
  }
})();`;

    const html = `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(UI_STRINGS.pageTitle)}</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;justify-content:center;align-items:center;background:#0f172a;font-family:system-ui,sans-serif;color:#f8fafc;padding:20px}.c{background:#1e293b;border:1px solid #475569;padding:30px;border-radius:12px;max-width:380px;width:100%;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,.5)}.i{font-size:36px;margin-bottom:12px}h3{margin:0 0 12px;color:#38bdf8;font-size:1.2rem}p{font-size:.9rem;color:#cbd5e1;margin:0 0 20px}.rw{display:flex;gap:8px;align-items:center;margin-bottom:12px}.rw input{flex:1;width:auto;margin-bottom:0}#clr{width:auto;padding:12px 14px;background:#334155;color:#f8fafc;border:1px solid #64748b;font-weight:600}input{width:100%;padding:12px;background:#0f172a;border:1px solid #64748b;color:#fff;font-size:1.1rem;border-radius:6px;text-align:center;letter-spacing:4px;margin-bottom:12px}button{width:100%;padding:12px;border-radius:6px;font-size:1rem;cursor:pointer}#b{background:#2563eb;color:#fff;border:none;font-weight:bold}#k{display:none;margin-bottom:14px;padding:10px;background:#0f172a;color:#38bdf8;border:1px solid #38bdf8;font-weight:600;font-size:.95rem}button:disabled{opacity:.6;cursor:not-allowed}</style></head><body><div class="c"><div class="i">${escapeHtml(UI_STRINGS.heroEmoji)}</div><h3>${escapeHtml(UI_STRINGS.heading)}</h3><p id="m">${escapeHtml(UI_STRINGS.promptUnlock)}</p><div class="rw"><input id="p" name="panzer-vault-unlock-pin" type="password" minlength="16" maxlength="32" placeholder="${escapeHtml(UI_STRINGS.pinPlaceholder)}" autocomplete="current-password" spellcheck="false" autocapitalize="off" autocorrect="off"><button id="clr" type="button" title="${escapeHtml(UI_STRINGS.clearTitle)}">${escapeHtml(UI_STRINGS.clearLabel)}</button></div><button id="k" type="button">${escapeHtml(UI_STRINGS.prfButton)}</button><button id="b" type="button">${escapeHtml(UI_STRINGS.unlockButton)}</button></div><script nonce="${nonce}">${script}</script></body></html>`;

    return new Response(html, {
        status: 200,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`,
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'no-store, private'
        }
    });
};
Object.freeze(generateUnlockPage);