/*
 * 📄 [ DISCIPLINARE TECNICO DI CONFORMITÀ ]
 *
 * ⚙️ CORE: 🪖 PANZER v8.1.1 ( v2.x SDK ⛓️ )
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
 *       - FASE 3 ( CORPO 🪵🧬 ): Analisi strutturale PDF e ispezione stream compressi (keyword stream case-sensitive; guard /Type /Stream).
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
 *     gestione sessione a tempo ('sessionKeyStore') e attese crescenti e azzeramento al 6° tentativo errato.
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
 let activeSyncId = 0; // 🔄🆔 Epoca atomica del ciclo di sync attivo (previene race condition tra sync abortiti e nuovi)
 let globalPlaceholderPromise = null; // 🖼️🔒 Promessa condivisa in volo per evitare decrittazioni parallele duplicate del placeholder
const BASE_PATH = self.location.pathname.replace(/[^\/]+$/, "").replace(/\/+/g, '/');

/**
 * 📊 CONFIGURAZIONE GLOBALE ( Dizionario dei Vincoli Operativi )
 * Definisce i parametri strutturali per la resilienza di rete, crittografia e tolleranza ai guasti.
 */

let globalAbortController = new AbortController();
const CONFIG = {
    // 🏠 Percorso radice (scope base) della PWA calcolato dinamicamente dalla posizione del Service Worker
    ROOT: BASE_PATH,
    // 🛡️ Nome della cache principale cifrata (Bunker) per asset core e documenti protetti
    cacheName:      'PA_PANZER_ENGINE_v8.1.1',
    // 📦 Nome della cache secondaria in chiaro (Magazzino) per asset statici pubblici ammessi
    userCacheName: 'user_PA_PANZER_ENGINE_v8.1.1',
    // ♻️ Nomi precedenti: i file vengono spostati nelle cache nuove, poi le vecchie si eliminano
    legacyCacheNames: ['PA_PANZER_ENGINE_v8.1.0', 'PA_PANZER_ENGINE_v8.0.3'],
    legacyUserCacheNames: ['user_PA_PANZER_ENGINE_v8.1.0', 'user_PA_PANZER_ENGINE_v8.0.3'],
    // 🐺 Stringa canarino interna usata per verificare che la Master Key in RAM decifri correttamente
	vaultCanaryText: 'KANARY_OK_PANZER_KEY',
	// 🐞🔇 INTERRUTTORE LOG: true = log attivi (default) | false = console azzerata, sovrascritta e CONGELATA (vedi blocco sotto deepFreeze)
	DEBUG_LOG: true,
	// 🔐⏳ Numero di iterazioni PBKDF2-SHA256 per derivare la chiave dal PIN utente (più alto = più resistente al brute-force)
	PBKDF2_PIN_Interations: 900000,
	// 🧬🔢 Tentativi Passkey/Biometria consentiti prima di richiedere SOLO il PIN. Mai distruttivi (il sensore potrebbe essere rotto!).
	MAX_PRF_ATTEMPTS: 9,
	// ⏱️🧬 Intervallo minimo (ms) tra un tentativo PRF e il successivo (anti-hammering / anti-spray). Non distruttivo.
	PRF_MIN_INTERVAL_MS: 500,
	// 📏 Lunghezza massima consentita (in caratteri) per i percorsi URL normalizzati (difesa Anti-DoS)
	MAX_PATH_LENGTH: 400,
	// 🛑 Tetto massimo Anti-DoS di risorse/asset elaborabili durante la scansione e il sync
	MAX_ALLOWED_ASSETS: 500,
    // 🌐 Schemi URL autorizzati nello scope del Service Worker (blocca javascript:, data:, file:, ecc.)
    ALLOWED_SCHEMES: [
        'http:',
        'https:'
    ],
    // 🚦 Metodi HTTP ammessi dal router del Service Worker
    ALLOWED_METHODS: [
        'GET',
        'HEAD',
        'POST'
    ],
    // 📨 Whitelist rigorosa dei comandi IPC accettati via postMessage dal frontend same-origin
    ALLOWED_IPC_TYPES: [
        'INIT_DB',
        'LOCK_VAULT',
        'SUBMIT_PIN',
        'CHANGE_PIN',
        'CHECK_VAULT_STATUS',
        'GET_PRF_CONFIG',
        'UNLOCK_PRF',
        'REGISTER_PRF',
        'REPORT_PRF_FAILURE',
        'SET_UI_THEME',
        'SEAL_RECORD',
        'OPEN_RECORD',
        'OUTBOX_ENQUEUE',
        'OUTBOX_FLUSH',
        'OUTBOX_LIST'
    ],
    // 📤 Smart Upload (Capitolo 7): coda cifrata dei verbali in uscita
    outbox: {
        // false = il server riceve lo stesso formato di oggi su api/index.php
        // true  = handshake + ricifratura del Capitolo 7 (richiede il gateway PHP)
        handshake: true,
        endpoint: 'api/index.php',
        handshakeUrl: 'api/crypto-handshake',
        secureUrl: 'api/secure-upload',
        maxBytes: 1024 * 1024 * 1024,     // tetto per singolo file (1 GB)
        singleBytes: 50 * 1024 * 1024,    // fino a qui invio in un blocco (formato invariato)
        chunkBytes: 8 * 1024 * 1024,      // oltre: invio a blocchi, con ripresa
        retryMs: 10 * 60 * 1000,          // ritento finché la coda non è vuota
        syncTag: 'RET_DB_UPLOAD'
    },
    // 📦🔓 Magazzino (user cache) abilitato. false = solo Bunker cifrato: nessuna lettura/scrittura/match su userCache
    // (le entry eventualmente già presenti vengono purgate al prossimo activate / check TTL).
    userCacheEnabled: true,
    // 🗓️ Durata massima (in giorni) di permanenza dei file nel Magazzino in chiaro (userCache) prima della purga automatica
    // Modificabile prima del deepFreeze (o rebuild): default 7 giorni.
    userCacheTTL: 7,
    // ⏱️ Intervallo minimo tra due passate TTL automatiche sul Magazzino (ms). Default 1 ora.
    // La purga non dipende più solo da activate: parte anche su fetch (throttled) e dopo sblocco vault.
    userCacheTTLCheckIntervalMs: 60 * 60 * 1000,
    // 🖼️📦 Estensioni media/documenti base ammesse nel Magazzino (in chiaro).
    // L'elenco completo è il getter `userCacheAllowedExt` (= media + codice a caveau chiuso).
    userCacheMediaExt: [
        'jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg', 'ico',
        'pdf', 'woff', 'woff2', 'ttf', 'otf', 'mp3', 'mp4', 'webm'
    ],
    // 📡🛡️ Parametri di resilienza di rete: tentativi, attesa base e profili adattivi (concorrenza + timeout) in base a RTT/banda
    networkResilient: {
        maxRetries: 5,   // 🔁 Numero massimo di retry per singolo asset prima del fallback
        timeWaitSec: 3,  // ⏱️ Attesa base (in secondi) tra un tentativo e il successivo
        profiles: {
            'Ultrafast': {
                limit: 12, timeout: 15   // 🚀 Fibra / 5G veloce: fino a 12 download paralleli, timeout 15s
            },
            'Fast':      {
                limit: 8, timeout: 20    // ⚡ 4G / Wi-Fi stabile: 8 download paralleli, timeout 20s
            },
            'Medium':    {
                limit: 4,  timeout: 45   // 📶 Connessione media: 4 download paralleli, timeout 45s
            },
            'Low':       {
                limit: 2,  timeout: 90   // 🐢 Rete lenta / instabile: 2 download paralleli, timeout 90s
            },
            'Verylow':   {
                limit: 1,  timeout: 120  // 🪫 Connessione critica: 1 download sequenziale, timeout 120s
            }
        }
    },
    /**
     * 🔬🧬 MAPPA FORENSE (DNA CHECK): Soglie dimensionali, Magic Numbers e firme ostili per categoria MIME
     */
    minSizeMap: {
        // 🖼️ SEZIONE IMAGE: Soglie e controlli per formati grafici Raster & vettoriali SVG
        'image': {
            // 📐 Dimensione minima accettabile (byte) per estensione per prevenire asset vuoti o troncati
            'webp': 500,
            'jpeg': 5000,
            'jpg': 5000,
            'png': 500,
            'avif': 500,
            'svg': 100,
            // 📏 Limiti dimensionali dei buffer di analisi in RAM
            'maxHeaderBytes': 4096,   // 🤯 Byte massimi di testa da ispezionare per Magic Numbers
            'maxFooterBytes': 4096,   // 🚓 Byte massimi di coda per verificare i marcatori di chiusura
            'maxSvgBytes': 2097152,   // 📐 Tetto massimo di lettura per la scansione dei tag SVG (2 MB)
            'maxRasterBytes': 65536,  // 🖼️ Tetto massimo di testa e di coda per la scansione anti-poliglotta nei raster (64 KB)
            'magicNumbers': {
                // 🔏 Firme esadecimali ufficiali per la verifica d'integrità di testa e coda
                'header': [
                    '52494646', // WEBP / RIFF
                    'FFD8FF',   // JPEG
                    '89504E47', // PNG
                    '3C737667'  // SVG (<svg)
                ],
                'footer': [
                    '57454250',         // WEBP
                    '49454E44AE426082', // PNG (IEND)
                    'FFD9',             // JPEG
                    '3B',               // SVG / chiusura testuale
                    '3C2F7376673E'      // SVG (</svg>)
                ]
            },
            'svgPatterns': {
                // 🖼️🛡️ Tag SVG pericolosi o vettori di esecuzione/reindirizzamento
                'forbiddenTags': /<\s*(script|foreignobject|embed|object|iframe|link|meta|base|handler|listener)[\s>\/]/i,
                // 🎞️ Animazioni SMIL che tentano di riscrivere dinamicamente attributi href/xlink:href
                'forbiddenAnimHref': /<\s*(set|animate)[^>]*attributename\s*=\s*["'`]?\s*(xlink:)?href/i,
                // ⚡ Handler di eventi inline (es. onload=, onclick=, onerror=)
                'forbiddenEvents': /[\s\/"'`]on[a-z0-9_-]+\s*=/i,
                // 🔗 URI eseguibili o pericolosi (javascript:, vbscript:, data:text/html, data:image/svg, ecc.)
                'forbiddenUri': /(href|xlink:href|src|action|formaction|values|to|from)\s*=\s*["'`]?[\s\u0000-\u001f]*(j[\s\u0000-\u001f]*a[\s\u0000-\u001f]*v[\s\u0000-\u001f]*a[\s\u0000-\u001f]*s[\s\u0000-\u001f]*c[\s\u0000-\u001f]*r[\s\u0000-\u001f]*i[\s\u0000-\u001f]*p[\s\u0000-\u001f]*t|data:\s*(text\/html|image\/svg|application\/xhtml)|vbscript:)/i,
                // 🧬 Entità HTML usate per mascherare caratteri di controllo o "javascript:" negli attributi
                'forbiddenEntities': /&(colon|tab|newline);|&#x?0*(58|9|10|13|3a|a|d);?/i
            },
            'rasterPatterns': {
                // 🎭 Firme di codice eseguibile nascoste in file immagine poliglotti (testa o coda)
                'executableSignatures': /<script|javascript:|data:\s*text\/html|eval\(|function\s*\(/i
            },
            'useHeadProbe': true,   // 📡 Consente sonda HTTP HEAD preventiva prima del download completo
            'tolerance': 0.30,      // ⚖️ Tolleranza percentuale (30%) rispetto a Content-Length dichiarato
            'defaultMin': 500,      // 📉 Soglia minima generica (byte) per sottotipi immagine non elencati
            'timingNoiseMs': 50     // ⏱️ Rumore temporale anti-profiling (ms) su scarto forense
        },
        // 📄 SEZIONE PDF: Ispezione strutturale, firme digitali (PAdES/CAdES/P7M) e decompressione stream
        'pdf': {
            'firmato': 5000,         // ✍️ Soglia minima (byte) per documenti firmati digitalmente
            'default': 10000,        // 📑 Soglia minima (byte) per PDF standard non firmati
            'maxHeaderBytes': 4096,  // 🤯 Finestra di testa per header %PDF- o busta ASN.1 PKCS#7
            'maxFooterBytes': 16384, // 🚓 Finestra di coda (16 KB) per marcatore %%EOF o chiusura firma
            'magicNumbers': {
                'header': [
                    '25504446', // %PDF
                    '5044462D', // PDF-
                    '3082',     // Busta ASN.1 DER (P7M / PKCS#7)
                    '3081'      // Busta ASN.1 DER (lunghezza breve)
                ],
                'footer': [
                    '2525454F46', // %%EOF
                    '3082',       // Chiusura ASN.1 PKCS#7
                    '3081'        // Chiusura ASN.1 PKCS#7
                ]
            },
            // 🚨 Keyword PDF attive/ostili bloccate sia nel corpo in chiaro sia negli stream decompressi
            'pdfMaliciousPatterns': [
                '/javascript',
                '/js',           // ⚠️ matchato solo come token PDF (vedi isPdfNameToken) — evita FP su binari
                '/launch',
                '/submitform',
                '/importdata',
                '/uricall',
                '/encrypt',      // 🔒 PDF cifrato: stream non ispezionabili → rifiutato
                '/richmedia',    // 🎞️ Contenuti attivi embedded
                '/embeddedfile'  // 📎 Allegati nascosti
            ],
            // Pattern corti (/js) che in binari casuali generano falsi positivi se cercati con includes()
            'pdfShortPatterns': ['/js'],
            // 🗜️ Filtri di codifica/compressione PDF riconosciuti dalla pipeline di ispezione
            'compressedStreamPatterns': [
                '/flatedecode',
                '/lzwdecode',
                '/objstm',
                '/crypt',
                '/asciihexdecode',
                '/ascii85decode',
                '/runlengthdecode'
            ],
            // 🔏 SubFilter e MIME riconosciuti per documenti con firma digitale (PAdES / CAdES / P7M)
            'supportedSignatures': [
                'adbe.pkcs7.detached',
                'adbe.pkcs7.sha1',
                'etsi.cades.detached',
                'application/pkcs7-mime',
                'smime.p7m'
            ],
            'chunkSize': 1048576,          // 🧩 Dimensione singolo blocco di lettura streaming (1 MB)
            'overlapSize': 4096,           // 🔗 Sovrapposizione tra chunk (4 KB) per evitare split di pattern a cavallo
            'streamContextWindow': 300,    // 🪟 Finestra dizionario oggetto prima di `stream` (300 byte) per leggere /Filter
            // 💣 true = uno stream che supera i limiti di ispezione (50 MB in input / 200 MB decodificati) fa scartare il PDF (anti zip-bomb)
            'rejectOnInspectionLimit': true,
            /**
             * 🛡️📄 POLITICA DNA PDF (unknown ≠ safe)
             * true  = fail-closed → REJECT | false = fail-open → ALLOW (magic testa/coda + raw scan)
             * ⚠️ Magic Number (%PDF- / %%EOF) provano il contenitore, NON l'assenza di payload ostile.
             */
            // 🔒 Filtri non ispezionabili: /Crypt, /Filter indiretto, predictor ObjStm, codec sconosciuto
            'rejectUndecodableFilters': true,
            // 🧩 Decompressione fallita su filtro noto (Flate/LZW/...): false evita FP su mobile/Chromium
            'rejectOnDecompressFailure': false,
            // ✍️ PAdES/CAdES/P7M: stream o busta non leggibili → false = non bloccare solo perché opachi
            'rejectSignedIfUndecodable': false,
            'idleMinMs': 200,              // ⏳ Intervallo minimo prima di cedere turno all'Event Loop
            'idleTimeoutMs': 8000,         // ⏰ Timeout massimo attesa idle durante scansioni pesanti
            'useHeadProbe': false,         // 🚫 Evita HEAD su PDF dinamici (alcuni server non espongono Content-Length affidabile)
            'tolerance': 0.30,             // ⚖️ Tolleranza dimensionale (30%) rispetto a Content-Length
            'defaultMin': 2048,            // 📉 Soglia minima assoluta di fallback (2 KB)
            'timingNoiseMs': 50            // ⏱️ Rumore temporale anti-profiling (ms)
        },
        // 💻 SEZIONE CODE: Soglie per file sorgente web (HTML, CSS, JS, JSON)
		'code': {
            'html': 100,   // 🌐 Dimensione minima documento HTML (byte)
            'css': 100,    // 🎨 Dimensione minima foglio di stile CSS (byte)
            'js': 100,     // ⚙️ Dimensione minima modulo JavaScript (byte)
            'json': 10,    // 📋 Dimensione minima payload JSON (byte)
            'magicNumbers': {
                'header': [],
                'footer': []
            },
            'useHeadProbe': true,
            'tolerance': 0.90,
            'defaultMin': 10,
            'timingNoiseMs': 50
        },
        // 🌍 SEZIONE UNIVERSAL: Fallback generico per tipi MIME non categorizzati
        'universal': {
            'tolerance': 0.5,
            'minAbsoluteByte': 64,   // 🧱 Soglia minima assoluta (64 byte) per qualsiasi risorsa non vuota
            'fallbackToGet': true,   // 🔄 Ripiega su GET se la sonda HEAD non è supportata dal server
            'maxHeaderBytes': 4096,
            'maxFooterBytes': 8192,
            'timingNoiseMs': 50
        }
    },
    // 🏛️ Elenco file critici dell'applicazione (App Shell) da pre-caricare e proteggere nel Bunker
    coreAssets: [ BASE_PATH ],
    // 🗺️ Percorso opzionale del manifest/mappa risorse per la scansione ricorsiva automatica
    manifestPath: ``,
    // 🧩 Regole opzionali di mappatura dinamica (chiavi ID, contesti e percorsi speciali)
    mappingLogic: {
		idKeys: [],
        contexts: {},
        parentSpecials: {}
    },
    // 🖼️ Percorso opzionale del logo/immagine segnaposto di emergenza per fallback offline
	defPlaceHolderLogo: `./icon.png`,
    // 🏷️ Estensione predefinita usata nella risoluzione automatica delle varianti immagine
    defaultExt: '.webp',
    // 📂 Estensioni scansionate automaticamente dal crawler ricorsivo e dal recovery varianti
    extensions: [
    // immagini
    'jpg', 'jpeg', 'png', 'webp', 'svg', 'ico', 'avif', 'gif',
    // documenti
    'pdf', 'p7m',
    // font
    'woff2', 'woff',
    // eventuale
    // 'json', 'webmanifest'
],
    // 📎 Estensioni documentali escluse dal placeholder immagine e servite con Content-Disposition inline
	extExlPHr: [
		'pdf', 'zip', 'doc', 'docx'
	],
    // 🌐📄 Estensioni essenziali di codice/struttura pagina da servire via rete quando il caveau è chiuso (usa il controllo online di NetworkFirst)
    VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY: [
        'html', 'htm', 'js', 'mjs', 'css', 'json', 'webmanifest'
    ],

    // 🚪🔓 Whitelist Magazzino: media/documenti + stesso set codice usato a caveau chiuso (una sola fonte).
    // Getter → niente duplicazione; se aggiungi un'estensione a VAULT_CLOSED_CODE_… entra anche in Magazzino.
    get userCacheAllowedExt() {
        const media = Array.isArray(this.userCacheMediaExt) ? this.userCacheMediaExt : [];
        const code = Array.isArray(this.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY)
            ? this.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY
            : [];
        return [...new Set([...media, ...code])];
    },

    // 🔎 Espressione regolare dinamica generata dalle estensioni configurate in `CONFIG.extensions`
    get syncRegex() {
        return new RegExp(`\\.(${this.extensions.join('|')})$`, 'i');
    },
    // 🔄 Elenco deduplicato delle varianti di estensione (minuscole e maiuscole) per il recovery asset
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

/**
 * 🎨🔒 UI Theme runtime (personalizzabile da app → SDK → SW via SET_UI_THEME / INIT_DB).
 * @version 1.1.0
 */
let UI_THEME = Object.freeze({
    unlock: Object.freeze({
        pageTitle: 'Sblocco Caveau', heroEmoji: '🔐🪖', heading: 'SICUREZZA BUNKER PA',
        entityName: 'Comune Generico',
        promptUnlock: '🔒🔑 Inserisci il PIN per sbloccare il caveau:',
        pinPlaceholder: 'Inserisci PIN (16-32 caratteri)', clearTitle: 'Svuota campo', clearLabel: '✕',
        prfButton: '🔐🧬 Entra con Passkey / Biometria', unlockButton: 'Sblocca Caveau',
        checkingSession: '⏳🔐 Verifica sessione in corso...', sessionRestored: '✅ Sessione già attiva. Ricarico...',
        wipedError: '🚨💣 6 tentativi falliti! La stiva è stata distrutta per sicurezza.',
        wrongPinError: '❌🔒 PIN errato. Riprova.',
        prfFallbackError: '🔐 Passkey non disponibile o annullata: inserisci il PIN.',
        pinLengthWarning: '⚠️🔢 Inserisci un PIN valido (da 16 a 32 caratteri).',
        noControllerWarning: '⚠️ Controller non attivo. Ricarica la pagina.',
        checkingPin: '⏳ Verifica PIN...', sendPinError: '⚠️ Errore invio PIN al Service Worker.',
        checkingPrf: '⏳ Verifica Passkey / Biometria...',
        prfUnavailableWarning: '🔐 Passkey non disponibile: inserisci il PIN.',
        prfCancelledWarning: '⚠️ Passkey annullata: inserisci il PIN.',
        prfLockedWarning: '🔒🧬 Troppi tentativi con Passkey / Biometria: inserisci il PIN.',
        colors: Object.freeze({
            bodyBg: '#0f172a', cardBg: '#1e293b', border: '#475569', text: '#f8fafc',
            textMuted: '#cbd5e1', accent: '#38bdf8', inputBg: '#0f172a', inputBorder: '#64748b',
            btnPrimary: '#2563eb', btnSecondaryBg: '#0f172a', btnClearBg: '#334155',
            warning: '#fbbf24', error: '#f87171', shadow: 'rgba(0,0,0,.5)'
        })
    }),
    error: Object.freeze({
        pageTitle: 'Risorsa non disponibile (503)',
        headingIt: 'Risorsa non disponibile 📡❌', headingEn: 'Resource not available 📡❌',
        reportLabel: '📝 Segnala il problema (opzionale)',
        reportPlaceholder: 'Descrivi brevemente cosa stavi cercando...',
        sendEmailBtn: '📧 Invia segnalazione via email',
        emailSubject: 'Segnalazione risorsa non disponibile - PWA PA', emailTo: '',
        colors: Object.freeze({
            bodyBg: '#000000', boxBorder: '#ff4444', heading: '#ff4444', textMuted: '#aaaaaa',
            svgStroke: '#ff4444', inputBg: '#111111', inputBorder: '#333333', inputText: '#ffffff',
            btnBg: '#2563eb', btnText: '#ffffff'
        })
    }),
    defPlaceHolderLogo: ''
});

/**
 * 🎨🛡️ Applica un tema UI parziale validato (solo chiavi note).
 * @param {Object} partial
 * @returns {void}
 */
const applyUiTheme = (partial) => {
    if (!partial || typeof partial !== 'object') return;
    const safeStr = (v, max = 200) => {
        if (typeof v !== 'string') return null;
        const t = v.trim();
        if (!t || t.length > max || /[<>]/.test(t)) return null;
        return t;
    };
    const mergeColors = (base, inc) => {
        if (!inc || typeof inc !== 'object') return base;
        const out = { ...base };
        for (const k of Object.keys(base)) {
            const v = safeStr(inc[k], 40);
            if (v && (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v) || /^rgba?\(/.test(v))) out[k] = v;
        }
        return Object.freeze(out);
    };
    const next = {
        unlock: { ...UI_THEME.unlock, colors: { ...UI_THEME.unlock.colors } },
        error: { ...UI_THEME.error, colors: { ...UI_THEME.error.colors } },
        defPlaceHolderLogo: UI_THEME.defPlaceHolderLogo
    };
    if (partial.unlock && typeof partial.unlock === 'object') {
        for (const k of Object.keys(next.unlock)) {
            if (k === 'colors') continue;
            const v = safeStr(partial.unlock[k], 300);
            if (v !== null) next.unlock[k] = v;
        }
        next.unlock.colors = mergeColors(next.unlock.colors, partial.unlock.colors);
    }
    if (partial.error && typeof partial.error === 'object') {
        for (const k of Object.keys(next.error)) {
            if (k === 'colors') continue;
            const v = safeStr(partial.error[k], 300);
            if (v !== null) next.error[k] = v;
        }
        next.error.colors = mergeColors(next.error.colors, partial.error.colors);
    }
    if (typeof partial.defPlaceHolderLogo === 'string' && partial.defPlaceHolderLogo.length < 400 && !partial.defPlaceHolderLogo.includes('..')) {
        next.defPlaceHolderLogo = partial.defPlaceHolderLogo;
    }
    next.unlock = Object.freeze({ ...next.unlock, colors: Object.freeze(next.unlock.colors) });
    next.error = Object.freeze({ ...next.error, colors: Object.freeze(next.error.colors) });
    UI_THEME = Object.freeze(next);
    if (next.defPlaceHolderLogo) {
        try { self.__PANZER_PLACEHOLDER_PATH__ = next.defPlaceHolderLogo; } catch (_) {}
    }
};
Object.freeze(applyUiTheme);


/*
 * 🔇🧊 KILL-SWITCH DEI LOG ( DEBUG_LOG )
 * Se CONFIG.DEBUG_LOG === false:
 *   1. ogni metodo di 'console' viene sostituito da una funzione vuota;
 *   2. le proprietà vengono rese NON scrivibili e NON configurabili (nessuno può ripristinarle);
 *   3. l'oggetto 'console' viene congelato ('Object.freeze').
 * Così nessun log (nemmeno da codice iniettato in seguito) può uscire dal Service Worker. 🕶️
 * Se true: non tocca nulla, comportamento identico a prima. 🟢
 */
(() => {
    if (CONFIG.DEBUG_LOG !== false) return;
    const noop = Object.freeze(function () {});
    const methods = [
        'log', 'info', 'warn', 'error', 'debug', 'trace', 'table', 'dir', 'dirxml',
        'group', 'groupCollapsed', 'groupEnd', 'time', 'timeEnd', 'timeLog',
        'count', 'countReset', 'assert', 'clear', 'profile', 'profileEnd', 'timeStamp'
    ];
    try {
        for (const m of methods) {
            try {
                Object.defineProperty(console, m, {
                    value: noop, writable: false, configurable: false, enumerable: false
                });
            } catch (_) { /* 🧱 proprietà già bloccata: ignora */ }
        }
        Object.freeze(console);
    } catch (_) { /* 🧱 ambiente che non permette il blocco: i metodi sono comunque già neutralizzati */ }
})();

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
 * 🔬🧬 SW Forensics & DNA Check - v5.7 (decompress fail soft; token-safe /js; PDF magic size override)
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

    /**
     * 🧹💾 Azzera fisicamente in RAM (`fill(0)`) i buffer di testa, coda e la lista `activeBuffers`
     * allocati durante la validazione forense del Blob per prevenire residui in memoria.
     * @returns {void}
     */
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
     * 🚰📦 Crea un sink a blocchi (massimo 64 KB) collegato al `TransformStreamDefaultController`
     * per inoltrare i byte decodificati in modo controllato senza saturare la memoria.
     * @param {TransformStreamDefaultController} controller - Controller dello stream di uscita.
     * @returns {{ put: Function, fill: Function, write: Function, flush: Function, wipe: Function }}
     */
    const createByteSink = (controller) => {
        const CAP = 65536;
        let buf = new Uint8Array(CAP);
        let n = 0;
        const flush = () => {
            if (n > 0) { controller.enqueue(buf.slice(0, n)); n = 0; }
        };
        return {
            put(b) { if (n === CAP) flush(); buf[n++] = b; },
            fill(b, count) { for (let i = 0; i < count; i++) { if (n === CAP) flush(); buf[n++] = b; } },
            write(arr) { for (let i = 0; i < arr.length; i++) { if (n === CAP) flush(); buf[n++] = arr[i]; } },
            flush,
            wipe() { try { buf.fill(0); } catch (_) {} }
        };
    };

    /**
     * 🗜️🔄 Crea un `TransformStream` stateful per decodificare un singolo filtro PDF
     * (`/ASCIIHexDecode`, `/ASCII85Decode`, `/RunLengthDecode`, `/LZWDecode`, `/FlateDecode`).
     * @param {{ name: string, useRaw?: boolean, early?: number }} filter - Descrittore del filtro da applicare.
     * @returns {TransformStream} Stream di trasformazione pronto per la pipeline.
     */
    const createPdfFilterStream = (filter) => {
        const name = filter.name;

        // 🔤 ASCIIHexDecode: coppie di cifre esadecimali, '>' = fine dati, spazi ignorati, nibble finale dispari = 0
        if (name === 'asciihexdecode') {
            let hi = -1, ended = false;
            return new TransformStream({
                transform(chunk, controller) {
                    if (ended) return;
                    const sink = createByteSink(controller);
                    for (let i = 0; i < chunk.length; i++) {
                        const b = chunk[i];
                        if (b === 0x3E) { ended = true; break; }
                        let v;
                        if (b >= 48 && b <= 57) v = b - 48;
                        else if (b >= 65 && b <= 70) v = b - 55;
                        else if (b >= 97 && b <= 102) v = b - 87;
                        else continue;
                        if (hi < 0) hi = v; else { sink.put((hi << 4) | v); hi = -1; }
                    }
                    sink.flush(); sink.wipe();
                },
                flush(controller) {
                    if (hi >= 0) controller.enqueue(new Uint8Array([hi << 4]));
                }
            });
        }

        // 🔤 ASCII85Decode: gruppi da 5 caratteri (33..117) → 4 byte, 'z' = 4 zeri, '~>' = fine dati
        if (name === 'ascii85decode') {
            const grp = [0, 0, 0, 0, 0];
            let cnt = 0, ended = false;
            /**
             * 🔢📤 Decodifica un gruppo ASCII85 (carattere `z` oppure 5 cifre base-85)
             * scrivendo i byte corrispondenti sul `sink` in base al conteggio (`bytes`).
             * @param {Object} sink - Sink a blocchi di destinazione.
             * @param {number} bytes - Numero di byte validi da emettere (1–4).
             * @returns {void}
             */
            const emitGroup = (sink, bytes) => {
                let v = 0;
                for (let i = 0; i < 5; i++) v = v * 85 + grp[i];
                const w = v >>> 0; // 🧮 modulo 2^32 (anche per valori fuori range: input ostile tollerato, non rompe nulla)
                const out = [(w >>> 24) & 255, (w >>> 16) & 255, (w >>> 8) & 255, w & 255];
                for (let i = 0; i < bytes; i++) sink.put(out[i]);
            };
            return new TransformStream({
                transform(chunk, controller) {
                    if (ended) return;
                    const sink = createByteSink(controller);
                    for (let i = 0; i < chunk.length; i++) {
                        const b = chunk[i];
                        if (b === 0x7E) { ended = true; break; }
                        if (b === 0 || b === 9 || b === 10 || b === 12 || b === 13 || b === 32) continue;
                        if (b === 0x7A && cnt === 0) { sink.fill(0, 4); continue; }
                        if (b < 33 || b > 117) continue;
                        grp[cnt++] = b - 33;
                        if (cnt === 5) { emitGroup(sink, 4); cnt = 0; }
                    }
                    sink.flush(); sink.wipe();
                },
                flush(controller) {
                    if (cnt > 1) {
                        const sink = createByteSink(controller);
                        for (let i = cnt; i < 5; i++) grp[i] = 84; // padding con 'u'
                        emitGroup(sink, cnt - 1);
                        sink.flush(); sink.wipe();
                    }
                }
            });
        }

        // 🔤 RunLengthDecode: 0..127 = copia (n+1) byte letterali, 129..255 = ripeti il byte successivo (257-n) volte, 128 = EOD
        if (name === 'runlengthdecode') {
            let literalLeft = 0, repeatCount = 0, ended = false;
            return new TransformStream({
                transform(chunk, controller) {
                    if (ended) return;
                    const sink = createByteSink(controller);
                    for (let i = 0; i < chunk.length; i++) {
                        const b = chunk[i];
                        if (repeatCount > 0) { sink.fill(b, repeatCount); repeatCount = 0; continue; }
                        if (literalLeft > 0) { sink.put(b); literalLeft--; continue; }
                        if (b === 128) { ended = true; break; }
                        if (b < 128) literalLeft = b + 1; else repeatCount = 257 - b;
                    }
                    sink.flush(); sink.wipe();
                }
            });
        }

        // 🔤 LZWDecode (variante PDF/TIFF: codici MSB-first da 9 a 12 bit, 256 = Clear, 257 = EOD, /EarlyChange default 1)
        if (name === 'lzwdecode') {
            const early = filter.early === 0 ? 0 : 1;
            const prefix = new Uint16Array(4096);
            const suffix = new Uint8Array(4096);
            const firstByte = new Uint8Array(4096);
            const tmp = new Uint8Array(4097);
            for (let i = 0; i < 256; i++) firstByte[i] = i;
            let bitBuf = 0, bitCnt = 0, codeLen = 9, nextCode = 258, prev = -1, ended = false;

            /**
             * 🧬📤 Ricostruisce dallo stack LZW la sequenza associata a `code` e la invia al `sink`.
             * @param {Object} sink - Sink a blocchi di destinazione.
             * @param {number} code - Codice LZW da espandere.
             * @returns {void}
             */
            const writeString = (sink, code) => {
                let i = 4097;
                let c = code;
                while (c >= 258 && i > 1) { tmp[--i] = suffix[c]; c = prefix[c]; }
                tmp[--i] = c & 255;
                sink.write(tmp.subarray(i, 4097));
            };
            /**
             * 📚➕ Inserisce una nuova voce `(p, firstOfNew)` nel dizionario LZW aggiornando
             * `nextCode` e la larghezza in bit (`codeLen`).
             * @param {number} p - Codice prefisso precedente.
             * @param {number} firstOfNew - Primo byte della nuova stringa.
             * @returns {void}
             */
            const addEntry = (p, firstOfNew) => {
                if (nextCode >= 4096) return;
                prefix[nextCode] = p;
                suffix[nextCode] = firstOfNew;
                firstByte[nextCode] = firstByte[p];
                nextCode++;
                if (nextCode + early >= (1 << codeLen) && codeLen < 12) codeLen++;
            };

            return new TransformStream({
                transform(chunk, controller) {
                    if (ended) return;
                    const sink = createByteSink(controller);
                    for (let i = 0; i < chunk.length && !ended; i++) {
                        bitBuf = (bitBuf << 8) | chunk[i];
                        bitCnt += 8;
                        while (bitCnt >= codeLen) {
                            const code = (bitBuf >>> (bitCnt - codeLen)) & ((1 << codeLen) - 1);
                            bitCnt -= codeLen;
                            bitBuf &= (1 << bitCnt) - 1;

                            if (code === 256) { codeLen = 9; nextCode = 258; prev = -1; continue; }
                            if (code === 257) { ended = true; break; }
                            if (prev === -1) {
                                if (code > 255) { ended = true; break; } // 🛡️ flusso malformato
                                writeString(sink, code);
                                prev = code;
                                continue;
                            }
                            if (code < nextCode) {
                                writeString(sink, code);
                                addEntry(prev, firstByte[code]);
                            } else if (code === nextCode && nextCode < 4096) {
                                addEntry(prev, firstByte[prev]); // caso speciale KwKwK
                                writeString(sink, code);
                            } else { ended = true; break; } // 🛡️ codice fuori tabella: flusso corrotto/ostile
                            prev = code;
                        }
                    }
                    sink.flush(); sink.wipe();
                }
            });
        }

        // 🗜️ FlateDecode: DecompressionStream nativa (zlib 'deflate'; la variante raw è gestita dal probe iniziale)
        return new DecompressionStream(filter.useRaw ? 'deflate-raw' : 'deflate');
    };

    /**
     * 🌊🔬 Scansiona in streaming uno stream PDF a partire da un offset assoluto del `Blob`,
     * leggendo blocchi da `chunkSize` byte fino a individuare `endstream`.
     * Decomprime progressivamente i dati (se `/FlateDecode` o catena filtri) tramite `TransformStream`
     * rispettando `maxDecompressedSize`, mantenendo un overlap di 64 caratteri tra frammenti decompressi
     * e verificando tutti i pattern in `maliciousPatterns`.
     *
     * @param {Blob} sourceBlob - Il `Blob` PDF sorgente da leggere a fette senza caricarlo integralmente in RAM.
     * @param {number} streamDataStartOffset - Offset assoluto in byte dell'inizio effettivo dei dati dello stream (dopo `stream` + EOL).
     * @param {number} chunkSize - Dimensione del blocco di lettura a fette in byte (es. 1 MB).
     * @param {number} maxDecompressedSize - Limite massimo in byte decomprimibili per singolo stream (50 MB).
     * @param {string[]} maliciousPatterns - Elenco di pattern ostili normalizzati in minuscolo da cercare.
     * @param {boolean|Array<{name: string, early?: number}>} isCompressedStream - Catena filtri o flag compressione.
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
        // 🧬 `isCompressedStream` accetta: boolean (legacy = solo Flate) oppure array ordinato di filtri [{name, early}] / ['flatedecode', ...]
        const filterChain = Array.isArray(isCompressedStream)
            ? isCompressedStream.map(f => (typeof f === 'string' ? { name: f, early: 1 } : f))
            : (isCompressedStream ? [{ name: 'flatedecode', early: 1 }] : []);
        const needsDecompressionStream = filterChain.some(f => f.name === 'flatedecode');
        const canDecompress = filterChain.length > 0 && typeof TransformStream !== 'undefined' &&
            (!needsDecompressionStream || typeof DecompressionStream !== 'undefined');
        // 🚧 Limite ispezione: oltre il tetto lo stream NON è verificabile → per default il PDF viene rifiutato (anti zip-bomb "padding + payload")
        const rejectOnInspectionLimit = CONFIG?.minSizeMap?.pdf?.rejectOnInspectionLimit !== false;
        const MAX_OUTPUT_BYTES = maxDecompressedSize * 4;
        let totalOutBytes = 0;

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

        /**
         * 🔤🧹 Normalizza un frammento testuale PDF decodificando `#XX` esadecimali,
         * rimuovendo commenti e compattando gli spazi per impedire l'offuscamento di keyword ostili.
         * @param {string} rawStr - Frammento estratto dal PDF o dagli stream decompressi.
         * @returns {string} Stringa normalizzata pronta per la ricerca pattern.
         */
        const normalizePdfFragment = (rawStr) => {
            let norm = rawStr.toLowerCase();
            norm = norm.replace(/#([0-9a-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)).toLowerCase());
            norm = norm.replace(/\/\*[\s\S]*?\*\//g, '');
            norm = norm.replace(/\s+/g, ' ');
            return norm;
        };

        const shortPatterns = new Set((CONFIG?.minSizeMap?.pdf?.pdfShortPatterns || ['/js']).map(p => p.toLowerCase()));

        /**
         * 🛡️🏷️ Verifica che un pattern corto (es. `/js`) abbia confini da nome PDF valido
         * per evitare falsi positivi su flussi binari casuali (font, immagini deflate).
         * @param {string} hay - Testo normalizzato in cui effettuare la ricerca.
         * @param {number} idx - Indice di occorrenza del pattern.
         * @param {number} len - Lunghezza del pattern cercato.
         * @returns {boolean} `true` se il match è un token PDF autonomo.
         */
        const isPdfNameToken = (hay, idx, len) => {
            const before = idx > 0 ? hay[idx - 1] : '';
            const after = idx + len < hay.length ? hay[idx + len] : '';
            const badBefore = before && /[a-z0-9_#]/.test(before);
            const badAfter = after && /[a-z0-9_]/.test(after);
            return !badBefore && !badAfter;
        };

        /**
         * 🕵️🚨 Verifica se il chunk testuale (combinato con la coda `overlapText`) contiene
         * uno dei `maliciousPatterns` PDF configurati.
         * @param {string} textChunk - Nuovo frammento testuale da ispezionare.
         * @returns {string|null} Il pattern rilevato oppure `null` se assente.
         */
        const containsMaliciousPattern = (textChunk) => {
            if (!textChunk) return null;
            const combined = normalizePdfFragment(overlapText + textChunk);
            for (const pattern of maliciousPatterns) {
                if (!pattern) continue;
                let from = 0;
                while (from <= combined.length) {
                    const idx = combined.indexOf(pattern, from);
                    if (idx === -1) break;
                    if (!shortPatterns.has(pattern) || isPdfNameToken(combined, idx, pattern.length)) {
                        return pattern;
                    }
                    from = idx + pattern.length;
                }
            }
            overlapText = combined.slice(-STREAM_TEXT_OVERLAP);
            return null;
        };

        /**
         * 🛑🧹 Chiude e rilascia in modo sicuro writer, reader e task di decompressione
         * per evitare stream aperti o leak di memoria.
         * @param {string|null} abortReason - Motivo dell'interruzione (o `null`).
         * @returns {Promise<void>}
         */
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

                // 🔎 Il probe zlib/raw ha senso solo se il PRIMO filtro è Flate (dati grezzi dello stream)
                let useRawFirst = false;
                if (filterChain[0].name === 'flatedecode') {
                    const firstSliceEnd = Math.min(currentPos + 2, sourceBlob.size);
                    const probeBuf = await sourceBlob.slice(currentPos, firstSliceEnd).arrayBuffer();
                    const probeBytes = new Uint8Array(probeBuf);
                    useRawFirst = !(probeBytes.length > 0 && (probeBytes[0] & 0x0F) === 8);
                    try { probeBytes.fill(0); } catch (_) {}
                }

                // ⛓️ Catena di decodifica nell'ordine dichiarato in /Filter: [A85 → Flate] ecc.
                let pipelineStream = decompTransform.readable;
                for (let fi = 0; fi < filterChain.length; fi++) {
                    const f = (fi === 0 && useRawFirst) ? { ...filterChain[fi], useRaw: true } : filterChain[fi];
                    pipelineStream = pipelineStream.pipeThrough(createPdfFilterStream(f));
                }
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
                                totalOutBytes += value.byteLength;
                                if (totalOutBytes > MAX_OUTPUT_BYTES) {
                                    decompressionExceeded = true; // 💣 espansione eccessiva (zip-bomb): stop
                                    try { value.fill(0); } catch (_) {}
                                    break;
                                }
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
                        // 🛡️ Decompressione fallita ≠ payload ostile: si marca come non ispezionabile
                        if (!decompressionExceeded && !abortSignal?.aborted) {
                            if (CONFIG?.minSizeMap?.pdf?.rejectOnDecompressFailure === true) {
                                console.warn('⚠️ SW Forensics: decompress fallita e rejectOnDecompressFailure=true');
                                decompressionExceeded = true;
                            } else {
                                console.info('ℹ️ SW Forensics: stream PDF non decodificabile — salto ispezione stream (no malicious)');
                            }
                        }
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
                    return { malicious: false, malformed: Boolean(decompressionExceeded && rejectOnInspectionLimit), nextAbsoluteOffset: currentPos };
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

                    if (decompressionExceeded && rejectOnInspectionLimit) {
                        try { combinedBytes.fill(0); } catch (_) {}
                        return { malicious: false, malformed: true, nextAbsoluteOffset: currentPos };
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

    /**
     * 🖼️🛡️ Valida in modo approfondito i documenti vettoriali SVG:
     * consente i file SVG legittimi (inclusi prologo `<?xml ...?>`, `<!DOCTYPE svg>`, BOM UTF-8,
     * commenti XML, attributi standard, `<defs>`, `<style>` sicuri e `<use href="#id">` interni)
     * bloccando qualsiasi vettore malevolo (script, foreignObject, handler `on*=`, URI eseguibili,
     * animazioni SMIL su `href`, `<use>` esterni/data, CSS `@import`/`expression`/`javascript:`,
     * entità offuscate o file troncati/fuori soglia).
     * @param {Blob} targetBlob - Il Blob SVG da ispezionare.
     * @param {Object} activeSection - Sezione di configurazione attiva (`minSizeMap.image`).
     * @returns {Promise<boolean>} `true` se l'SVG è strutturalmente valido e privo di payload ostili.
     */
    const validateSvgForensics = async (targetBlob, activeSection) => {
        const maxSvgBytes = activeSection?.maxSvgBytes || 2097152;
        if (targetBlob.size > maxSvgBytes || targetBlob.size < 20) {
            return false;
        }

        let svgBuffer = await targetBlob.slice(0, targetBlob.size).arrayBuffer();
        activeBuffers.push(svgBuffer);
        const svgArray = new Uint8Array(svgBuffer);

        // 🚫 Rileva byte nulli (0x00) nel flusso testuale UTF-8: vettore tipico di smuggling/bypass parser
        for (let i = 0; i < svgArray.length; i++) {
            if (svgArray[i] === 0x00) {
                try { svgArray.fill(0); } catch (_) {}
                return false;
            }
        }

        // 🧹 Rimuove eventuale BOM UTF-8 iniziale prima della decodifica
        const startOffset = (svgArray.length >= 3 && svgArray[0] === 0xEF && svgArray[1] === 0xBB && svgArray[2] === 0xBF) ? 3 : 0;
        const rawSvgText = new TextDecoder('utf-8', { fatal: false }).decode(svgArray.subarray(startOffset));
        try { svgArray.fill(0); } catch (_) {}
        svgBuffer = null;

        // 🧬 Decodifica iterativa (fino a 3 passaggi contro doppia/tripla codifica) delle entità XML/HTML
        /**
         * 🔓🔤 Decodifica iterativamente entità esadecimali, decimali e nominate per neutralizzare
         * tentativi di offuscamento di tag o schemi URI pericolosi negli attributi SVG.
         * @param {string} inputStr - Testo SVG grezzo da normalizzare.
         * @returns {string} Testo SVG decodificato.
         */
        const decodeSvgEntities = (inputStr) => {
            const namedMap = {
                colon: ':',
                tab: '\t',
                newline: '\n',
                lt: '<',
                gt: '>',
                quot: '"',
                apos: "'",
                amp: '&'
            };
            let current = inputStr;
            for (let pass = 0; pass < 3; pass++) {
                const next = current
                    .replace(/&#x([0-9a-f]{1,6});?/gi, (_, hex) => {
                        const cp = parseInt(hex, 16);
                        return Number.isFinite(cp) && cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
                    })
                    .replace(/&#([0-9]{1,7});?/g, (_, dec) => {
                        const cp = parseInt(dec, 10);
                        return Number.isFinite(cp) && cp > 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : '';
                    })
                    .replace(/&(colon|tab|newline|lt|gt|quot|apos|amp);/gi, (_, name) => namedMap[name.toLowerCase()] || '');
                if (next === current) break;
                current = next;
            }
            return current;
        };

        // 🧼 Rimozione commenti XML e sezioni CDATA per ispezionare il contenuto effettivo
        const strippedComments = rawSvgText.replace(/<!--[\s\S]*?-->/g, ' ');
        const decodedSvgText = decodeSvgEntities(strippedComments);
        const lowerRaw = strippedComments.toLowerCase();
        const lowerDecoded = decodedSvgText.toLowerCase();

        // 📐 Verifica strutturale dell'involucro SVG legittimo:
        // ammette prologo <?xml ...?> e <!DOCTYPE svg ...> prima del tag radice <svg ...> e chiusura </svg>
        const trimmedHead = strippedComments.trimStart();
        const withoutProlog = trimmedHead
            .replace(/^(<\?xml[\s\S]*?\?>\s*)+/i, '')
            .replace(/^(<!doctype\s+svg[\s\S]*?>\s*)+/i, '')
            .trimStart();

        const hasValidSvgRoot = /^<(?:[a-z0-9_-]+:)?svg(?=[\s>\/])/i.test(withoutProlog);
        const hasValidSvgClosing = /<\/(?:[a-z0-9_-]+:)?svg\s*>\s*$/i.test(strippedComments);
        if (!hasValidSvgRoot || !hasValidSvgClosing) {
            return false;
        }

        // 🚫 Controllo DOCTYPE pericoloso (blocca ENTITY esterne / XXE / parameter entities)
        if (/<!doctype[\s\S]*?(\[|<!entity|system\s+["']|public\s+["'])/i.test(trimmedHead)) {
            return false;
        }

        const svgPats = activeSection?.svgPatterns || {};
        const forbiddenTags = svgPats.forbiddenTags || /<\s*(?:[a-z0-9_-]+:)?(script|foreignobject|embed|object|iframe|link|meta|base|handler|listener|applet|frame|frameset|audio|video|canvas)[\s>\/]/i;
        const forbiddenEvents = svgPats.forbiddenEvents || /[\s\/"'`]on[a-z0-9_-]+\s*=/i;
        const forbiddenUri = svgPats.forbiddenUri || /(href|xlink:href|src|action|formaction|values|to|from)\s*=\s*["'`]?[\s\u0000-\u001f]*(j[\s\u0000-\u001f]*a[\s\u0000-\u001f]*v[\s\u0000-\u001f]*a[\s\u0000-\u001f]*s[\s\u0000-\u001f]*c[\s\u0000-\u001f]*r[\s\u0000-\u001f]*i[\s\u0000-\u001f]*p[\s\u0000-\u001f]*t|data:\s*(text\/html|image\/svg|application\/xhtml)|vbscript:)/i;
        const forbiddenAnimHref = svgPats.forbiddenAnimHref || /<\s*(?:[a-z0-9_-]+:)?(set|animate|animatetransform|animatemotion)[^>]*attributename\s*=\s*["'`]?\s*(?:xlink:)?(href|on[a-z0-9_-]+)/i;

        // 🔗 Controllo <use>: ammette riferimenti interni (#id), blocca URL esterni o data: URI su <use>
        const forbiddenExternalUse = /<\s*(?:[a-z0-9_-]+:)?use\b[^>]*?\b(?:xlink:)?href\s*=\s*["'`]\s*(?!#)[^"'`]+["'`]/i;

        // 🎨 Controllo <style> e attributi style="": permette CSS vettoriale legittimo (fill, stroke, opacity, transform),
        // ma blocca @import esterni, expression(), -moz-binding, behavior: e url(javascript:/data:text/html)
        const forbiddenCssVectors = /(@import\b|expression\s*\(|-moz-binding\s*:|behavior\s*:|url\s*\(\s*["']?\s*(?:javascript:|vbscript:|data:\s*(?:text\/html|image\/svg|application\/xhtml)))/i;

        // 🧬 Controllo entità di offuscamento caratteri di controllo/due punti nel sorgente grezzo
        const suspiciousObfuscatedEntities = /&(colon|tab|newline);|&#x?0*(58|9|10|13|3a|a|d);?/i;

        if (
            forbiddenTags.test(lowerRaw) || forbiddenTags.test(lowerDecoded) ||
            forbiddenEvents.test(lowerRaw) || forbiddenEvents.test(lowerDecoded) ||
            forbiddenUri.test(lowerRaw) || forbiddenUri.test(lowerDecoded) ||
            forbiddenAnimHref.test(lowerRaw) || forbiddenAnimHref.test(lowerDecoded) ||
            forbiddenExternalUse.test(lowerRaw) || forbiddenExternalUse.test(lowerDecoded) ||
            forbiddenCssVectors.test(lowerRaw) || forbiddenCssVectors.test(lowerDecoded) ||
            suspiciousObfuscatedEntities.test(lowerRaw)
        ) {
            return false;
        }

        return true;
    };

    /**
     * 🖼️🎭 Scansiona testa e coda dei file immagine raster (PNG, WebP, JPEG, AVIF)
     * per rilevare payload poliglotti HTML/JS/eseguibili accodati o incorporati.
     * @param {Blob} targetBlob - Il Blob immagine raster da verificare.
     * @param {Object} activeSection - Sezione di configurazione attiva (`minSizeMap.image`).
     * @returns {Promise<boolean>} `true` se l'immagine raster non contiene firme eseguibili.
     */
    const validateRasterPolyglot = async (targetBlob, activeSection) => {
        const maxRasterBytes = activeSection?.maxRasterBytes || 65536;
        const execSig = activeSection?.rasterPatterns?.executableSignatures || /<script|javascript:|data:\s*text\/html|eval\(|function\s*\(/i;

        // 🤯 Scansione testa raster
        const headSampleSize = Math.min(targetBlob.size, maxRasterBytes);
        let headSampleBuffer = await targetBlob.slice(0, headSampleSize).arrayBuffer();
        activeBuffers.push(headSampleBuffer);
        const headSampleView = new Uint8Array(headSampleBuffer);
        let headBodyText = new TextDecoder('utf-8', { fatal: false }).decode(headSampleView).toLowerCase();
        try { headSampleView.fill(0); } catch (_) {}
        headSampleBuffer = null;

        // 🚓 Scansione coda raster (cattura payload ZIP/HTML/JS appesi dopo IEND o FFD9)
        let tailHasPolyglot = false;
        if (targetBlob.size > headSampleSize) {
            const tailStart = Math.max(headSampleSize, targetBlob.size - maxRasterBytes);
            let tailSampleBuffer = await targetBlob.slice(tailStart, targetBlob.size).arrayBuffer();
            activeBuffers.push(tailSampleBuffer);
            const tailSampleView = new Uint8Array(tailSampleBuffer);
            let tailBodyText = new TextDecoder('utf-8', { fatal: false }).decode(tailSampleView).toLowerCase();
            try { tailSampleView.fill(0); } catch (_) {}
            tailSampleBuffer = null;
            tailHasPolyglot = execSig.test(tailBodyText);
            tailBodyText = null;
        }

        const hasExec = execSig.test(headBodyText) || tailHasPolyglot;
        headBodyText = null;
        return !hasExec;
    };

    /**
     * 🔏🤯 Verifica i Magic Number di testa del file rispetto alle firme configurate
     * (escludendo i documenti SVG già validati strutturalmente con supporto prologo XML/DOCTYPE).
     * @param {Object} activeSection - Sezione di configurazione forense attiva.
     * @param {string} headerHex - Rappresentazione esadecimale maiuscola dei byte di testa.
     * @param {string} headerText - Decodifica ISO-8859-1 dei byte di testa.
     * @param {string} resolvedMime - MIME type normalizzato della risorsa.
     * @param {boolean} pdfMode - `true` se il contesto corrente è identificato come PDF/PKCS#7.
     * @param {boolean} svgMode - `true` se il contesto corrente è un file vettoriale SVG.
     * @returns {boolean} `true` se la firma iniziale è valida o non richiesta.
     */
    const validateHeaderMagic = (activeSection, headerHex, headerText, resolvedMime, pdfMode, svgMode) => {
        if (svgMode) return true;

        const isTextOrCode = resolvedMime.includes('text/') ||
                             resolvedMime.includes('json') ||
                             resolvedMime.includes('javascript') ||
                             resolvedMime.includes('manifest') ||
                             !activeSection?.magicNumbers?.header ||
                             activeSection.magicNumbers.header.length === 0;

        const magicSource = isTextOrCode ? { header: [] } : (activeSection?.magicNumbers || {});
        const supportedSignatures = isTextOrCode ? [] : (activeSection?.supportedSignatures || []);

        if (!activeSection || (magicSource?.header?.length === 0 && supportedSignatures.length === 0)) {
            return true;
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

        if (!hasValidSig && pdfMode) {
            hasValidSig = headerHex.startsWith('25504446') || headerText.startsWith('%PDF');
        }

        if (!hasValidSig && supportedSignatures.length > 0) {
            hasValidSig = supportedSignatures.some(sigPattern => {
                const patternLower = sigPattern.toLowerCase();
                return headerText.toLowerCase().includes(patternLower) || resolvedMime.toLowerCase().includes(patternLower);
            });
        }

        if (!hasValidSig && !pdfMode && (magicSource?.header?.length > 0 || supportedSignatures.length > 0)) {
            return false;
        }

        return true;
    };

    /**
     * 🔏🚓 Verifica i marcatori di chiusura (footer / `%%EOF` / chiusura busta ASN.1 PKCS#7)
     * nella coda del Blob e rileva l'eventuale presenza di wrapper CAdES/P7M.
     * @param {Blob} targetBlob - Il Blob da ispezionare.
     * @param {Object} activeSectionFooter - Sezione di configurazione attiva per il footer.
     * @param {Object} universalCfg - Configurazione fallback universale.
     * @param {string} resolvedMime - MIME type normalizzato della risorsa.
     * @param {boolean} pdfMode - `true` se il contesto corrente è PDF/PKCS#7.
     * @param {boolean} svgMode - `true` se il contesto corrente è SVG (già verificato strutturalmente).
     * @returns {Promise<{valid: boolean, isCadesWrapper: boolean}>} Esito verifica coda e flag busta CAdES.
     */
    const validateFooterMagic = async (targetBlob, activeSectionFooter, universalCfg, resolvedMime, pdfMode, svgMode) => {
        const magicSourceFooter = activeSectionFooter?.magicNumbers;
        if (svgMode) {
            return { valid: true, isCadesWrapper: false };
        }
        if (!(magicSourceFooter?.footer?.length > 0 || pdfMode)) {
            return { valid: true, isCadesWrapper: false };
        }

        const maxFooterBytes = activeSectionFooter?.maxFooterBytes || universalCfg?.maxFooterBytes || 16384;
        const fetchSize = Math.min(targetBlob.size, maxFooterBytes);
        tailBuffer = await targetBlob.slice(-fetchSize).arrayBuffer();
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

        if (!hasValidFooter && pdfMode) {
            hasValidFooter = tailText.includes('%%EOF') || tailHex.includes('2525454F46');
        }

        const headerBytesCheck = headerBuffer ? new Uint8Array(headerBuffer) : new Uint8Array(0);
        let headerTextCheck = new TextDecoder('iso-8859-1', { fatal: false }).decode(headerBytesCheck);
        const headerHexCheck = Array.from(headerBytesCheck).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
        // ✍️ CAdES/P7M: busta ASN.1 DER o MIME smime.p7m / pkcs7 (flag usato in FASE 3)
        const cadesDetected = headerTextCheck.includes('smime.p7m') ||
            headerHexCheck.startsWith('3082') || headerHexCheck.startsWith('3081') ||
            (resolvedMime || '').toLowerCase().includes('pkcs7') ||
            (resolvedMime || '').toLowerCase().includes('p7m');

        headerTextCheck = null;
        tailText = null;

        return {
            valid: hasValidFooter || cadesDetected,
            isCadesWrapper: cadesDetected
        };
    };

    /**
     * 📄🔬 Esegue l'analisi strutturale completa di documenti PDF e buste firmate (PAdES / CAdES / P7M),
     * ispezionando dizionari, keyword attive e decompressione streaming multi-chunk.
     * @param {Blob} targetBlob - Il Blob PDF da analizzare.
     * @param {Object} pdfConfig - Sezione `minSizeMap.pdf` del file di configurazione.
     * @param {boolean} isCadesWrapper - `true` se rilevata busta CAdES/P7M in FASE 2.
     * @param {AbortSignal|null} abortSignal - Segnale di interruzione atomica.
     * @returns {Promise<{valid: boolean, errorName?: string, errorMessage?: string}>}
     */
    const validatePdfStructure = async (targetBlob, pdfConfig, isCadesWrapper, abortSignal) => {
        const configPdfPatterns = (pdfConfig.pdfMaliciousPatterns || [
            '/javascript', '/js', '/launch', '/submitform', '/importdata', '/uricall'
        ]).map(p => p.toLowerCase());

        let isSignedDocument = false;
        let signatureKind = null; // 'pades' | 'cades' | null
        let hasPdfMagicMarker = false;

        /**
         * ✍️🔍 Rileva marcatori strutturali di firma digitale PAdES (`/ByteRange`, `/Type /Sig`, SubFilter).
         * @param {string} raw - Porzione testuale del PDF.
         * @returns {boolean} `true` se rileva una firma PAdES.
         */
        const detectPadesMarkers = (raw) => {
            if (!raw || typeof raw !== 'string') return false;
            const t = raw.toLowerCase();
            const hasByteRange = t.includes('/byterange');
            const hasSigType = /\/type\s*\/sig(?![a-z0-9])/.test(t);
            const hasContents = /\/contents\s*[<(]/.test(t);
            const sigs = pdfConfig.supportedSignatures || [];
            const hasSubFilter = sigs.some((s) => s && t.includes(String(s).toLowerCase()));
            return hasByteRange && (hasSigType || hasSubFilter || hasContents);
        };

        /**
         * ⚖️🔒 Determina se uno stream non decodificabile debba essere rifiutato in base alla policy PDF/firma.
         * @param {boolean} signed - `true` se il documento è firmato digitalmente.
         * @returns {boolean} `true` se lo stream non ispezionabile va scartato.
         */
        const shouldRejectUndecodableStream = (signed) => {
            if (signed) return pdfConfig.rejectSignedIfUndecodable === true;
            return pdfConfig.rejectUndecodableFilters !== false;
        };

        try {
            if (headerBuffer) {
                const hb = new Uint8Array(headerBuffer);
                hasPdfMagicMarker = hb.length >= 5 && hb[0] === 0x25 && hb[1] === 0x50 &&
                    hb[2] === 0x44 && hb[3] === 0x46 && hb[4] === 0x2D;
            }
            if (!hasPdfMagicMarker && targetBlob.size >= 5) {
                const head = new Uint8Array(await targetBlob.slice(0, Math.min(8, targetBlob.size)).arrayBuffer());
                hasPdfMagicMarker = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2D;
                try { head.fill(0); } catch (_) {}
            }
            if (isCadesWrapper) {
                isSignedDocument = true;
                signatureKind = 'cades';
            }
            const sampleParts = [];
            if (headerBuffer) {
                sampleParts.push(new TextDecoder('iso-8859-1', { fatal: false }).decode(new Uint8Array(headerBuffer)));
            }
            if (tailBuffer) {
                sampleParts.push(new TextDecoder('iso-8859-1', { fatal: false }).decode(new Uint8Array(tailBuffer)));
            }
            if (!sampleParts.length && targetBlob.size > 0) {
                const n = Math.min(targetBlob.size, 16384);
                const headB = await targetBlob.slice(0, n).arrayBuffer();
                sampleParts.push(new TextDecoder('iso-8859-1', { fatal: false }).decode(new Uint8Array(headB)));
                try { new Uint8Array(headB).fill(0); } catch (_) {}
                if (targetBlob.size > n) {
                    const tailB = await targetBlob.slice(-n).arrayBuffer();
                    sampleParts.push(new TextDecoder('iso-8859-1', { fatal: false }).decode(new Uint8Array(tailB)));
                    try { new Uint8Array(tailB).fill(0); } catch (_) {}
                }
            }
            if (detectPadesMarkers(sampleParts.join('\n'))) {
                isSignedDocument = true;
                if (signatureKind !== 'cades') signatureKind = 'pades';
            }
        } catch (_) {}

        if (signatureKind === 'cades' && !hasPdfMagicMarker) {
            if (pdfConfig.rejectSignedIfUndecodable === true) {
                return { valid: false, errorName: 'SignedPdfUndecodable', errorMessage: 'Contenuto firmato non verificabile' };
            }
            console.info("ℹ️ SW Forensics: CAdES/P7M puro — policy firma consente passaggio senza scan stream");
            return { valid: true };
        }

        const MAX_DECOMPRESSED_STREAM_SIZE = 50 * 1024 * 1024; // 50 MB tetto massimo
        const STREAM_DICT_WINDOW = Math.max(300, pdfConfig.streamContextWindow || 300, 2048);
        const PDF_FILTER_ALIAS = { ahx: 'asciihexdecode', a85: 'ascii85decode', lzw: 'lzwdecode', fl: 'flatedecode', rl: 'runlengthdecode' };
        const PDF_DECODABLE_FILTERS = ['asciihexdecode', 'ascii85decode', 'lzwdecode', 'flatedecode', 'runlengthdecode'];

        /**
         * 🔎📑 Estrae ed espande la catena di filtri `/Filter` dal dizionario PDF precedente
         * all'indice `streamIdx` per determinare se lo stream è decodificabile o non supportato.
         * @param {string} text - Testo del chunk PDF ispezionato.
         * @param {number} streamIdx - Posizione della keyword `stream` nel chunk.
         * @returns {{ chain: Array<{name: string, early: number}>, undecodable: boolean }}
         */
        const readStreamFilters = (text, streamIdx) => {
            const from = Math.max(0, streamIdx - STREAM_DICT_WINDOW);
            let win = text.substring(from, streamIdx).toLowerCase();
            win = win.replace(/#([0-9a-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).toLowerCase();

            let lastObj = -1;
            const objRe = /\d+\s+\d+\s+obj(?![a-z])/g;
            let om;
            while ((om = objRe.exec(win)) !== null) lastObj = om.index;
            const dict = lastObj >= 0 ? win.substring(lastObj) : win;

            const names = [];
            let undecodable = false;
            const fm = dict.match(/\/filter\s*(\[[^\]]*\]|\/[a-z0-9]+|\d+\s+\d+\s+r)/);
            if (fm) {
                if (/^\d/.test(fm[1])) undecodable = true;
                else for (const n of fm[1].matchAll(/\/([a-z0-9]+)/g)) names.push(PDF_FILTER_ALIAS[n[1]] || n[1]);
            }

            const early = (() => { const em = dict.match(/\/earlychange\s*(\d)/); return em ? parseInt(em[1], 10) : 1; })();
            const chain = [];
            for (const n of names) {
                if (n === 'crypt') { undecodable = true; break; }
                if (PDF_DECODABLE_FILTERS.includes(n)) { chain.push({ name: n, early }); continue; }
                break;
            }

            const pm = dict.match(/\/predictor\s*(\d+)/);
            if (dict.includes('/objstm') && pm && parseInt(pm[1], 10) > 1) undecodable = true;

            return { chain, undecodable };
        };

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

        while (offset < targetBlob.size) {
            if (abortSignal?.aborted) {
                return { valid: false, errorName: 'Aborted', errorMessage: 'Scansione interrotta' };
            }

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
                const end = Math.min(offset + CHUNK_SIZE, targetBlob.size);
                chunkBuffer = await targetBlob.slice(offset, end).arrayBuffer();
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
                    const exactKeyword = rawChunkText.substring(sIdx, sIdx + 6) === 'stream';
                    const isValidStreamBoundary = exactKeyword && prevChar !== '/' && !isPrevWordChar && (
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
                        // 🌊 Lo stream prosegue oltre il blocco corrente da 1 MB: lo scansiona in streaming fino a `endstream`
                        const streamAbsStart = offset + dataStartIdx;
                        const streamFilters = readStreamFilters(rawChunkText, sIdx);
                        if (streamFilters.undecodable) {
                            if (!isSignedDocument && pdfStructureOnly && detectPadesMarkers(pdfStructureOnly)) {
                                isSignedDocument = true;
                                signatureKind = signatureKind || 'pades';
                            }
                            if (shouldRejectUndecodableStream(isSignedDocument)) {
                                return {
                                    valid: false,
                                    errorName: isSignedDocument ? 'SignedPdfUndecodable' : 'PdfUndecodableFilter',
                                    errorMessage: 'Stream non supportato dalla scansione'
                                };
                            }
                        }

                        const streamReport = await scanPdfStreamStreaming(
                            targetBlob,
                            streamAbsStart,
                            CHUNK_SIZE,
                            MAX_DECOMPRESSED_STREAM_SIZE,
                            configPdfPatterns,
                            streamFilters.chain,
                            abortSignal
                        );

                        if (streamReport.malicious) {
                            return { valid: false, errorName: 'PdfPatternDetected', errorMessage: 'Pattern ostile rilevato nello stream PDF' };
                        }

                        if (streamReport.malformed) {
                            return { valid: false, errorName: 'MalformedPdfStream', errorMessage: 'Marcatore endstream assente prima di EOF' };
                        }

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
                            return { valid: false, errorName: 'PdfPatternDetected', errorMessage: `Pattern strutturale: ${pattern}` };
                        }
                    }
                }

                // 🔬 Scansione degli stream completi all'interno del blocco corrente
                let pos = 0;
                while (pos < chunkArray.length) {
                    const streamMarkerIdx = lowerRawChunk.indexOf('stream', pos);
                    if (streamMarkerIdx === -1) break;

                    const prevChar = streamMarkerIdx > 0 ? rawChunkText[streamMarkerIdx - 1] : '';
                    const nextChar = streamMarkerIdx + 6 < rawChunkText.length ? rawChunkText[streamMarkerIdx + 6] : '';
                    const isPrevWordChar = /[a-zA-Z0-9_]/.test(prevChar);
                    const exactKeyword = rawChunkText.substring(streamMarkerIdx, streamMarkerIdx + 6) === 'stream';

                    if (!exactKeyword || prevChar === '/' || isPrevWordChar || (nextChar !== '\r' && nextChar !== '\n' && nextChar !== ' ' && nextChar !== '\t' && streamMarkerIdx + 6 < rawChunkText.length)) {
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

                    const streamFiltersIn = readStreamFilters(rawChunkText, streamMarkerIdx);
                    if (streamFiltersIn.undecodable) {
                        if (!isSignedDocument && rawChunkText && detectPadesMarkers(rawChunkText)) {
                            isSignedDocument = true;
                            signatureKind = signatureKind || 'pades';
                        }
                        if (shouldRejectUndecodableStream(isSignedDocument)) {
                            return {
                                valid: false,
                                errorName: isSignedDocument ? 'SignedPdfUndecodable' : 'PdfUndecodableFilter',
                                errorMessage: 'Stream non supportato dalla scansione'
                            };
                        }
                    }

                    if (streamEndCharIdx > streamStartCharIdx) {
                        const streamAbsStart = offset + streamStartCharIdx;
                        const streamReport = await scanPdfStreamStreaming(
                            targetBlob,
                            streamAbsStart,
                            CHUNK_SIZE,
                            MAX_DECOMPRESSED_STREAM_SIZE,
                            configPdfPatterns,
                            streamFiltersIn.chain,
                            abortSignal
                        );

                        if (streamReport.malicious) {
                            return { valid: false, errorName: 'PdfPatternDetected', errorMessage: 'Script attivo rilevato nello stream PDF' };
                        }
                        if (streamReport.malformed) {
                            return { valid: false, errorName: 'PdfInspectionLimit', errorMessage: 'Stream non ispezionabile entro i limiti' };
                        }
                    }

                    pos = endStreamIdx + 9;
                }

                if (nextOffsetOverride !== null) {
                    offset = nextOffsetOverride;
                } else {
                    if (end >= targetBlob.size) break;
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

        return { valid: true };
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
        let isCadesWrapper = false;

        const section = isPdfContext ? pdfConfig : (minMap[mainType] || minMap[subType] || minMap['code'] || universal);
        timingNoiseMs = section?.timingNoiseMs || universal?.timingNoiseMs || 50;

        if (input instanceof Response) {
            if (signal?.aborted || input.bodyUsed) return result;
            originalResponse = input;
            isResponseInput = true;
            // 🛡️ Il body di fetch() è GIÀ decodificato dal browser: ispezioniamo sempre i byte veri
            encoding = null;
            finalContentType = contentType || input.headers.get('Content-Type') || '';
            try {
                blob = await input.clone().blob();
            } catch (e) {
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                return result;
            }
        } else if (input instanceof Blob) {
            if (signal?.aborted) return result;
            isResponseInput = false;
            finalContentType = contentType || input.type || '';
            blob = input.slice(0, input.size, finalContentType);
        } else {
            await injectTimingNoise(startForensicTime, timingNoiseMs);
            return result;
        }

        if (!blob || !(blob instanceof Blob)) {
            await injectTimingNoise(startForensicTime, timingNoiseMs);
            return result;
        }

        mainType = finalContentType.split('/')[0]?.toLowerCase() || '';
        subType = finalContentType.split('/')[1]?.split(';')[0]?.toLowerCase() || '';
        // 🧩 Normalizza i sottotipi MIME "composti" alla chiave usata in minSizeMap ('svg+xml' → 'svg'): prima cadeva su defaultMin (500 B) e scartava gli SVG legittimi piccoli ❌
        if (subType === 'svg+xml') subType = 'svg';

        const isTransformed = encoding !== null && encoding !== undefined && encoding !== '' && encoding.toLowerCase() !== 'identity';

        let minSize = section?.defaultMin || universal.minAbsoluteByte || 64;
        if (section) {
            const tolerance = section.tolerance || universal.tolerance || 0.1;
            const baseMin = section[subType] || section.defaultMin || section.default || universal.minAbsoluteByte || 64;
            minSize = (expectedSize > 0) ? (expectedSize * (1 - tolerance)) : baseMin;
        }
        if (isEncrypted || isTransformed) minSize = universal.minAbsoluteByte || 64;

        if (blob.size < minSize) {
            let pdfMagicOk = false;
            try {
                const probeN = Math.min(8, blob.size);
                if (probeN >= 5) {
                    const head = new Uint8Array(await blob.slice(0, probeN).arrayBuffer());
                    pdfMagicOk = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2D;
                    try { head.fill(0); } catch (_) {}
                }
            } catch (_) { pdfMagicOk = false; }
            if (!pdfMagicOk) {
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                console.warn("⚠️ SW Forensics: Asset scartato per dimensione insufficiente", createCleanError("SizeCheckFailed", "Dimensione inferiore alla soglia minima"));
                return result;
            }
            console.info("ℹ️ SW Forensics: Size sotto soglia CL ma magic %PDF- ok — proseguo forense strutturale");
        }

        let isSvg = false;

        // 🛡️ FASE 1: ANALISI MAGIC NUMBERS, SVG & POLIGLOTTI RASTER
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
            const headCleanForSvg = headerText.replace(/^\uFEFF/, '').trimStart().toLowerCase();
            const looksLikeSvgMarkup = headCleanForSvg.startsWith('<svg') ||
                (headCleanForSvg.startsWith('<?xml') && headCleanForSvg.includes('<svg')) ||
                (headCleanForSvg.startsWith('<!doctype svg'));
            isSvg = subType === 'svg' || subType === 'svg+xml' || finalContentType.toLowerCase().includes('svg') || looksLikeSvgMarkup;
            const isRasterImage = !isSvg && (
                ['image/png', 'image/webp', 'image/jpeg', 'image/avif'].some(t => finalContentType.toLowerCase().includes(t)) ||
                ['png', 'webp', 'jpg', 'jpeg', 'avif'].includes(subType)
            );

            if (isSvg) {
                const svgOk = await validateSvgForensics(blob, activeSection);
                if (!svgOk) {
                    headerText = null;
                    await injectTimingNoise(startForensicTime, timingNoiseMs);
                    console.warn("⚠️ SW Security: Blocco SVG con elementi/handler non sicuri", createCleanError("SvgMalwareDetected", "Tag o evento ostile rilevato nell'SVG"));
                    return result;
                }
            }

            if (isRasterImage) {
                const rasterOk = await validateRasterPolyglot(blob, activeSection);
                if (!rasterOk) {
                    headerText = null;
                    await injectTimingNoise(startForensicTime, timingNoiseMs);
                    console.warn("⚠️ SW Security: Blocco file poliglotta", createCleanError("PolyglotDetected", "Signature di codice eseguibile nei dati immagine"));
                    return result;
                }
            }

            if (signal?.aborted) {
                headerText = null;
                return result;
            }

            const headerValid = validateHeaderMagic(activeSection, headerHex, headerText, finalContentType, isPdfContext, isSvg);
            headerText = null;
            if (!headerValid) {
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                console.warn("⚠️ SW Security: Firma header non valida", createCleanError("HeaderCheckFailed", "Mismatch firma binaria di testa"));
                return result;
            }
        }

        // 🛡️ FASE 2: ANALISI MARCATORI DI CODA
        if (!isEncrypted && !isTransformed) {
            if (signal?.aborted) return result;
            const activeSectionFooter = isPdfContext ? pdfConfig : section;
            const footerCheck = await validateFooterMagic(blob, activeSectionFooter, universal, finalContentType, isPdfContext, isSvg);
            isCadesWrapper = footerCheck.isCadesWrapper;
            if (!footerCheck.valid) {
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                console.warn("⚠️ SW Security: Firma footer fallita", createCleanError("FooterCheckFailed", "Marcatore di chiusura non trovato nella coda del file"));
                return result;
            }
        }

        // 🛡️ FASE 3: ANALISI PROFONDA PDF (STRUTTURA + STREAM MULTI-CHUNK IN STREAMING)
        if (!isEncrypted && !isTransformed && isPdfContext) {
            if (signal?.aborted) return result;
            const pdfReport = await validatePdfStructure(blob, pdfConfig, isCadesWrapper, signal);
            if (!pdfReport.valid) {
                await injectTimingNoise(startForensicTime, timingNoiseMs);
                console.warn(`⚠️ SW Security: ${pdfReport.errorMessage}`, createCleanError(pdfReport.errorName || "PdfSecurityError", pdfReport.errorMessage || "Violazione strutturale PDF"));
                return result;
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
// (l'elenco completo arriva dalla pagina con INIT_DB)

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
    const existing = await matchSealed(cache, cleanKey);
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

        if (!isCore) await cache.delete(cleanKey); // core: la copia resta finché cache.put non la sovrascrive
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

                        // 🛡️ Il payload appena scaricato è SEMPRE in chiaro: forense piena (prima ereditava isEncrypted dalla vecchia copia in cache ❌)
                        const check = await isValidBlob(r, contentType, expectedSize, false, fetchSignal);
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
							finalBlob = await encryptBlob(finalBlob, keyToUse, bunkerAad(cleanKey, newHeaders.get('Content-Type')));
							newHeaders.set('X-PWA-Encrypted', 'true');
							newHeaders.set('X-PWA-AAD', '1');
						} else {
							throw new Error('VAULT_LOCKED_NO_KEY'); // nel Bunker mai file in chiaro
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

// 🔒 Coda sequenziale (Mutex) per serializzare le operazioni critiche sul caveau (PIN, PRF, Lock) ed evitare race condition
let pinOperationQueue = Promise.resolve();
/**
 * 🔒⛓️ Accoda in mutua esclusione (Mutex FIFO) le operazioni sensibili sullo stato del caveau
 * (sblocco PIN/PRF, cambio PIN, registrazione Passkey e blocco istantaneo), garantendo
 * coerenza atomica dei contatori di errore e della Master Key in RAM.
 * @template T
 * @param {() => Promise<T>} task - Funzione asincrona da eseguire in sezione critica.
 * @returns {Promise<T>} Promessa risolta con il risultato del task accodato.
 */
const enqueuePinOperation = (task) => {
    const run = pinOperationQueue.then(() => task());
    pinOperationQueue = run.catch(() => {});
    return run;
};
Object.freeze(enqueuePinOperation);

/**
 * 🛡️🌐 Verifica origine, sorgente client e whitelist del messaggio IPC ricevuto dal frontend.
 * @param {ExtendableMessageEvent} event - Evento di messaggistica intercettato dal Service Worker.
 * @returns {boolean} `true` se il messaggio IPC proviene dalla stessa origine ed è autorizzato.
 */
const isValidIpcEvent = (event) => {
    // 🛃️ ORIGIN GUARD: Blocca origini esplicitamente diverse da self.origin
    if (event.origin && event.origin !== self.origin) return false;

    // 🔍 Controllo coerente sul client mittente (se l'URL è esposto)
    if (event.source && typeof event.source.url === 'string' && event.source.url) {
        try {
            if (new URL(event.source.url).origin !== self.origin) return false;
        } catch (_) {
            return false;
        }
    }

    // 🔍☑️ PAYLOAD VALIDATION: Verifica struttura, tipo e presenza nei comandi autorizzati
    if (!event?.data || typeof event?.data !== 'object' || !CONFIG.ALLOWED_IPC_TYPES.includes(event?.data?.type)) {
        console.warn("⚠️ SW: Errore durante l'elaborazione del messaggio IPC");
        return false;
    }

    return true;
};
Object.freeze(isValidIpcEvent);

// 🛡️ Lista nera di pattern banali o prevedibili rifiutati in fase di impostazione/cambio PIN
const COMMON_WEAK_PATTERNS = Object.freeze([
    "password", "passphrase", "admin", "administrator", "root", "qwerty",
    "azerty", "qwertz", "letmein", "welcome", "changeme", "default",
    "secret", "vault", "caveau", "panzer", "bunker", "1234567890",
    "0987654321", "abcdefgh", "zyxwvuts", "iloveyou", "monkey", "dragon"
]);

/**
 * 🛡️🔢 Valida lunghezza (16–32 byte) e complessità minima del PIN utente, rifiutando
 * sequenze banali (caratteri tutti uguali, progressioni numeriche o alfabetiche consecutive).
 * @param {Uint8Array} pinBytes - Buffer binario contenente i byte UTF-8 del PIN da validare.
 * @returns {string|null} Messaggio di errore descrittivo se debole, oppure `null` se conforme.
 */
const validateNonTrivialPin = (pinBytes) => {
    if (!(pinBytes instanceof Uint8Array) || pinBytes.length < 16 || pinBytes.length > 32) {
        return "Il PIN deve essere compreso tra 16 e 32 caratteri.";
    }

    let text = null;
    try {
        text = new TextDecoder('utf-8', { fatal: false }).decode(pinBytes);
        const chars = Array.from(text);
        const lower = text.toLowerCase();

        // 1️⃣ Caratteri identici o bassa entropia di Shannon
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

        // 2️⃣ Sequenze monotone crescenti o decrescenti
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

        // 3️⃣ Pattern ripetuti completi o a blocchi adiacenti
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

        // 4️⃣ Parole o sequenze banali note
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
Object.freeze(validateNonTrivialPin);

/**
 * 🔒🛑 Gestore IPC `LOCK_VAULT`: blocca immediatamente il caveau rimuovendo la Master Key dalla RAM,
 * invalidando la sessione persistita, abortendo eventuali sync in corso e notificando i client.
 * @returns {Promise<void>}
 */
const handleIpcLockVault = async () => {
    await enqueuePinOperation(async () => {
        // 🧹 Azzeramento chiavi volatili e placeholder in RAM
        encryptionKey = null;
        lastVaultCheck = 0;
        globalPlaceholderBlob = null;
        globalPlaceholderPromise = null;

        // 🛑 Interruzione atomica di eventuali cicli di sincronizzazione attivi
        try {
            if (syncAbortController && typeof syncAbortController.abort === 'function') {
                syncAbortController.abort();
            }
        } catch (_) {}

        // 🗄️ Cancellazione record temporaneo di sessione su IndexedDB
        try {
            await purgeSessionKey();
        } catch (_) {}

        // 📢 Broadcast di blocco a tutte le finestre/client controllati
        try {
            const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
            clientsList.forEach(c => {
                try {
                    c.postMessage({ type: 'VAULT_LOCKED' });
                } catch (_) {}
            });
        } catch (_) {}

        console.info("🔒 SW: Sessione terminata. Master Key e buffer temporanei rimossi dalla RAM.");
    });
};
Object.freeze(handleIpcLockVault);

/**
 * 📡🔐 Gestore IPC `CHECK_VAULT_STATUS`: verifica lo stato operativo del caveau
 * (chiave in RAM, sessione persistita con TTL e configurazione su IndexedDB) e invia
 * `VAULT_STATUS_RESULT` al client mittente.
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcCheckVaultStatus = async (source, requestId) => {
    // 🔑 Offline / primo fetch dopo kill SW: completa SEMPRE il restore (con retry) prima di rispondere.
    // Altrimenti app.js initVaultCheck vede unlocked:false e apre showPinModal anche se la sessione c'è.
    try {
        if (typeof ensureSessionRestored === 'function') {
            await ensureSessionRestored();
        } else if (encryptionKey === null && typeof getStoredKey === 'function') {
            await getStoredKey(null);
        }
    } catch (_) {}

    if (encryptionKey !== null) {
        // ⏳ Verifica che la sessione persistita non sia scaduta prima di confermare lo sblocco
        // ⚠️ Solo null = scaduta/assente. false = errore I/O → non toccare la chiave in RAM.
        try {
            const activeSession = await sessionKeyStore.get();
            if (activeSession === null) {
                encryptionKey = null;
                lastVaultCheck = 0;
                sessionRestorePromise = null;
                try {
                    await sessionKeyStore.clear();
                } catch (_) {}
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
            try { db.close(); } catch (_) {}
        }
    }

    const finalUnlocked = encryptionKey !== null;
    const finalRemainingMs = finalUnlocked ? remainingMs : null;
    const safeMaxIdleMs = (typeof SESSION_TTL_MS === 'number' && Number.isFinite(SESSION_TTL_MS) && SESSION_TTL_MS >= 60000)
        ? SESSION_TTL_MS
        : (10 * 60 * 1000);

    try {
        source?.postMessage({
            type: 'VAULT_STATUS_RESULT',
            requestId,
            unlocked: finalUnlocked,
            configured: isConfigured,
            sessionTtlMs: safeMaxIdleMs,
            maxVaultIdleMs: safeMaxIdleMs,
            remainingMs: finalRemainingMs
        });
    } catch (_) {}
};
Object.freeze(handleIpcCheckVaultStatus);

/**
 * 🔑🔓 Gestore IPC `SUBMIT_PIN`: esegue il setup iniziale del caveau (`mode === 'setup'`)
 * oppure lo sblocco tramite PIN (`mode === 'unlock'`), bonificando i buffer sensibili in RAM.
 * @param {Object} payload - Dati IPC (`pinBuffer`, `mode`).
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcSubmitPin = async (payload, source) => {
    const startPinTime = performance.now(); // ⏱️ Marcatore anti-timing profiling
    const pinArrayBuffer = payload.pinBuffer;
    const mode = payload.mode || 'unlock';

    if (!pinArrayBuffer) {
        source?.postMessage({ type: 'PIN_RESULT', success: false, error: "Buffer PIN non valido" });
        return;
    }
    const pinBytes = new Uint8Array(pinArrayBuffer);

    await enqueuePinOperation(async () => {
        try {
            let key = null;

            if (mode === 'setup') {
                // 🛡️🔒 ANTI-OVERWRITE: impedisce la sovrascrittura di un caveau già inizializzato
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
                    source?.postMessage({ type: 'PIN_RESULT', success: false, error: "Caveau già configurato" });
                    return;
                }

                const pinStrengthError = validateNonTrivialPin(pinBytes);
                if (pinStrengthError) {
                    source?.postMessage({ type: 'PIN_RESULT', success: false, error: pinStrengthError });
                    return;
                }
                encryptionKey = null;

                // 🛠️ Generazione Master Key AES-GCM 256-bit e wrapping tramite PBKDF2
                let db = null;
                let rawBytes = null;
                try {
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
                        store.put(0, "failed_pin_attempts");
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
                // 🔓 UNLOCK: sblocco standard tramite decrittazione chiave avvolta
                const lockMs = await getPinLockMs();
                if (lockMs > 0) {
                    source?.postMessage({ type: 'PIN_RESULT', success: false, locked: true, retryAfterMs: lockMs, error: `Troppi errori. ${pinWaitText(lockMs)}` });
                    return;
                }

                key = await getStoredKey(pinBytes);
            }

            // 🛡️🏴‍☠️ ANTI-PROFILING: uniformazione temporale della risposta
            if (typeof injectTimingNoise === 'function') {
                await injectTimingNoise(startPinTime, 250);
            }

            if (key === "WIPED") {
                source?.postMessage({ type: 'PIN_RESULT', success: false, wiped: true, error: "Tentativi esauriti. Stiva distrutta." });
            } else if (key && key !== false) {
                source?.postMessage({ type: 'PIN_RESULT', success: true });
                // 🧹 TTL Magazzino subito dopo sblocco (catch-up se orologio/TTL superato offline)
                try { maybeCleanUserCache(true); } catch (_) {}
            } else {
                const persistedAttempts = failedPinAttempts;
                const remaining = Math.max(0, PIN_MAX_ATTEMPTS - persistedAttempts);

                if (persistedAttempts >= PIN_MAX_ATTEMPTS) {
                    source?.postMessage({ type: 'PIN_RESULT', success: false, wiped: true, error: "Tentativi esauriti. Stiva distrutta." });
                } else {
                    source?.postMessage({ type: 'PIN_RESULT', success: false, attemptsLeft: remaining, error: `PIN errato. Rimasti ${remaining} tentativi. ${pinWaitText(pinLockDelayMs(persistedAttempts))}` });
                }
            }
        } catch (err) {
            if (typeof injectTimingNoise === 'function') {
                await injectTimingNoise(startPinTime, 250);
            }
            const sterileErr = createCleanError("VaultSetupError", "Fallimento operativo durante la gestione del PIN");
            console.error("❌ SW: Errore critico in SUBMIT_PIN:", sterileErr);
            source?.postMessage({ type: 'PIN_RESULT', success: false, error: "Errore interno di cifratura della stiva" });
        } finally {
            // 🧹 Bonifica garantita dei byte del PIN in RAM
            if (pinBytes) pinBytes.fill(0);
        }
    });
};
Object.freeze(handleIpcSubmitPin);

/**
 * 🔑🔄 Gestore IPC `CHANGE_PIN`: verifica il vecchio PIN, ri-cifra la Master Key con il nuovo PIN
 * (nuovo salt e nuovo IV) e aggiorna la sessione attiva in RAM bonificando ogni buffer temporaneo.
 * @param {Object} payload - Dati IPC (`oldPinBuffer`, `newPinBuffer`).
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcChangePin = async (payload, source) => {
    const oldBuffer = payload.oldPinBuffer;
    const newBuffer = payload.newPinBuffer;
    if (!oldBuffer || !newBuffer) {
        source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: "Buffer PIN non validi" });
        return;
    }

    const oldPinBytes = new Uint8Array(oldBuffer);
    const newPinBytes = new Uint8Array(newBuffer);

    // 🛑 Controllo complessità e lunghezza del nuovo PIN (16–32 caratteri)
    const newPinStrengthError = validateNonTrivialPin(newPinBytes);
    if (newPinStrengthError) {
        oldPinBytes.fill(0);
        newPinBytes.fill(0);
        source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: newPinStrengthError });
        return;
    }

    // 🛑 Impedisce di reimpostare lo stesso PIN attuale
    if (oldPinBytes.length === newPinBytes.length) {
        let identical = true;
        for (let i = 0; i < oldPinBytes.length; i++) {
            if (oldPinBytes[i] !== newPinBytes[i]) { identical = false; break; }
        }
        if (identical) {
            oldPinBytes.fill(0);
            newPinBytes.fill(0);
            source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, error: "Il nuovo PIN deve essere diverso da quello attuale." });
            return;
        }
    }

    let db = null;
    let rawKeyBytes = null;
    let newCiphertext = null;
    let newWrappedKey = null;

    await enqueuePinOperation(async () => {
        try {
            const lockMs = await getPinLockMs();
            if (lockMs > 0) {
                source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: false, errorCategory: 'PIN', locked: true, retryAfterMs: lockMs, error: `Troppi errori. ${pinWaitText(lockMs)}` });
                return;
            }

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

            // 1️⃣ Derivazione KEK del vecchio PIN e decrittazione Master Key grezza
            const oldKek = await deriveKeyFromPinBytes(oldPinBytes, cleanSalt);
            const iv = cleanWrappedKey.subarray(0, 12);
            const ciphertext = cleanWrappedKey.subarray(12);

            try {
                rawKeyBytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, oldKek, ciphertext);
            } catch (_) {
                const attempts = await registerPinFailure(db);
                if (attempts >= PIN_MAX_ATTEMPTS) {
                    throw new Error("PIN_LOCKOUT_WIPED");
                }
                const invalidOldErr = new Error("INVALID_OLD_PIN");
                invalidOldErr.attemptsLeft = Math.max(0, PIN_MAX_ATTEMPTS - attempts);
                throw invalidOldErr;
            }

            // 2️⃣ Derivazione nuova KEK con salt fresco e re-wrapping della Master Key
            const newSalt = crypto.getRandomValues(new Uint8Array(16));
            const newKek = await deriveKeyFromPinBytes(newPinBytes, newSalt);
            const newIv = crypto.getRandomValues(new Uint8Array(12));

            newCiphertext = await crypto.subtle.encrypt(
                { name: "AES-GCM", iv: newIv },
                newKek,
                rawKeyBytes
            );

            newWrappedKey = new Uint8Array(newIv.length + newCiphertext.byteLength);
            newWrappedKey.set(newIv);
            newWrappedKey.set(new Uint8Array(newCiphertext), newIv.length);

            // 3️⃣ Persistenza atomica su IndexedDB e azzeramento contatori tentativi
            await new Promise((res, rej) => {
                const tx = db.transaction("keys", "readwrite");
                const store = tx.objectStore("keys");
                store.put(newWrappedKey, "wrapped_master_key");
                store.put(newSalt, "vault_salt");
                store.put(0, "failed_pin_attempts");
                store.put(0, "failed_prf_attempts");

                tx.oncomplete = () => res();
                tx.onerror = () => rej(tx.error);
                tx.onabort = () => rej(tx.error);
            });

            failedPinAttempts = 0;
            failedPrfAttempts = 0;

            // 4️⃣ Aggiornamento chiave operativa in RAM e sessione
            encryptionKey = await crypto.subtle.importKey(
                "raw",
                rawKeyBytes,
                { name: "AES-GCM", length: 256 },
                false,
                ["encrypt", "decrypt"]
            );
            await sessionKeyStore.set(encryptionKey, SESSION_TTL_MS, rawKeyBytes);

            source?.postMessage({ type: 'CHANGE_PIN_RESULT', success: true });
            console.info("🔑🔄 SW: PIN cambiato con successo !");
        } catch (err) {
            const isWiped = err?.message === "PIN_LOCKOUT_WIPED";
            const isInvalidOld = err?.message === "INVALID_OLD_PIN";
            const isNotConfigured = err?.message === "VAULT_NOT_CONFIGURED";
            const errorMsg = isNotConfigured
                ? "Caveau non configurato."
                : isWiped
                    ? "Troppi tentativi PIN: caveau azzerato."
                    : isInvalidOld
                        ? "Vecchio PIN errato."
                        : "Errore interno durante l'aggiornamento del PIN.";
            console.error(`❌🔑 SW Errore Cambio PIN: ${errorMsg}`);
            source?.postMessage({
                type: 'CHANGE_PIN_RESULT',
                success: false,
                errorCategory: 'PIN',
                wiped: isWiped,
                attemptsLeft: isInvalidOld ? err.attemptsLeft : undefined,
                error: errorMsg
            });
        } finally {
            // 🧹 Bonifica completa di tutti i buffer sensibili allocati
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
};
Object.freeze(handleIpcChangePin);

/**
 * 🔐🧬 Gestore IPC `GET_PRF_CONFIG`: legge la configurazione WebAuthn PRF dal caveau
 * (senza esporre chiavi segrete) e comunica lo stato di abilitazione/blocco al frontend.
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcGetPrfConfig = async (source) => {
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
        const maxPrf = getMaxPrfAttempts();
        const prfLocked = enabled && (await readPrfFailures(db)) >= maxPrf;

        source?.postMessage({
            type: 'PRF_CONFIG_RESULT',
            enabled: enabled && !prfLocked,
            prfLocked,
            credentialId: (enabled && !prfLocked) ? credId : null,
            salt: (enabled && !prfLocked) ? salt : null
        });
    } catch (_) {
        source?.postMessage({
            type: 'PRF_CONFIG_RESULT',
            enabled: false,
            credentialId: null,
            salt: null
        });
    } finally {
        if (db) { try { db.close(); } catch (_) {} }
    }
};
Object.freeze(handleIpcGetPrfConfig);

/**
 * 🧬⚠️ Gestore IPC `REPORT_PRF_FAILURE`: registra in modo non distruttivo un fallimento
 * dell'authenticator Passkey/Biometria lato browser, sospendendo la via biometrica al tetto configurato.
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcReportPrfFailure = async (source) => {
    let db = null;
    try {
        const gate = touchPrfAttemptGate(true);
        if (!gate.allowed) {
            const maxPrf = getMaxPrfAttempts();
            const current = failedPrfAttempts;
            source?.postMessage({
                type: 'PRF_FAILURE_COUNTED',
                prfLocked: current >= maxPrf,
                remaining: Math.max(0, maxPrf - current),
                rateLimited: true,
                waitMs: gate.waitMs
            });
            return;
        }
        db = await openVaultDB();
        const n = await registerPrfFailure(db);
        const maxPrf = getMaxPrfAttempts();
        source?.postMessage({
            type: 'PRF_FAILURE_COUNTED',
            prfLocked: n >= maxPrf,
            remaining: Math.max(0, maxPrf - n)
        });
    } catch (_) {
    } finally {
        if (db) { try { db.close(); } catch (_) {} }
    }
};
Object.freeze(handleIpcReportPrfFailure);

/**
 * 🔓🧬 Gestore IPC `UNLOCK_PRF`: sblocca il caveau derivando la KEK dall'output WebAuthn PRF,
 * verifica la Master Key tramite test canarino e bonifica i buffer temporanei in RAM.
 * @param {Object} payload - Dati IPC (`prfBuffer`).
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcUnlockPrf = async (payload, source) => {
    const startPrfTime = performance.now();
    const prfBuffer = payload.prfBuffer;
    if (!prfBuffer) {
        source?.postMessage({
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
    let prfRejected = false;

    await enqueuePinOperation(async () => {
        try {
            if (prfBytes.byteLength === 0) {
                source?.postMessage({
                    type: 'PRF_UNLOCK_RESULT',
                    success: false,
                    fallbackToPin: true,
                    error: "Buffer PRF vuoto"
                });
                return;
            }

            db = await openVaultDB();

            // 🔒 Biometria sospesa dopo MAX_PRF_ATTEMPTS fallimenti: fallback obbligatorio al PIN
            if ((await readPrfFailures(db)) >= getMaxPrfAttempts()) {
                source?.postMessage({
                    type: 'PRF_UNLOCK_RESULT',
                    success: false,
                    fallbackToPin: true,
                    prfLocked: true,
                    error: "Troppi tentativi con Passkey/Biometria: inserisci il PIN"
                });
                return;
            }

            const prfGate = touchPrfAttemptGate(true);
            if (!prfGate.allowed) {
                source?.postMessage({
                    type: 'PRF_UNLOCK_RESULT',
                    success: false,
                    fallbackToPin: true,
                    rateLimited: true,
                    waitMs: prfGate.waitMs,
                    error: "Troppi tentativi ravvicinati: attendi un momento o usa il PIN"
                });
                return;
            }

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
                source?.postMessage({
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

            try {
                rawMasterBytes = await crypto.subtle.decrypt(
                    { name: "AES-GCM", iv },
                    kek,
                    ciphertext
                );
            } catch (decErr) {
                prfRejected = true;
                throw decErr;
            }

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
            await resetPrfFailures(db);
            // ✅ Accesso riuscito con Passkey: azzera anche gli errori PIN accumulati
            await resetPinFailures(db);

            if (typeof injectTimingNoise === 'function') {
                await injectTimingNoise(startPrfTime, 150);
            }

            source?.postMessage({
                type: 'PRF_UNLOCK_RESULT',
                success: true,
                fallbackToPin: false,
                error: null
            });
            console.info("🔓🧬 SW: Caveau sbloccato tramite WebAuthn PRF.");
            try { maybeCleanUserCache(true); } catch (_) {}
        } catch (_) {
            if (typeof injectTimingNoise === 'function') {
                await injectTimingNoise(startPrfTime, 150);
            }
            const maxPrf = getMaxPrfAttempts();
            let prfLockedNow = false;
            let prfAttemptsLeft;
            if (prfRejected) {
                const n = await registerPrfFailure(db);
                prfLockedNow = n >= maxPrf;
                prfAttemptsLeft = Math.max(0, maxPrf - n);
            }
            source?.postMessage({
                type: 'PRF_UNLOCK_RESULT',
                success: false,
                errorCategory: 'PRF',
                fallbackToPin: true,
                prfLocked: prfLockedNow,
                prfAttemptsLeft,
                error: prfLockedNow
                    ? "Troppi tentativi con Passkey/Biometria: inserisci il PIN"
                    : prfRejected
                        ? "Verifica Passkey/Biometria non riuscita, riprova o inserisci il PIN"
                        : "Errore tecnico PRF, fallback al PIN"
            });
        } finally {
            if (rawMasterBytes) {
                try { new Uint8Array(rawMasterBytes).fill(0); } catch (_) {}
            }
            try { prfBytes.fill(0); } catch (_) {}
            if (db) { try { db.close(); } catch (_) {} }
        }
    });
};
Object.freeze(handleIpcUnlockPrf);

/**
 * 🔐📝 Gestore IPC `REGISTER_PRF`: verifica il PIN dell'operatore, avvolge la Master Key
 * con la chiave derivata da WebAuthn PRF e salva la credenziale su IndexedDB.
 * @param {Object} payload - Dati IPC (`credentialIdBuffer`, `prfSaltBuffer`, `prfBuffer`, `pinBuffer`).
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const handleIpcRegisterPrf = async (payload, source) => {
    const startRegTime = performance.now();
    const credBuffer = payload.credentialIdBuffer;
    const saltBuffer = payload.prfSaltBuffer;
    const prfBuffer = payload.prfBuffer;
    const pinBuffer = payload.pinBuffer;

    if (!credBuffer || !saltBuffer || !prfBuffer || !pinBuffer) {
        source?.postMessage({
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

    await enqueuePinOperation(async () => {
        try {
            if (credIdBytes.byteLength === 0 || prfSaltBytes.byteLength === 0 || prfBytes.byteLength === 0 || pinBytes.byteLength === 0) {
                source?.postMessage({
                    type: 'PRF_REGISTER_RESULT',
                    success: false,
                    error: "Buffer PRF o PIN vuoti"
                });
                return;
            }

            const lockMs = await getPinLockMs();
            if (lockMs > 0) {
                source?.postMessage({ type: 'PRF_REGISTER_RESULT', success: false, errorCategory: 'PIN', locked: true, retryAfterMs: lockMs, error: `Troppi errori. ${pinWaitText(lockMs)}` });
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
                source?.postMessage({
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

            try {
                rawMasterBytes = await crypto.subtle.decrypt(
                    { name: "AES-GCM", iv },
                    pinKek,
                    ciphertext
                );
            } catch (_) {
                const pinAttempts = await registerPinFailure(db);
                const pinErr = new Error(pinAttempts >= PIN_MAX_ATTEMPTS ? "PIN_LOCKOUT_WIPED" : "INVALID_PIN_FOR_PRF");
                pinErr.attemptsLeft = Math.max(0, PIN_MAX_ATTEMPTS - pinAttempts);
                throw pinErr;
            }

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
                    store.put(0, "failed_prf_attempts");
                    store.put(0, "failed_pin_attempts"); // ✅ PIN corretto: contatore azzerato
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

            source?.postMessage({
                type: 'PRF_REGISTER_RESULT',
                success: true
            });
            failedPrfAttempts = 0;
            failedPinAttempts = 0;
            console.info("🔐✅ SW: Credenziale WebAuthn PRF associata al caveau.");
        } catch (err) {
            if (typeof injectTimingNoise === 'function') {
                await injectTimingNoise(startRegTime, 200);
            }
            const isPinWiped = err?.message === "PIN_LOCKOUT_WIPED";
            const isInvalidPin = err?.message === "INVALID_PIN_FOR_PRF";
            const isPinError = isPinWiped || isInvalidPin;
            source?.postMessage({
                type: 'PRF_REGISTER_RESULT',
                success: false,
                errorCategory: isPinError ? 'PIN' : 'PRF',
                wiped: isPinWiped,
                attemptsLeft: isInvalidPin ? err.attemptsLeft : undefined,
                error: isPinWiped
                    ? "Troppi tentativi PIN: caveau azzerato."
                    : isInvalidPin
                        ? "PIN errato: impossibile autorizzare la registrazione Passkey."
                        : "Impossibile associare la credenziale PRF (verifica supporto authenticator)"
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
    });
};
Object.freeze(handleIpcRegisterPrf);

/**
 * 🧠🧬 Scansione ricorsiva polimorfa del database/manifesto JSON per individuare e agganciare
 * asset correlati tramite sonda HEAD con protezione anti-DoS (limite nodi, profondità 12 e yielding CPU).
 * @param {Object} obj - Nodo o sotto-albero JSON da sottoporre a ispezione.
 * @param {Set<string>} scanSet - Insieme deduplicato degli URL agganciati dalla scansione.
 * @param {string[]} manifestList - Elenco degli URL già raccolti dal manifest principale.
 * @param {Set<string>} knownDirs - Directory note configurate in `CONFIG.mappingLogic.contexts`.
 * @param {number} startNetworkTime - Timestamp iniziale per anti-timing profiling.
 * @param {string} [currentCtx='base'] - Contesto logico corrente per risoluzione directory.
 * @param {string} [parentKey=''] - Chiave del nodo genitore per attivazione regole speciali.
 * @param {number} [depth=0] - Profondità corrente di ricorsione.
 * @param {{ count: number }} [nodeState={ count: 0 }] - Contatore atomico dei nodi visitati.
 * @returns {Promise<void>}
 */
const runUniversalAssetScanner = async (
    obj,
    scanSet,
    manifestList,
    knownDirs,
    startNetworkTime,
    currentCtx = 'base',
    parentKey = '',
    depth = 0,
    nodeState = { count: 0 }
) => {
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
        // 🪨️ HARDENING 3: Micro-pausa ogni 250 nodi per cedere turno all'Event Loop
        if (nodeState.count % 250 === 0) {
            await sleep(10);
        }

        if (typeof val === 'object' && val !== null) {
            let nextCtx = currentCtx;
            if (parentKey === 'pdf' && (key === 'it' || key === 'en')) nextCtx = `docs_${key}`;
            else if (CONFIG?.mappingLogic?.contexts && CONFIG.mappingLogic.contexts[key]) nextCtx = key;
            await runUniversalAssetScanner(val, scanSet, manifestList, knownDirs, startNetworkTime, nextCtx, key, depth + 1, nodeState);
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
                } catch (_) {
                    await injectTimingNoise(startNetworkTime, 45);
                }
            }));
        }
    }
};
Object.freeze(runUniversalAssetScanner);

/**
 * 🔄📥 Gestore IPC `INIT_DB`: orchestra l'intero ciclo di sincronizzazione intelligente
 * (controllo patch/major update remoto, download asset core, estrazione manifest,
 * scansione ricorsiva asset collegati, download parallelo profilato e pulizia cache obsoleta).
 * @param {Object} payload - Dati IPC (`overrideCoreAssets`, `version`, `data`).
 * @returns {Promise<void>}
 */
const handleIpcInitDb = async (payload) => {
    const customCoreAssets = payload.overrideCoreAssets;

    // ✅ Validazione preventiva del limite massimo di asset core
    if (customCoreAssets && Array.isArray(customCoreAssets) && customCoreAssets.length > (CONFIG.MAX_ALLOWED_ASSETS || 500)) {
        console.error("🚫⚠️ SW: CORE_ASSETS_LIMIT_EXCEEDED");
        (await self.clients.matchAll()).forEach(c => c.postMessage({ type: 'SYNC_RETRY' }));
        return;
    }

    const mySyncId = ++activeSyncId;
    if (isSyncing || syncAbortController) {
        try {
            if (syncAbortController) {
                syncAbortController.abort();
                console.info("🚫⚠️ PWA: Abort old Process...");
            }
        } catch (_) {}
    }

    const localController = new AbortController();
    const combinedSignal = globalAbortController?.signal
        ? AbortSignal.any([globalAbortController.signal, localController.signal])
        : localController.signal;
    const localSyncController = {
        signal: combinedSignal,
        abort: () => localController.abort()
    };
    syncAbortController = localSyncController;

    isSyncing = true;
    const currentVersion = payload.version;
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

    try {
        if (payload && payload.uiTheme && typeof applyUiTheme === 'function') applyUiTheme(payload.uiTheme);
        if (payload && typeof payload.defPlaceHolderLogo === 'string' && typeof applyUiTheme === 'function') {
            applyUiTheme({ defPlaceHolderLogo: payload.defPlaceHolderLogo });
        }
    } catch (_) {}

    const startNetworkTime = performance.now();
    let vaultLockedAbort = false;
    let hasActuallyChanged = false;
    let realServerVersion = currentVersion;
    const clients = await self.clients.matchAll();

    /**
     * 📢📡 Trasmette un messaggio di telemetria IPC (`SYNC_START`, `SYNC_PROGRESS`, `SYNC_END`, `SYNC_RETRY`)
     * a tutti i client controllati dal Service Worker.
     * @param {Object} msg - Payload IPC da inviare alle finestre attive.
     * @returns {void}
     */
    const broadcast = (msg) => clients.forEach(c => {
        try { c.postMessage(msg); } catch (_) {}
    });

    // 🔑 Acquisisce il riferimento alla chiave attiva all'avvio del sync
    const vaultReadyAtStart = await verifyVaultIntegrity();
    let syncEncryptionKey = (vaultReadyAtStart && encryptionKey) ? encryptionKey : null;

    /**
     * 🧹🔑 Azzera immediatamente il riferimento locale alla chiave AES-GCM dedicata al sync.
     * @returns {void}
     */
    const clearSyncKey = () => {
        syncEncryptionKey = null;
    };

    let uniqueList = [];
    let List_File_Download = 0;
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
                } catch (_) {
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
                    if (res.status === 'fulfilled' && res.value === "DOWNLOADED") {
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
            const structured = payload.data;

            if (!structured) {
                throw new Error("MANIFEST_DATA_MISSING");
            }

            if (structured.assets && Array.isArray(structured.assets)) {
                if (structured.assets.length > (CONFIG.MAX_ALLOWED_ASSETS || 500)) {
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
            } else if (Array.isArray(structured)) {
                if (structured.length > (CONFIG.MAX_ALLOWED_ASSETS || 500)) {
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

        const db = payload.data;
        const scanSet = new Set();
        const knownDirs = new Set(Object.values(CONFIG.mappingLogic.contexts).map(c => c.path));

        console.info("️🧠🧬 SW: Avvio Universal Scanner...");
        await runUniversalAssetScanner(db, scanSet, manifestList, knownDirs, startNetworkTime);
        console.info(`🎯🏁 SW: Analisi terminata. Asset extra trovati: ${scanSet.size}`);

        const fullWorkSet = new Set([...manifestList, ...Array.from(scanSet)]);
        const coreNormalized = activeCoreAssets;
        console.info(`⛓️ SW: Unificazione completata. Risorse totali da elaborare: ${fullWorkSet.size}`);

        uniqueList = Array.from(fullWorkSet).filter(url => {
            const norm = normalize(url);

            if (coreNormalized.includes(norm) || norm === '/' || norm === CONFIG.ROOT) {
                return false;
            }

            const cleanPathWithoutQuery = norm.split('?')[0].split('#')[0];
            const lastSegment = cleanPathWithoutQuery.split('/').pop();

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
        const Ccheckonline = await checkRealOnline('sync');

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

        // 🧹 Purga selettiva degli asset non più presenti nel manifest/scansione
        const expectedPaths = new Set([...coreNormalized, normalize(CONFIG.ROOT), ...uniqueList]);
        const allCachedRequests = await cache.keys();
        for (const request of allCachedRequests) {
            const cleanPathInCache = normalize(new URL(request.url).pathname);
            if (!expectedPaths.has(cleanPathInCache)) {
                await cache.delete(request);
            }
        }

    } catch (err) {
        clearSyncKey();
        await injectTimingNoise(startNetworkTime, 50);
        if (syncAbortController) syncAbortController.abort();

        const errorMessage = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
        if (errorMessage.includes('VAULT_LOCKED_NO_KEY') || errorMessage.includes('VAULT')) {
            vaultLockedAbort = true;
            if (syncAbortController) syncAbortController.abort();
        }
        const isIntegritaError = errorMessage.includes('Integrità');

        if (isIntegritaError) {
            console.error("🚨 SW: Errore di Integrità critico rilevato su un asset.", createCleanError("SyncError", "Errore di Integrità rilevato su un asset"));
        } else {
            console.warn("🔄⚠️ SW: Errore Sync", createCleanError("SyncError", "Errore operativo durante il Sync"));
        }
    } finally {
        clearSyncKey();
        const isCurrentSync = (mySyncId === activeSyncId);
        console.info(`✅ SW: SYNC Completata. Total file Download: ${completed} - Exclud(IsBunker): ${completed_ok}`);
        if (isCurrentSync) {
            isNewInstallation = false;
            isSyncing = false;
        }
        if (localSyncController.signal.aborted || vaultLockedAbort || !isCurrentSync) {
            if (isCurrentSync && syncAbortController === localSyncController) {
                syncAbortController = null;
            }
            broadcast({ type: 'SYNC_RETRY' });
            return;
        }
        if (syncAbortController === localSyncController) {
            syncAbortController = null;
        }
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
Object.freeze(handleIpcInitDb);

/**
 * 🗃️🔐 Cifratura / decifratura dei record applicativi (pratiche di sopralluogo e allegati)
 * con la Master Key del caveau (AES-GCM 256). La chiave non lascia mai il Service Worker.
 * L'identificativo del record è usato come AAD: un blocco cifrato non può essere spostato
 * su un altro record. A caveau chiuso la richiesta è rifiutata con `VAULT_LOCKED`.
 */
const handleIpcRecord = async (mode, payload, source) => {
    const { requestId, recordKey, buffer, iv } = payload;
    const reply = (body, transfer) => source?.postMessage({ type: 'RECORD_RESULT', requestId, ...body }, transfer || []);
    try {
        if (typeof requestId !== 'string' || typeof recordKey !== 'string' || recordKey.length > 120 ||
            !(buffer instanceof ArrayBuffer) || buffer.byteLength > 80 * 1024 * 1024) {
            reply({ success: false, error: 'BAD_REQUEST' });
            return;
        }
        if (!(await ensureUnlockedOrRestoreSession())) {
            reply({ success: false, error: 'VAULT_LOCKED' });
            return;
        }
        const additionalData = new TextEncoder().encode('sopralluoghi:v1:' + recordKey);
        if (mode === 'seal') {
            const newIv = crypto.getRandomValues(new Uint8Array(12));
            const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: newIv, additionalData }, encryptionKey, buffer);
            new Uint8Array(buffer).fill(0);
            reply({ success: true, buffer: out, iv: newIv }, [out]);
        } else {
            const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv), additionalData }, encryptionKey, buffer);
            reply({ success: true, buffer: out }, [out]);
        }
    } catch (_) {
        reply({ success: false, error: mode === 'seal' ? 'SEAL_FAILED' : 'OPEN_FAILED' });
    }
};
Object.freeze(handleIpcRecord);

/**
 * 📡🔀 Router centrale dei comandi IPC: smista ciascun messaggio validato al relativo
 * handler modulare isolato.
 * @param {Object} eventDataSnapshot - Snapshot immutabile del payload IPC ricevuto.
 * @param {Client|MessagePort|ServiceWorker|null} source - Client mittente della richiesta IPC.
 * @returns {Promise<void>}
 */
const dispatchIpcCommand = async (eventDataSnapshot, source) => {
    switch (eventDataSnapshot.type) {
        case 'LOCK_VAULT':
            try { await smartUpload.arm(); } catch (_) {} // lasciapassare pronto prima del blocco
            await handleIpcLockVault();
            return;
        case 'CHECK_VAULT_STATUS':
            await handleIpcCheckVaultStatus(source, eventDataSnapshot.requestId);
            return;
        case 'SUBMIT_PIN':
            await handleIpcSubmitPin(eventDataSnapshot, source);
            return;
        case 'CHANGE_PIN':
            await handleIpcChangePin(eventDataSnapshot, source);
            return;
        case 'GET_PRF_CONFIG':
            await handleIpcGetPrfConfig(source);
            return;
        case 'REPORT_PRF_FAILURE':
            await handleIpcReportPrfFailure(source);
            return;
        case 'UNLOCK_PRF':
            await handleIpcUnlockPrf(eventDataSnapshot, source);
            return;
        case 'REGISTER_PRF':
            await handleIpcRegisterPrf(eventDataSnapshot, source);
            return;
        case 'INIT_DB':
            await handleIpcInitDb(eventDataSnapshot);
            return;
        case 'SEAL_RECORD':
            await handleIpcRecord('seal', eventDataSnapshot, source);
            return;
        case 'OPEN_RECORD':
            await handleIpcRecord('open', eventDataSnapshot, source);
            return;
        case 'SET_UI_THEME':
            try {
                if (typeof applyUiTheme === 'function') {
                    applyUiTheme(eventDataSnapshot && (eventDataSnapshot.uiTheme || eventDataSnapshot.theme || eventDataSnapshot));
                }
            } catch (_) {}
            return;
        default:
            console.warn("⚠️ SW: Comando IPC non riconosciuto");
    }
};
Object.freeze(dispatchIpcCommand);

/**
 * 📤 SMART UPLOAD (Capitolo 7): coda cifrata, jitter, bonifica buffer e invio con conferma.
 * La coda sta in un IndexedDB dedicato ('PANZER_Outbox'), non in Cache Storage: la purga di INIT_DB
 * e il cambio di versione delle cache non cancellano i verbali non ancora inviati.
 * Formato in chiaro di ogni record: [4 byte lunghezza meta][meta JSON {"dati":…}][corpo]
 */
const smartUpload = (() => {
    const cfg = CONFIG.outbox;
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const aad = (id) => enc.encode('outbox:v1:' + id);
    const wipe = (b) => { try { if (b) new Uint8Array(b.buffer || b).fill(0); } catch (_) {} };

    // Una transazione per operazione; `op` restituisce la richiesta di cui serve il risultato
    // 'q' = indice degli invii, 'c' = blocchi cifrati, 'k' = chiave della sola coda
    const store = async (mode, op, name = 'q') => {
        const db = await new Promise((res, rej) => {
            const r = indexedDB.open('PANZER_Outbox', 2);
            r.onupgradeneeded = () => {
                for (const n of ['q', 'c', 'k']) {
                    if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' });
                }
            };
            r.onsuccess = () => res(r.result);
            r.onerror = () => rej(r.error);
        });
        try {
            return await new Promise((res, rej) => {
                const tx = db.transaction(name, mode);
                const req = op(tx.objectStore(name));
                tx.oncomplete = () => res(req.result);
                tx.onerror = tx.onabort = () => rej(tx.error);
            });
        } finally {
            db.close();
        }
    };

    // Tocca il record solo se nel frattempo l'app non lo ha sostituito (stesso id, contenuto nuovo)
    const settle = async (item, apply) => {
        let same = false;
        await store('readwrite', (s) => {
            const req = s.get(item.id);
            req.onsuccess = () => { if (req.result && req.result.rev === item.rev) { same = true; apply(s); } };
            return req;
        });
        return same;
    };

    const broadcast = async (msg) => {
        const list = await self.clients.matchAll({ type: 'window' });
        list.forEach((c) => c.postMessage(msg));
    };

    // 🔑 Chiave della coda: AES-GCM non esportabile, distinta dalla Master Key. Resta in IndexedDB
    // finché ci sono invii, così la coda parte anche a caveau chiuso e dopo il riavvio del worker.
    let keyPromise = null;
    const queueKey = () => {
        if (!keyPromise) {
            keyPromise = (async () => {
                const saved = await store('readonly', (s) => s.get('queue'), 'k');
                if (saved) return saved.key;
                const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
                await store('readwrite', (s) => s.put({ id: 'queue', key }), 'k');
                return key;
            })().catch((e) => { keyPromise = null; throw e; });
        }
        return keyPromise;
    };

    const partAad = (id, rev, i, parts) => enc.encode(`outbox:v2:${id}:${rev}:${i}:${parts}`);
    const writing = new Set(); // rev in fase di scrittura: non sono blocchi orfani

    const dropParts = async (rev, parts) => {
        for (let i = 0; i < parts; i++) await store('readwrite', (s) => s.delete(`${rev}:${i}`), 'c');
    };

    // Cifra un blocco per volta: un file da 1 GB non viene mai caricato intero in RAM
    const saveItem = async (id, whole, parts, partSize) => {
        const rev = crypto.randomUUID();
        const key = await queueKey();
        writing.add(rev);
        try {
            for (let i = 0; i < parts; i++) {
                let plain = null;
                try {
                    plain = new Uint8Array(await whole.slice(i * partSize, (i + 1) * partSize).arrayBuffer());
                    const iv = crypto.getRandomValues(new Uint8Array(12));
                    const data = await crypto.subtle.encrypt(
                        { name: 'AES-GCM', iv, additionalData: partAad(id, rev, i, parts) }, key, plain);
                    await store('readwrite', (s) => s.put({ id: `${rev}:${i}`, iv, data }), 'c');
                } finally {
                    wipe(plain);
                }
            }
            const old = await store('readonly', (s) => s.get(id));
            await store('readwrite', (s) => s.put({ id, rev, v: 2, parts, next: 0, ts: Date.now(), attempts: 0, lastStatus: null }));
            if (old?.v === 2) await dropParts(old.rev, old.parts);
        } catch (e) {
            await dropParts(rev, parts).catch(() => {});
            throw e;
        } finally {
            writing.delete(rev);
        }
    };

    // Record della versione precedente (cifrati con la Master Key): convertiti al primo sblocco
    const arm = async () => {
        const items = await store('readonly', (s) => s.getAll());
        const legacy = items.filter((x) => x.v !== 2);
        if (!legacy.length || !(await ensureUnlockedOrRestoreSession())) return;
        for (const item of legacy) {
            let plain = null;
            try {
                plain = new Uint8Array(await crypto.subtle.decrypt(
                    { name: 'AES-GCM', iv: item.iv, additionalData: aad(item.id) }, encryptionKey, item.data));
                await saveItem(item.id, new Blob([plain]), 1, plain.byteLength);
            } catch (_) {
                // resta com'è, si riprova al prossimo sblocco
            } finally {
                wipe(plain);
            }
        }
    };

    // Bonifica d'emergenza: via chiave e coda
    const forget = () => {
        keyPromise = null;
        return Promise.all(['k', 'q', 'c'].map((n) => store('readwrite', (s) => s.clear(), n))).catch(() => {});
    };

    const enqueue = async ({ id, buffer, blob, contentType, headers }) => {
        try {
            const body = blob instanceof Blob ? blob : (buffer instanceof ArrayBuffer ? buffer : null);
            const size = body instanceof Blob ? body.size : body?.byteLength;
            if (typeof id !== 'string' || !id || id.length > 120 || !body ||
                size > (cfg.handshake ? cfg.maxBytes : cfg.singleBytes)) {
                throw new Error('BAD_REQUEST');
            }
            if (!(await ensureUnlockedOrRestoreSession())) throw new Error('VAULT_LOCKED');
            const m = enc.encode(JSON.stringify({ dati: { contentType: contentType || 'application/json', headers: headers || {} } }));
            const len = new Uint8Array(4);
            new DataView(len.buffer).setUint32(0, m.length, false);
            const whole = new Blob([len, m, body]);
            const partSize = size <= cfg.singleBytes ? whole.size : cfg.chunkBytes;
            await saveItem(id, whole, Math.ceil(whole.size / partSize), partSize);
        } finally {
            wipe(buffer);
        }
    };

    // Il tempo massimo cresce con il blocco (soglia: 64 KB/s)
    const timeout = (bytes = 0) => AbortSignal.timeout(
        Math.max(getNetworkProfile(self.navigator).timeout, Math.ceil(bytes / 65536)) * 1000);

    const sendPlain = (id, meta, body) => {
        const headers = new Headers(meta.headers);
        headers.set('Content-Type', meta.contentType);
        headers.set('X-PWA-Upload-Id', encodeURIComponent(id));
        return fetch(BASE_PATH + cfg.endpoint, { method: 'POST', cache: 'no-store', headers, body, signal: timeout(body.byteLength) });
    };

    // 🤝 Capitolo 7, sez. 5: chiave effimera e token monouso, ricifratura, conferma esplicita del gateway
    const sendSecure = async (id, plain, part = null) => {
        const uploadId = encodeURIComponent(id);
        const hs = await fetch(BASE_PATH + cfg.handshakeUrl, {
            method: 'POST', cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: timeout()
        });
        if (!hs.ok) return hs;
        const token = hs.headers.get('X-Session-Token') || '';
        const { sessionKeyRaw } = await hs.json();
        if (!/^[0-9a-f]{32}$/.test(token) || !/^[0-9a-f]{64}$/.test(sessionKeyRaw || '')) {
            throw new Error('BAD_HANDSHAKE');
        }
        let raw = null;
        let packed = null;
        try {
            raw = new Uint8Array(sessionKeyRaw.match(/.{2}/g).map((h) => parseInt(h, 16)));
            const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt']);
            wipe(raw);
            const iv = crypto.getRandomValues(new Uint8Array(12));
            // L'ID dell'invio è legato al tag GCM: se viene alterato in transito il server rifiuta
            const out = await crypto.subtle.encrypt(
                { name: 'AES-GCM', iv, additionalData: enc.encode(part
                    ? `${uploadId}|${part.rev}|${part.i}|${part.parts}` : uploadId) }, key, plain);
            packed = new Uint8Array(12 + out.byteLength);
            packed.set(iv);
            packed.set(new Uint8Array(out), 12);
            await waitTillIdle(50);
            const res = await fetch(BASE_PATH + cfg.secureUrl, {
                method: 'POST',
                cache: 'no-store',
                credentials: 'same-origin',
                redirect: 'error',
                headers: {
                    'Content-Type': 'application/octet-stream',
                    'X-PWA-Transfer-Token': token,
                    'X-PWA-Upload-Id': uploadId,
                    ...(part && {
                        'X-PWA-Rev': part.rev,
                        'X-PWA-Chunk-Index': String(part.i),
                        'X-PWA-Chunk-Total': String(part.parts)
                    })
                },
                body: packed,
                signal: timeout(packed.byteLength)
            });
            // Un 200 senza ricevuta del gateway non autorizza la cancellazione del record
            if (res.ok && res.headers.get('X-PWA-Ack') !== (part ? `${uploadId}:${part.i}` : uploadId)) return new Response(null, { status: 502 });
            return res;
        } finally {
            wipe(raw);
            wipe(packed);
        }
    };

    const sendOne = async (item) => {
        if (item.v !== 2) return false; // record vecchio: attende lo sblocco (arm)
        let status = 0;
        let next = item.next;
        try {
            const key = await queueKey();
            for (let i = next; i < item.parts; i++) {
                let plain = null;
                try {
                    const c = await store('readonly', (s) => s.get(`${item.rev}:${i}`), 'c');
                    if (!c) return false; // sostituito nel frattempo
                    plain = new Uint8Array(await crypto.subtle.decrypt(
                        { name: 'AES-GCM', iv: c.iv, additionalData: partAad(item.id, item.rev, i, item.parts) }, key, c.data));

                    // Jitter: 250-600 ms casuali, come relayEnteRequest
                    await sleep(250 + (crypto.getRandomValues(new Uint16Array(1))[0] % 351));

                    let res;
                    if (cfg.handshake) {
                        res = await sendSecure(item.id, plain, item.parts > 1 ? { rev: item.rev, i, parts: item.parts } : null);
                    } else {
                        const len = new DataView(plain.buffer).getUint32(0, false);
                        const meta = JSON.parse(dec.decode(plain.subarray(4, 4 + len))).dati;
                        res = await sendPlain(item.id, meta, plain.subarray(4 + len));
                    }
                    status = res.status;
                    // Si avanza solo con conferma vera: un redirect (es. pagina di login) non vale
                    if (!res.ok || res.redirected) break;
                } finally {
                    wipe(plain);
                }
                next = i + 1;
                if (next === item.parts) {
                    if (await settle(item, (s) => s.delete(item.id))) await dropParts(item.rev, item.parts);
                    return true;
                }
                if (!(await settle(item, (s) => s.put({ ...item, next, attempts: 0, lastStatus: status })))) return false;
                await broadcast({ type: 'UPLOAD_PROGRESS', id: item.id, chunk: next, chunks: item.parts });
            }
        } catch (_) {
            // rete, timeout o decifratura: il record resta in coda
        }
        // 409 = il gateway non ha più i blocchi precedenti: si riparte da zero
        await settle(item, (s) => s.put({ ...item, next: status === 409 ? 0 : next, attempts: item.attempts + 1, lastStatus: status }));
        return false;
    };

    // ⏱️ Finché resta qualcosa: timer (vale solo a worker vivo) + Periodic Sync dove disponibile
    let retryTimer = null;
    const scheduleRetry = async () => {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(() => flush().catch(() => {}), cfg.retryMs);
        try { await self.registration.sync?.register(cfg.syncTag); } catch (_) {}
        try { await self.registration.periodicSync?.register(cfg.syncTag, { minInterval: cfg.retryMs }); } catch (_) {}
    };

    let running = null;
    const flush = () => {
        if (running) return running;
        running = (async () => {
            await arm();
            // Prima i record con meno tentativi: uno sempre rifiutato non blocca gli altri
            const all = await store('readonly', (s) => s.getAll());
            const queue = [...all].sort((a, b) => a.attempts - b.attempts || a.ts - b.ts);
            let sent = 0;
            if (queue.length && (await checkRealOnline('fetch'))) {
                for (let i = 0; i < queue.length;) {
                    const big = queue[i].parts > 1; // i file grandi vanno uno alla volta
                    const chunk = big ? [queue[i]]
                        : queue.slice(i, i + getNetworkProfile(self.navigator).limit).filter((x) => !(x.parts > 1));
                    i += chunk.length;
                    const results = await Promise.all(chunk.map(sendOne));
                    sent += results.filter(Boolean).length;
                    await broadcast({ type: 'UPLOAD_PROGRESS', sent, total: queue.length });
                    if (!results.some(Boolean)) break; // server o rete giù: si riprova dopo
                    await waitTillIdle(50);
                }
            }
            const left = await store('readonly', (s) => s.getAll());
            // Blocchi orfani (worker chiuso a metà di un accodamento)
            const live = new Set([...left.map((x) => x.rev), ...writing]);
            const keys = await store('readonly', (s) => s.getAllKeys(), 'c');
            for (const k of keys) {
                const rev = k.split(':')[0];
                if (!live.has(rev) && !writing.has(rev)) {
                    const fresh = await store('readonly', (s) => s.getAll());
                    if (!fresh.some((x) => x.rev === rev)) await store('readwrite', (s) => s.delete(k), 'c');
                }
            }
            if (left.length) await scheduleRetry();
            else clearTimeout(retryTimer);
            return { sent, pending: left.length };
        })().finally(() => { running = null; });
        return running;
    };

    // Un invio già in corso non vede i record arrivati dopo: si aspetta e si ripassa
    const flushFresh = async () => {
        if (running) await running.catch(() => {});
        return flush();
    };

    const handle = async (data, source) => {
        const reply = (body) => source?.postMessage({ type: 'OUTBOX_RESULT', requestId: data.requestId, ...body });
        try {
            if (data.type === 'OUTBOX_ENQUEUE') {
                await enqueue(data);
                reply({ success: true, queued: true });
                try { await self.registration.sync?.register(cfg.syncTag); } catch (_) {}
                await flushFresh();
            } else if (data.type === 'OUTBOX_FLUSH') {
                reply({ success: true, ...(await flushFresh()) });
            } else {
                const all = await store('readonly', (s) => s.getAll());
                reply({ success: true, items: all.map(({ id, ts, attempts, lastStatus }) => ({ id, ts, attempts, lastStatus })) });
            }
        } catch (e) {
            reply({ success: false, error: String(e?.message || e) });
        }
    };

    return Object.freeze({ handle, flush, flushFresh, arm, forget });
})();

self.addEventListener('periodicsync', (event) => {
    if (event.tag === CONFIG.outbox.syncTag) event.waitUntil(smartUpload.flushFresh());
});

// 🔁 Background Sync (dove il browser lo supporta): se restano record, il browser riprova
self.addEventListener('sync', (event) => {
    if (event.tag !== CONFIG.outbox.syncTag) return;
    event.waitUntil(smartUpload.flushFresh().then(({ pending }) => {
        if (pending) throw new Error('OUTBOX_PENDING');
    }));
});

/**
 * 🧾 Schema dei messaggi IPC: controlla i campi letti dagli handler (i campi extra sono ignorati).
 */
const validateIpcSchema = (d) => {
    const none = (v) => v === undefined || v === null;
    const opt = (v, test) => none(v) || test(v);
    const str = (v) => typeof v === 'string';
    const obj = (v) => typeof v === 'object' && v !== null;
    const bin = (v, max) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) && v.byteLength <= max;
    const pin = (v) => bin(v, 1024);
    const reqId = opt(d.requestId, (v) => (str(v) && v.length <= 128) || Number.isFinite(v));
    if (!reqId) return false;
    switch (d.type) {
        case 'SUBMIT_PIN': return pin(d.pinBuffer) && opt(d.mode, (v) => ['', 'unlock', 'setup'].includes(v));
        case 'CHANGE_PIN': return pin(d.oldPinBuffer) && pin(d.newPinBuffer);
        case 'UNLOCK_PRF': return bin(d.prfBuffer, 1024);
        case 'REGISTER_PRF': return bin(d.credentialIdBuffer, 4096) && bin(d.prfSaltBuffer, 1024) &&
            bin(d.prfBuffer, 1024) && pin(d.pinBuffer);
        case 'INIT_DB': return opt(d.overrideCoreAssets, (v) => Array.isArray(v) && v.every(str)) &&
            opt(d.version, (v) => str(v) || Number.isFinite(v)) && opt(d.data, obj) &&
            opt(d.uiTheme, obj) && opt(d.defPlaceHolderLogo, str);
        case 'SET_UI_THEME': return opt(d.uiTheme, obj) && opt(d.theme, obj);
        case 'SEAL_RECORD':
        case 'OPEN_RECORD': return str(d.requestId) && str(d.recordKey) && d.recordKey.length <= 120 &&
            d.buffer instanceof ArrayBuffer && d.buffer.byteLength <= 80 * 1024 * 1024 &&
            (d.type === 'SEAL_RECORD' || (bin(d.iv, 12) && d.iv.byteLength === 12));
        case 'OUTBOX_ENQUEUE': return str(d.id) && d.id.length > 0 && d.id.length <= 120 &&
            (d.blob instanceof Blob || d.buffer instanceof ArrayBuffer) &&
            opt(d.contentType, str) && opt(d.headers, obj);
        default: return true; // comandi senza campi (LOCK_VAULT non va mai rifiutato)
    }
};
Object.freeze(validateIpcSchema);

// Comandi che richiedono il caveau sbloccato
const IPC_REQUIRES_UNLOCK = Object.freeze(['INIT_DB', 'SET_UI_THEME', 'OUTBOX_ENQUEUE', 'OUTBOX_FLUSH', 'OUTBOX_LIST']);

// Risposta di rifiuto nel formato che il frontend già conosce; bonifica i segreti ricevuti
const rejectIpc = (d, source, error) => {
    for (const k of ['pinBuffer', 'oldPinBuffer', 'newPinBuffer', 'prfBuffer', 'buffer']) {
        try {
            if (d[k] instanceof ArrayBuffer) new Uint8Array(d[k]).fill(0);
            else if (ArrayBuffer.isView(d[k])) new Uint8Array(d[k].buffer, d[k].byteOffset, d[k].byteLength).fill(0);
        } catch (_) {}
    }
    const type = d.type.startsWith('OUTBOX_') ? 'OUTBOX_RESULT' : ({
        SUBMIT_PIN: 'PIN_RESULT', CHANGE_PIN: 'CHANGE_PIN_RESULT', UNLOCK_PRF: 'PRF_UNLOCK_RESULT',
        REGISTER_PRF: 'PRF_REGISTER_RESULT', SEAL_RECORD: 'RECORD_RESULT', OPEN_RECORD: 'RECORD_RESULT',
        INIT_DB: 'SYNC_RETRY'
    })[d.type];
    if (!type) return;
    try {
        source?.postMessage({
            type, requestId: d.requestId, success: false, error,
            ...(type === 'PRF_UNLOCK_RESULT' && { fallbackToPin: true })
        });
    } catch (_) {}
};
Object.freeze(rejectIpc);

/**
 * 📡 REGISTRO DI CANALE: Canale di Comunicazione Inter-Processo (IPC / PostMessage).
 * Intercetta i comandi operativi e i payload relazionali trasmessi dal frontend,
 * validando origine e whitelist prima di delegare l'esecuzione a `dispatchIpcCommand`.
 * @param {ExtendableMessageEvent} event - Evento di messaggistica intercettato contenente il comando (`event.data.type`).
 * @returns {void}
 */
self.addEventListener('message', (event) => {
    if (!isValidIpcEvent(event)) return;

    const eventDataSnapshot = event.data;
    const messageSource = event.source;
    const { type } = eventDataSnapshot;

    if (!validateIpcSchema(eventDataSnapshot)) {
        console.warn("⚠️ SW: Messaggio IPC fuori schema: " + type);
        rejectIpc(eventDataSnapshot, messageSource, 'BAD_REQUEST');
        return;
    }

    const run = async () => {
        if (IPC_REQUIRES_UNLOCK.includes(type)) {
            let unlocked = false;
            try { unlocked = await ensureUnlockedOrRestoreSession(); } catch (_) {}
            if (!unlocked) {
                rejectIpc(eventDataSnapshot, messageSource, 'VAULT_LOCKED');
                return;
            }
        }
        // 📤 Comandi della coda di invio
        if (type.startsWith('OUTBOX_')) {
            await smartUpload.handle(eventDataSnapshot, messageSource);
            return;
        }
        await dispatchIpcCommand(eventDataSnapshot, messageSource);
        // 🔓 Dopo uno sblocco riuscito: conversione cache e coda rimasta in attesa
        if (['SUBMIT_PIN', 'UNLOCK_PRF', 'CHECK_VAULT_STATUS'].includes(type) && encryptionKey) {
            await migrateBunker();
            if (type !== 'CHECK_VAULT_STATUS') await smartUpload.flush();
        }
    };

    // ✅ Aggancia il lavoro asincrono a waitUntil per evitare la terminazione prematura del worker
    event.waitUntil(
        run().catch((err) => {
            if (!syncAbortController || syncAbortController.signal?.aborted) {
                isSyncing = false;
            }
            console.warn("⚠️ SW: Errore IPC non gestito", createCleanError("IpcError", String(err?.message || err)));
        })
    );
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

    // 🧯 L'XSS Auditor è deprecato e introduce falle (XS-Leaks): valore moderno raccomandato = '0'
    newHeaders.set('X-XSS-Protection', '0');

    // 🧱 Isolamento del browsing context (anti Spectre / window.opener) e blocco API sensibili non usate
    newHeaders.set('Cross-Origin-Opener-Policy', 'same-origin');
    newHeaders.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=(), usb=()');

    // 🔒 HSTS solo su HTTPS (su http sarebbe ignorato)
    if (self.location.protocol === 'https:') {
        newHeaders.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    // 🛡️ CSP "non invasiva": blocca solo clickjacking, <base> injection e plugin (object/embed).
    // Non tocca script-src/style-src per non rompere la tua app: per una CSP completa va definita nell'HTML/server.
    // Sola osservazione: segnala in console, non blocca nulla
    newHeaders.set('Content-Security-Policy-Report-Only',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
        "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");

    if (!newHeaders.has('Content-Security-Policy')) {
        newHeaders.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
    }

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

/**
 * 🛃🌐 Valida perimetro, schema URL, metodo HTTP e Same-Origin della richiesta intercettata.
 * @param {FetchEvent} event - Evento fetch intercettato dal Service Worker.
 * @param {URL} url - Oggetto URL già parsato dalla richiesta.
 * @returns {boolean} `true` se la richiesta rientra nel perimetro gestito dal Service Worker.
 */
const isAllowedFetchRequest = (event, url) => {
    const currentScheme = url.protocol.toLowerCase();
    const currentMethod = event.request.method.toUpperCase();
    const allowedSchemes = CONFIG.ALLOWED_SCHEMES.map(s => s.toLowerCase());
    const allowedMethods = CONFIG.ALLOWED_METHODS.map(m => m.toUpperCase());

    return (
        allowedSchemes.includes(currentScheme) &&
        allowedMethods.includes(currentMethod) &&
        url.origin === self.location.origin
    );
};
Object.freeze(isAllowedFetchRequest);

/**
 * 🛑🔒 Gestisce il beacon keepalive `__panzer_close_vault__` inviato alla chiusura scheda/PWA
 * verificando la protezione anti-CSRF prima di azzerare la Master Key in RAM e la sessione su disco.
 * @param {FetchEvent} event - Evento fetch relativo al beacon di chiusura caveau.
 * @returns {Promise<Response>} Risposta vuota `204 No Content`.
 */
const handleVaultCloseBeacon = async (event) => {
    try {
        const refOrigin = event.request.referrer ? new URL(event.request.referrer).origin : self.location.origin;
        if (event.request.mode === 'navigate' || refOrigin !== self.location.origin) {
            return new Response(null, { status: 204 });
        }
    } catch (_) {
        return new Response(null, { status: 204 });
    }

    // 🧹 Azzera la chiave di cifratura volatile in RAM e forza un nuovo controllo caveau
    encryptionKey = null;
    lastVaultCheck = 0;

    // 🗄️ Svuota la chiave di sessione persistita per impedire il riutilizzo dopo la chiusura
    try {
        await purgeSessionKey();
    } catch (_) {}

    return new Response(null, { status: 204 });
};
Object.freeze(handleVaultCloseBeacon);

/**
 * 📮🌐 Gestisce richieste HTTP non idempotenti (es. `POST`), inoltrandole sempre
 * direttamente alla rete senza caching locale e applicando le intestazioni di sicurezza.
 * @param {Request} request - Oggetto Request originale da inoltrare.
 * @returns {Promise<Response>} Risposta di rete protetta oppure `503 Service Unavailable`.
 */
const handleNonIdempotentRequest = async (request) => {
    try {
        return injectSecurityHeaders(await fetch(request));
    } catch (_) {
        return new Response('Service Unavailable', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
    }
};
Object.freeze(handleNonIdempotentRequest);

/**
 * 🛡️💾 Valida forensicamente (`isValidBlob`) una `Response` di rete e la salva cifrata
 * nel Bunker principale oppure in chiaro con impronta contestuale (`getHash`) nel Magazzino,
 * rilasciando i buffer temporanei al termine dell'operazione.
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @param {Response} responseToProcess - Risposta HTTP clonata da validare e archiviare.
 * @param {AbortSignal} controllerSignal - Segnale di interruzione della richiesta corrente.
 * @returns {Promise<void>}
 */
const processAndStoreFetchedResponse = async (ctx, responseToProcess, controllerSignal) => {
    if (ctx.currentMethod !== 'GET') return;

    try {
        const isOk = await verifyVaultIntegrity();
        if (!isOk || !encryptionKey) throw new Error("VAULT_LOCKED_NO_KEY");
        if (!responseToProcess || !isLogicEnabled || isSyncing) return;

        // 🚪🔓 WHITELIST CACHE IN CHIARO (Magazzino): salva solo asset statici pubblici ammessi
        if (!ctx.shouldBeEncrypted) {
            // 📦🔓 Flag CONFIG.userCacheEnabled=false → solo Bunker, niente Magazzino
            if (CONFIG.userCacheEnabled === false) {
                console.info(`🚫🔓 SW: Magazzino disabilitato (userCacheEnabled=false), skip salvataggio: ${ctx.finalPath}`);
                return;
            }
            const cc = (responseToProcess.headers.get('Cache-Control') || '').toLowerCase();
            const vary = (responseToProcess.headers.get('Vary') || '').trim();
            const ext = (ctx.finalPath.split('?')[0].split('.').pop() || '').toLowerCase();
            const allowedExt = CONFIG.userCacheAllowedExt || [];
            if (cc.includes('no-store') || cc.includes('private') || vary === '*' ||
                ctx.url.search !== '' || !allowedExt.includes(ext)) {
                console.info(`🚫🔓 SW: Non salvato nel Magazzino (fuori whitelist/no-store/query) : ${ctx.finalPath}`);
                return;
            }
        }

        const contentType = responseToProcess.headers.get('Content-Type') || '';
        const lastMod = responseToProcess.headers.get('Last-Modified');
        const localLastMod = ctx.existsInMain ? ctx.existsInMain.headers.get('X-PWA-LastMod') : null;
        const userLocalLastMod = ctx.cached ? ctx.cached.headers.get('X-PWA-LastMod') : null;

        if (lastMod && ((localLastMod && lastMod === localLastMod) || (userLocalLastMod && lastMod === userLocalLastMod))) {
            console.info(`👮‍♂🚫♻️ SW: Risorsa Fresca Esistente !\n🌐💾🚫 SALVATAGGIO Anullato :\n ${ctx.finalPath}`);
            return;
        }

        const check = await isValidBlob(responseToProcess, contentType, 0, false, controllerSignal);
        if (!check.valid) {
            throw new Error(`Integrità/DNA Fallito per ${ctx.finalPath}`);
        }

        let finalBlob = check.blob;
        const updatedHeaders = new Headers(responseToProcess.headers);
        const pwaDate = Date.now().toString();
        updatedHeaders.set('X-PWA-Date', pwaDate);
        if (lastMod) updatedHeaders.set('X-PWA-LastMod', lastMod);

        console.info(`👮‍♂⚡️ SW: SALVA RISORSA da WEB In Background :\n🔄💾 [ ${ctx.targetCache} ]\n♻️ File: ${ctx.finalPath}`);

        if (ctx.shouldBeEncrypted) {
            finalBlob = await encryptBlob(finalBlob, null, bunkerAad(ctx.finalPath, updatedHeaders.get('Content-Type')));
            updatedHeaders.set('X-PWA-Encrypted', 'true');
            updatedHeaders.set('X-PWA-AAD', '1');
        } else {
            const integrityTag = await getHash(finalBlob, 'SHA-256', {
                mode: 'sign',
                context: {
                    path: ctx.finalPath,
                    type: contentType,
                    date: pwaDate,
                    lastMod: lastMod || ''
                }
            });
            if (integrityTag) {
                updatedHeaders.set('X-PWA-Hash', integrityTag);
            }
        }

        const targetCacheObj = ctx.shouldBeEncrypted ? ctx.mainCache : ctx.userCache;
        const bufferToClear = (finalBlob instanceof Uint8Array) ? finalBlob : null;

        try {
            await targetCacheObj.put(ctx.finalPath, new Response(finalBlob, {
                status: responseToProcess.status,
                statusText: responseToProcess.statusText,
                headers: updatedHeaders
            }));
            console.info(`✅🔄💾 SW: [ ${ctx.targetCache} ], Aggiornamento - File: ${ctx.finalPath}`);
        } catch (cacheError) {
            const cleanCacheErr = createCleanError("CacheWriteError", "Impossibile allocare la risorsa nel segmento isolato");
            console.error(`💥⚠️ SW: Fallimento scrittura in ${ctx.targetCache} - File: ${ctx.finalPath}`, cleanCacheErr);

            if (await QuotaExceeded_User_Assets(cacheError) !== false) {
                try {
                    await targetCacheObj.put(ctx.finalPath, new Response(finalBlob, {
                        status: responseToProcess.status,
                        statusText: responseToProcess.statusText,
                        headers: updatedHeaders
                    }));
                    console.info(`✅🔄💾 SW: [ ${ctx.targetCache} ], Salvataggio riuscito dopo pulizia: ${ctx.finalPath}`);
                } catch (_) {
                    const cleanRetryErr = createCleanError("FatalCacheStorageError", "Saturazione persistente o violazione del perimetro di archiviazione");
                    console.error("🧹❌ SW: Fallimento critico anche dopo pulizia:", cleanRetryErr);
                    throw cleanRetryErr;
                }
            } else {
                console.warn("📦⚠️ SW: Update cache fallito:", cleanCacheErr);
                throw cleanCacheErr;
            }
        } finally {
            if (bufferToClear) {
                bufferToClear.fill(0);
                console.log(`🛡️🧹 SW: Bonifica RAM eseguita per: ${ctx.finalPath}`);
            }
        }
    } catch (err) {
        if (typeof injectTimingNoise === 'function') await injectTimingNoise(ctx.startFetchTime, 30);
        console.error(
            "💥💾 SW: Errore fatale nel flusso di salvataggio in fetch: ",
            createCleanError("ForensicValidationError", err && err.message ? String(err.message) : "Eccezione controllata nel modulo Fetch Vault")
        );
    }
};
Object.freeze(processAndStoreFetchedResponse);

/**
 * 🌐📡 Esegue il fetch di rete con timeout adattivo al profilo hardware, validazione forense
 * opzionale e salvataggio asincrono in cache tramite `processAndStoreFetchedResponse`.
 * @param {FetchEvent} event - Evento fetch originale intercettato.
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @param {boolean} [requireValid=false] - Forza la validazione forense prima dell'erogazione.
 * @returns {Promise<Response|null>} Risposta di rete con header di sicurezza o `null` su fallimento/offline.
 */
const fetchAndRevalidateFromNetwork = async (event, ctx, requireValid = false) => {
    if (ctx.currentMethod === 'GET') {
        const isOnline = await checkRealOnline('fetch');
        if (!isOnline) {
            return null;
        }
    }

    let tId = null;
    try {
        const currentProfile = getNetworkProfile(self.navigator);
        const baseTimeoutMs = currentProfile.timeout * 1000;
        const TIMEOUT_MS = (ctx.currentMethod === 'HEAD')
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

        if (!networkResponse || networkResponse.status >= 500) {
            return null;
        }

        if (networkResponse.ok && ctx.currentMethod !== 'HEAD') {
            if (requireValid) {
                const contentType = networkResponse.headers.get('Content-Type') || '';
                const expectedSize = parseInt(networkResponse.headers.get('Content-Length') || '0', 10);
                const check = await isValidBlob(networkResponse.clone(), contentType, expectedSize, false, fetchSignal);
                if (!check.valid) {
                    let pdfMagic = false;
                    try {
                        const headBuf = await networkResponse.clone().arrayBuffer();
                        const h = new Uint8Array(headBuf, 0, Math.min(8, headBuf.byteLength));
                        pdfMagic = h.length >= 5 && h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46 && h[4] === 0x2D;
                        try { new Uint8Array(headBuf).fill(0); } catch (_) {}
                    } catch (_) {}
                    if (!pdfMagic) {
                        if (typeof injectTimingNoise === 'function') {
                            await injectTimingNoise(ctx.startFetchTime, 45);
                        }
                        return null;
                    }
                    console.warn('⚠️ SW Forensics: DNA non valido ma magic %PDF- presente — erogo comunque (no 503)');
                }
            }

            if (ctx.currentMethod === 'GET' && isLogicEnabled && !isSyncing) {
                event.waitUntil(processAndStoreFetchedResponse(ctx, networkResponse.clone(), fetchSignal));
            }
        }

        return injectSecurityHeaders(networkResponse);
    } catch (_) {
        clearTimeout(tId);
        return null;
    }
};
Object.freeze(fetchAndRevalidateFromNetwork);

/**
 * 🔐🗄️ Estrae, decifra, valida forensicamente e bonifica in RAM una risorsa cifrata
 * presente nel Bunker principale (`CONFIG.cacheName`).
 * @param {FetchEvent} event - Evento fetch originale intercettato.
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @returns {Promise<Response>} Risposta decifrata con header difensivi, pagina di sblocco o errore.
 */
const serveEncryptedFromBunker = async (event, ctx) => {
    let buffer = null;
    let decrypted = null;
    let exactBuffer = null;
    let plainBytesView = null;

    try {
        // 🔑 CRITICO offline/desktop/mobile: se session key valida → chiave in RAM, MAI unlock page
        if (!(await ensureUnlockedOrRestoreSession())) {
            throw new Error("VAULT_LOCKED_NO_KEY");
        }


        buffer = await ctx.cached.clone().arrayBuffer();
        decrypted = await decryptCached(buffer, ctx.cached, ctx.finalPath);
        buffer = null;

        if (decrypted && decrypted.byteLength > 0) {
            const detectedContentType = ctx.cached.headers.get('Content-Type') || '';
            const dotIdx = ctx.finalPath.lastIndexOf('.');
            const ext = dotIdx !== -1 ? ctx.finalPath.substring(dotIdx + 1).toLowerCase() : '';

            const decryptedBytes = new Uint8Array(decrypted);
            exactBuffer = decryptedBytes.buffer.slice(
                decryptedBytes.byteOffset,
                decryptedBytes.byteOffset + decryptedBytes.byteLength
            );
            decryptedBytes.fill(0);
            decrypted = null;

            // 🛡️ DNA CHECK FORENSE POST-DECRITTAZIONE SUL PLAINTEXT
            const decryptedBlob = new Blob([exactBuffer], { type: detectedContentType });
            const forensicCheck = await isValidBlob(decryptedBlob, detectedContentType, 0, false, globalAbortController?.signal);
            if (!forensicCheck.valid) {
                const hb = new Uint8Array(exactBuffer, 0, Math.min(5, exactBuffer.byteLength));
                const isPdf = hb.length >= 5 && hb[0] === 0x25 && hb[1] === 0x50 && hb[2] === 0x44 && hb[3] === 0x46 && hb[4] === 0x2D;
                if (!isPdf) {
                    throw new Error("VAULT_PLAINTEXT_DNA_CORRUPTED");
                }
                console.warn('⚠️ SW Forensics: DNA post-decrypt non valido ma %PDF- ok — erogo dal Bunker');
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
            console.info(`💾🛡️ SW: Risorsa estratta dal, ${ctx.targetCache}\nURL : ${ctx.finalPath}\n🛡️🧹 SW: Bonifica RAM eseguita.`);
            return injectSecurityHeaders(outResponse);
        }

        throw new Error("VAULT_PLAINTEXT_EMPTY");
    } catch (err) {
        const isVaultError = err && err.message === 'VAULT_LOCKED_NO_KEY';
        // Niente timing noise su vault locked: offline deve essere snello (no lentezza modali)
        if (!isVaultError && typeof injectTimingNoise === 'function') {
            await injectTimingNoise(ctx.startFetchTime, 120);
        }

        const cleanDecryptErr = createCleanError(
            "CryptoShieldError",
            isVaultError ? "VAULT_LOCKED_NO_KEY" : "Decryption integrity violation"
        );
        console.error(`❌🔑 SW: Decrittazione fallita per :\n ${ctx.finalPath}`, cleanDecryptErr);

        if (isVaultError) {
            // TTL sessione ancora valido → ripristina e servi contenuto (nessuna pagina PIN)
            if (await ensureUnlockedOrRestoreSession()) {
                try {
                    buffer = await ctx.cached.clone().arrayBuffer();
                    decrypted = await decryptCached(buffer, ctx.cached, ctx.finalPath);
                    buffer = null;
                    if (decrypted && decrypted.byteLength > 0) {
                        const detectedContentType = ctx.cached.headers.get('Content-Type') || '';
                        const outBlob = new Blob([decrypted], { type: detectedContentType });
                        try { new Uint8Array(decrypted).fill(0); } catch (_) {}
                        decrypted = null;
                        return injectSecurityHeaders(new Response(outBlob, {
                            status: 200,
                            headers: {
                                'Content-Type': detectedContentType,
                                'X-PWA-Source': 'Bunker-Session-Valid',
                                'Cache-Control': 'private, no-cache, max-age=0'
                            }
                        }));
                    }
                } catch (_) {}
                if (encryptionKey) {
                    return new Response("⚠️🛡️Security Violation: 🗄️🚫 Vault Error...", { status: 403 });
                }
            }
            // Solo se TTL scaduto / sessione assente → pagina PIN SW
            if (ctx.isHTML && event.request.mode === 'navigate') {
                return generateUnlockPage();
            }
            return new Response("⚠️🛡️Security Violation: 🗄️🚫 Vault Error...", { status: 403 });
        }

        let deletedMain = false;
        try {
            deletedMain = await ctx.mainCache.delete(ctx.finalPath, { ignoreSearch: true });
        } catch (_) {
            deletedMain = false;
        }
        if (deletedMain) {
            console.log(`⚠️🧹 SW: Risorsa Corrotta nel ( 🛡️ Bunker )\n✅ eliminata correttamente: ${ctx.finalPath}`);
        }
        if (ctx.isHTML) {
            return await generateErrorPage(globalPlaceholderBlob, ctx.url.pathname);
        }
        return new Response(null, {
            status: deletedMain ? 404 : 500,
            statusText: deletedMain ? "Resource Corrupted & Deleted" : "Vault Decryption Error"
        });
    } finally {
        if (plainBytesView instanceof Uint8Array) {
            try { plainBytesView.fill(0); } catch (_) {}
        }
        if (exactBuffer instanceof ArrayBuffer) {
            try { new Uint8Array(exactBuffer).fill(0); } catch (_) {}
        }
        if (decrypted instanceof ArrayBuffer) {
            try { new Uint8Array(decrypted).fill(0); } catch (_) {}
        }
        if (buffer instanceof ArrayBuffer) {
            try { new Uint8Array(buffer).fill(0); } catch (_) {}
        }
    }
};
Object.freeze(serveEncryptedFromBunker);

/**
 * 📦🔓 Verifica l'impronta contestuale (`X-PWA-Hash`) o l'integrità forense (`isValidBlob`)
 * di una risorsa in chiaro memorizzata nel Magazzino (`CONFIG.userCacheName`) prima dell'erogazione.
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @returns {Promise<Response>} Risposta in chiaro con header difensivi oppure pagina/risposta di errore.
 */
const servePlainFromUserCache = async (ctx) => {
    try {
        // 📦🔓 Magazzino disabilitato: non servire entry residue (verranno purgate dal TTL check)
        if (CONFIG.userCacheEnabled === false) {
            try { await ctx.userCache.delete(ctx.finalPath, { ignoreSearch: true }); } catch (_) {}
            return new Response(null, { status: 404, statusText: "UserCache Disabled" });
        }

        const blob = await ctx.cached.clone().blob();
        const mimeType = ctx.cached.headers.get('Content-Type') || '';
        const storedHash = ctx.cached.headers.get('X-PWA-Hash');

        // 🧬 L'impronta contestuale NON richiede la Master Key: verifica sempre se presente
        if (storedHash) {
            const isHashValid = await getHash(blob, 'SHA-256', {
                mode: 'verify',
                expectedHash: storedHash,
                context: {
                    path: ctx.finalPath,
                    type: mimeType,
                    date: ctx.cached.headers.get('X-PWA-Date') || '',
                    lastMod: ctx.cached.headers.get('X-PWA-LastMod') || ''
                }
            });

            if (!isHashValid) {
                console.info(`🧬❌ SW: Impronta userCache non valida o manomessa per: ${ctx.finalPath}`);
                try {
                    await ctx.userCache.delete(ctx.finalPath, { ignoreSearch: true });
                } catch (_) {}
                if (ctx.isHTML) {
                    return await generateErrorPage(globalPlaceholderBlob, ctx.url.pathname);
                }
                return new Response(null, { status: 404, statusText: "Resource Tampered & Deleted" });
            }
        } else {
            // 🪨 Nessun hash salvato (entry legacy): DNA check forense
            const check = await isValidBlob(blob, mimeType, 0, false, globalAbortController?.signal);
            if (!check.valid) {
                try {
                    await ctx.userCache.delete(ctx.finalPath, { ignoreSearch: true });
                } catch (_) {}
                if (ctx.isHTML) {
                    return await generateErrorPage(globalPlaceholderBlob, ctx.url.pathname);
                }
                return new Response(null, { status: 404, statusText: "Resource Corrupted & Deleted" });
            }
        }
    } catch (_) {}

    console.info(`💾🛡️ SW: Risorsa estratta dal, ${ctx.targetCache}\nURL : ${ctx.finalPath}`);
    return injectSecurityHeaders(ctx.cached.clone());
};
Object.freeze(servePlainFromUserCache);

/**
 * 🛸🎯 Ricerca e decifra/valida eventuali varianti di estensione immagine presenti nelle cache
 * locali quando l'estensione richiesta originariamente non risulta disponibile.
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @returns {Promise<{response: Response|null, found: boolean}>} Risposta variante trovata e flag di rilevamento.
 */
const resolveImageVariantFallback = async (ctx) => {
    const dotIdx = ctx.finalPath.lastIndexOf('.');
    let altCachedFind = false;

    if (!ctx.isImageRequest || dotIdx <= 0) {
        return { response: null, found: false };
    }

    const basePath = ctx.finalPath.substring(0, dotIdx);

    for (const variantExt of CONFIG.extensions) {
        const altPath = basePath + '.' + variantExt;
        if (altPath === ctx.finalPath) continue;

        let buffer = null;
        let decrypted = null;
        let exactBufferIMG = null;
        let plainImgView = null;

        try {
            const fromMain = await matchSealed(ctx.mainCache, altPath);
            const fromUser = (fromMain || CONFIG.userCacheEnabled === false)
                ? null
                : await ctx.userCache.match(altPath, { ignoreSearch: true });
            const altCached = fromMain || fromUser;

            if (altCached) {
                const contentTypeIMG = altCached.headers.get('Content-Type') || '';
                if (contentTypeIMG.includes('image/')) {
                    console.info(`🛸🎯 SW Recovery: Trovata variante :\n ${altPath}`);
                    altCachedFind = true;

                    if (altCached.headers.get('X-PWA-Encrypted') === 'true') {
                        const isAltOk = await verifyVaultIntegrity();
                        if (!isAltOk || !encryptionKey) {
                            altCachedFind = false;
                            continue;
                        }

                        buffer = await altCached.clone().arrayBuffer();
                        decrypted = await decryptCached(buffer, altCached, altPath);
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
                            return { response: injectSecurityHeaders(variantResponse), found: true };
                        }
                    } else if (fromUser) {
                        // 📦🔓 Magazzino disabilitato: salta varianti in chiaro
                        if (CONFIG.userCacheEnabled === false) {
                            altCachedFind = false;
                            continue;
                        }
                        const altBlob = await altCached.clone().blob();
                        const altStoredHash = altCached.headers.get('X-PWA-Hash');

                        // 🧬 Hash contestuale indipendente dalla Master Key: verifica sempre se presente
                        if (altStoredHash) {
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
                                    await ctx.userCache.delete(altPath, { ignoreSearch: true });
                                } catch (_) {}
                                altCachedFind = false;
                                continue;
                            }
                        } else {
                            const altCheck = await isValidBlob(altBlob, contentTypeIMG, 0, false, globalAbortController?.signal);
                            if (!altCheck.valid) {
                                try {
                                    await ctx.userCache.delete(altPath, { ignoreSearch: true });
                                } catch (_) {}
                                altCachedFind = false;
                                continue;
                            }
                        }
                    }

                    return { response: injectSecurityHeaders(altCached.clone()), found: true };
                }
            }
        } catch (_) {
            altCachedFind = false;
            continue;
        } finally {
            if (plainImgView instanceof Uint8Array) {
                try { plainImgView.fill(0); } catch (_) {}
            }
            if (exactBufferIMG instanceof ArrayBuffer) {
                try { new Uint8Array(exactBufferIMG).fill(0); } catch (_) {}
            }
            if (buffer instanceof ArrayBuffer) {
                try { new Uint8Array(buffer).fill(0); } catch (_) {}
            }
            if (decrypted instanceof ArrayBuffer) {
                try { new Uint8Array(decrypted).fill(0); } catch (_) {}
            }
        }
    }

    return { response: null, found: altCachedFind };
};
Object.freeze(resolveImageVariantFallback);

/**
 * 🖼️🩹 Eroga l'immagine segnaposto cifrata/in chiaro configurata in `CONFIG.defPlaceHolderLogo`
 * oppure il vettore SVG statico di emergenza (`GLOBAL_BROKEN_BLOB`).
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @param {boolean} altCachedFind - Flag che indica se una variante immagine è già stata individuata.
 * @returns {Promise<Response|null>} Risposta immagine segnaposto o `null` se non applicabile.
 */
const servePlaceholderFallback = async (ctx, altCachedFind) => {
    if (!ctx.isImageRequest && !ctx.isHTML) return null;

    if (!altCachedFind && ctx.currentMethod === 'HEAD') {
        return new Response(null, { status: 404, statusText: "HEAD RES IMG NOT FOUND" });
    }

    const placeholderPath = normalize(
        (typeof self.__PANZER_PLACEHOLDER_PATH__ === 'string' && self.__PANZER_PLACEHOLDER_PATH__)
            || (typeof UI_THEME !== 'undefined' && UI_THEME.defPlaceHolderLogo)
            || CONFIG.defPlaceHolderLogo
            || ''
    );
    const placeholder = await matchSealed(await caches.open(CONFIG.cacheName), placeholderPath)
        || await (await caches.open(CONFIG.userCacheName)).match(placeholderPath);
    if (placeholder) {
        try {
            if (globalPlaceholderBlob === null) {
                if (!globalPlaceholderPromise) {
                    globalPlaceholderPromise = (async () => {
                        let localBufferP = null;
                        let decryptedP = null;
                        let exactBufferP = null;
                        let plainPlaceholderView = null;
                        try {
                            if (placeholder.headers.get('X-PWA-Encrypted') === 'true') {
                                const isPhOk = await verifyVaultIntegrity();
                                if (isPhOk && encryptionKey) {
                                    localBufferP = await placeholder.clone().arrayBuffer();
                                    decryptedP = await decryptCached(localBufferP, placeholder, placeholderPath);
                                    localBufferP = null;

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
                        } finally {
                            if (plainPlaceholderView instanceof Uint8Array) {
                                try { plainPlaceholderView.fill(0); } catch (_) {}
                            }
                            if (exactBufferP instanceof ArrayBuffer) {
                                try { new Uint8Array(exactBufferP).fill(0); } catch (_) {}
                            }
                            if (localBufferP instanceof ArrayBuffer) {
                                try { new Uint8Array(localBufferP).fill(0); } catch (_) {}
                            }
                            if (decryptedP instanceof ArrayBuffer) {
                                try { new Uint8Array(decryptedP).fill(0); } catch (_) {}
                            }
                            globalPlaceholderPromise = null;
                        }
                    })();
                }
                await globalPlaceholderPromise;
            }

            if (ctx.isImageRequest && !ctx.isHTML && !ctx.isExcluded && globalPlaceholderBlob) {
                console.info(`🖼️🩹 SW Placeholder: Emergenza -> ${ctx.finalPath}`);
                return new Response(globalPlaceholderBlob, {
                    status: 200,
                    headers: {
                        'Content-Type': placeholder.headers.get('Content-Type') || 'image/png',
                        'Content-Length': globalPlaceholderBlob.size.toString(),
                        'X-PWA-Source': 'Bunker-Placeholder'
                    }
                });
            }
        } catch (_) {
            globalPlaceholderPromise = null;
        }
    }

    if (ctx.isImageRequest && !ctx.isHTML && !ctx.isExcluded) {
        console.info(`🖼️🩹❌ SW Placeholder Fallback: Emergenza :\n ${ctx.finalPath}`);
        return new Response(GLOBAL_BROKEN_BLOB, {
            status: 200,
            headers: {
                'Content-Type': 'image/svg+xml',
                'X-PWA-Source': 'Bunker-Placeholder'
            }
        });
    }

    return null;
};
Object.freeze(servePlaceholderFallback);

/**
 * 🖥️🚨 Gestisce il fallback finale su cache miss e rete irraggiungibile:
 * verifica l'integrità degli asset core se online, rilascia la pagina HTML 503 di cortesia
 * oppure restituisce una risposta testuale `503 Service Unavailable`.
 * @param {Object} ctx - Contesto operativo della richiesta corrente.
 * @returns {Promise<Response>} Risposta finale di tolleranza ai guasti.
 */
const handleCriticalFallback = async (ctx) => {
    if (!ctx.isImageRequest && ctx.isExcluded) {
        console.info(`📦❌ SW: Recupero fallito per: ${ctx.finalPath}`);
    }

    if (ctx.isCoreAsset && !isNewInstallation) {
        const isOnlineCore = await checkRealOnline('fetch');
        if (isOnlineCore) {
            console.info(`⚠️📡 SW CORE: Risorsa critica non recuperabile con rete attiva:\n ${ctx.finalPath}`);
            await CoreAssets_Destroy_Caches();
        } else {
            console.info(`📡❌ SW CORE: Rete off-line per risorsa critica:\n ${ctx.finalPath}`);
        }
    }

    if (ctx.isHTML) {
        return await generateErrorPage(globalPlaceholderBlob, ctx.url.pathname);
    }

    const fallbackBody = ctx.currentMethod === 'HEAD'
        ? null
        : `📡🚫 Resource Off-line :\n ${ctx.finalPath}`;

    return injectSecurityHeaders(new Response(fallbackBody, {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    }));
};
Object.freeze(handleCriticalFallback);

/**
 * 🚦🔀 Orchestra l'intero ciclo di gestione della richiesta HTTP nel Service Worker:
 * instradamento polimorfo (`NetworkFirst` / `SWR`), lettura da Bunker/Magazzino,
 * recovery varianti immagine, segnaposto grafico e fallback offline 503.
 * @param {FetchEvent} event - Evento fetch intercettato.
 * @param {URL} url - Oggetto URL della richiesta.
 * @param {string} cleanPath - Percorso normalizzato della richiesta.
 * @returns {Promise<Response>} Risposta HTTP finale restituita al browser.
 */
const routeFetchRequest = async (event, url, cleanPath) => {
    const startFetchTime = performance.now();
    const currentMethod = event.request.method.toUpperCase();
    let finalPath = cleanPath;

    if (finalPath === normalize(BASE_PATH) || finalPath.endsWith('/')) {
        const mainEntry = activeCoreAssets.find(asset => asset.toLowerCase().includes('.html'));
        finalPath = normalize(mainEntry);
    }

    // 📮 Metodi non idempotenti (es. POST): sempre instradati direttamente alla rete
    if (currentMethod !== 'GET' && currentMethod !== 'HEAD') {
        return await handleNonIdempotentRequest(event.request);
    }

    // 🚫 Scarto tecnico favicon.ico
    if (event.request.url.includes('favicon.ico')) {
        return new Response(null, { status: 204 });
    }

    // 🔑 Navigazione HTML offline: ripristina la sessione PRIMA di scegliere NetworkFirst / unlock page
    const earlyAccept = event.request.headers.get('Accept') || '';
    const earlyIsNavigate = event.request.mode === 'navigate' || earlyAccept.includes('text/html');
    if (earlyIsNavigate && !encryptionKey) {
        try {
            await ensureUnlockedOrRestoreSession();
        } catch (_) {}
    }

    const mainCache = await caches.open(CONFIG.cacheName);
    const userCacheEnabled = CONFIG.userCacheEnabled !== false;
    // 📦 Apre comunque l'handle (put/delete sicuri); match solo se Magazzino abilitato
    const userCache = await caches.open(CONFIG.userCacheName);
    if (currentMethod === 'GET' && encryptionKey) await migrateBunker();
    const foundInMain = Boolean(await mainCache.match(finalPath, { ignoreSearch: true }));
    const existsInMain = await matchSealed(mainCache, finalPath);
    // I file core non stanno mai nel Magazzino in chiaro
    const existsInUser = (!existsInMain && userCacheEnabled && !CORE_ASSETS_SET.has(finalPath))
        ? await userCache.match(finalPath, { ignoreSearch: true })
        : null;
    const cached = existsInMain || existsInUser;

    const isCoreAsset = CORE_ASSETS_SET.has(finalPath);
    const shouldBeEncrypted = Boolean(isCoreAsset || foundInMain);
    const targetCache = shouldBeEncrypted ? "📦🛡️ (Bunker)" : "📦🔓 (Magazzino)";

    const acceptHeader = event.request.headers.get('Accept') || "";
    const isHTML = acceptHeader.includes('text/html') || finalPath.endsWith('.html') || finalPath === normalize(BASE_PATH);
    const isExcluded = CONFIG.extExlPHr.some(ext => finalPath.toLowerCase().endsWith('.' + ext));
    const imageExtensions = CONFIG.extensions.filter(ext => !CONFIG.extExlPHr.includes(ext));
    const imgRegex = new RegExp(`\\.(${imageExtensions.join('|')})$`, 'i');
    const isImageRequest = (acceptHeader.includes('image/') && !isHTML) || imgRegex.test(finalPath);

    const ctx = {
        url,
        finalPath,
        currentMethod,
        startFetchTime,
        mainCache,
        userCache,
        existsInMain,
        cached,
        isCoreAsset,
        shouldBeEncrypted,
        targetCache,
        isHTML,
        isExcluded,
        isImageRequest
    };

    // 🧹 TTL Magazzino: passata throttled (non solo su activate)
    try {
        event.waitUntil(maybeCleanUserCache());
    } catch (_) {}

    // 🌐 Strategia polimorfa di instradamento rete
    const finalStrategy = assegnaFlussoPolimorfo(cached, self.navigator);
    const cleanReqPath = finalPath.split('?')[0].split('#')[0].toLowerCase();
    const isRootEntry = cleanReqPath === '/' || cleanReqPath === normalize(BASE_PATH).toLowerCase() || cleanReqPath.endsWith('/');
    const reqExt = isRootEntry ? 'html' : (cleanReqPath.includes('.') ? cleanReqPath.split('.').pop() : '');
    const isVaultClosedCodeOnlineOnly = !encryptionKey &&
        Array.isArray(CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY) &&
        CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY.includes(reqExt);

    // 🏷️ Logo e icona dell'app sono pubblici: a caveau chiuso non sono decifrabili (403), quindi prima la rete
    const isVaultClosedPublicBrand = !encryptionKey &&
        ['icon.png', 'css/sopralluoghi.css'].some(name => cleanReqPath === normalize(name).toLowerCase());

    // HTML/JS del Magazzino: prima il server, cache solo se la rete non risponde
    const isPublicCode = !shouldBeEncrypted && CONFIG.VAULT_CLOSED_CODE_EXTENSIONS_ONLINE_ONLY.includes(reqExt);

    if (finalStrategy === 'NetworkFirst' || !cached || isPublicCode || isNewInstallation || isVaultClosedCodeOnlineOnly || isVaultClosedPublicBrand) {
        const netRes = await fetchAndRevalidateFromNetwork(event, ctx, true);
        if (netRes !== null) {
            return netRes;
        }
    } else if (finalStrategy === 'SWR') {
        if (currentMethod === 'GET' && !isSyncing) {
            event.waitUntil(fetchAndRevalidateFromNetwork(event, ctx, false));
        }
    }

    // 🗄️ Cache Hit Layer (Bunker cifrato vs Magazzino in chiaro)
    if (cached) {
        if (cached.headers.get('X-PWA-Encrypted') === 'true') {
            return await serveEncryptedFromBunker(event, ctx);
        }
        return await servePlainFromUserCache(ctx);
    }

    // 🖼️ Cache Miss: recovery varianti immagine e segnaposto grafico
    const variantResult = await resolveImageVariantFallback(ctx);
    if (variantResult.response) {
        return variantResult.response;
    }

    const placeholderResponse = await servePlaceholderFallback(ctx, variantResult.found);
    if (placeholderResponse) {
        return placeholderResponse;
    }

    // 🖥️ Fallback critico 503
    return await handleCriticalFallback(ctx);
};
Object.freeze(routeFetchRequest);

/**
 * 🚦 SMITIZZAZIONE E INTERCETTAZIONE: Vigile Urbano e Gateway di Sicurezza Net-Layer.
 * Intercetta ogni richiesta telematica in uscita dal frontend, verifica il perimetro Same-Origin
 * e delega l'elaborazione completa a `routeFetchRequest`.
 * @param {FetchEvent} event - Evento di recupero della risorsa telematica.
 * @returns {void}
 */
/**
 * 📤 Inoltra una richiesta all'API dell'Ente dopo un ritardo casuale (250-600 ms).
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function relayEnteRequest(request) {
    try {
        const delay = 250 + (crypto.getRandomValues(new Uint16Array(1))[0] % 351);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return await fetch(request, { cache: 'no-store' });
    } catch (_) {
        return Response.error(); // errore sterile: l'app lascia il verbale in coda e riprova
    }
}

self.addEventListener('fetch', (event) => {
    let url;
    let cleanPath;
    try {
        url = new URL(event.request.url);
        cleanPath = normalize(url.pathname);

        // 📤 Invio verbali: lo esegue il Service Worker, con jitter anti-profiling. Solo rete, mai cache.
        if (url.origin === self.location.origin && url.pathname.endsWith('/api/index.php') && event.request.method === 'POST') {
            event.respondWith(relayEnteRequest(event.request));
            return;
        }

        if (!isAllowedFetchRequest(event, url)) {
            return; // ⏩ Delegato direttamente al browser
        }

        // 🛑 Intercetta il segnale di chiusura scheda/PWA inviato in keepalive
        if (url.pathname.endsWith('__panzer_close_vault__') && event.request.method.toUpperCase() === 'POST') {
            event.respondWith(handleVaultCloseBeacon(event));
            return;
        }
    } catch (_) {
        return; // 🛑 Blocco difensivo in caso di URL telematico corrotto o non parsabile
    }

    // 🏛️ API dell'Ente e pagina ufficio: SOLO RETE, mai intercettate né salvate in cache
    if (url.pathname.startsWith(normalize(BASE_PATH) + 'api/') || url.pathname.includes('/api/')) {
        return;
    }

    // 🧰🌐 Pagina di servizio: SOLO RETE, mai letta né scritta in cache
    if (url.pathname.includes('PANZER_BREAK_GLASS_VAULT_EXTRACTOR')) {
        event.respondWith(
            fetch(event.request, { cache: 'no-store' })
                .then(injectSecurityHeaders)
                .catch(() => new Response('Pagina di servizio disponibile solo online.', {
                    status: 503,
                    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
                }))
        );
        return;
    }

    event.respondWith(routeFetchRequest(event, url, cleanPath));
});


self.addEventListener('online', () => {
    console.info("📡📶 SW: Rete rilevata! Pronto per nuovi comandi.");
    smartUpload.flush().catch(() => {});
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
        // 📦 Magazzino: apre sempre lo store (per poter purgare se disabilitato in activate)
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
                        if (![CONFIG.cacheName, CONFIG.userCacheName, ...CONFIG.legacyCacheNames, ...CONFIG.legacyUserCacheNames].includes(k)) {
							console.info(`🧹📦 SW: Remove Old cache version: ${k}`);
							return caches.delete(k);
                        }
                    })
                );
            }),

            (async () => {
				try { await moveUserCache(); } catch (_) {}
				try {
					// 🔑 Avvia subito il single-flight restore (condiviso con eventuali fetch in parallelo)
					const restored = (typeof ensureSessionRestored === 'function')
						? await ensureSessionRestored()
						: Boolean(await getStoredKey());
					if (restored || encryptionKey) {
						console.info("🗄️✅ SW: Vault Unlock Ok.");
						console.info("🛡️🔍 SW: Check di Sicurezza...");
						await deepVaultValidation();
						console.info("🛡️✅ SW: Integrità Bunker confermata.");
						await migrateBunker();
					} else {
						console.info("🗄️🔒 SW: Attivazione completata. Caveau presente ma in attesa di sblocco PIN via IPC ( o prima installazione... ).");
					}

					// 🧹 TTL + eventuale wipe totale se Magazzino disabilitato
					await cleanUserCache(CONFIG.userCacheEnabled === false);
				} catch (_) {
					console.info("ℹ️ SW: Stato stiva in attivazione ( Normale al primo avvio in attesa di PIN ).");
					try {
						await cleanUserCache(CONFIG.userCacheEnabled === false);
					} catch (__) {}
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

let lastReloadCommandTime = 0;
/**
 * 💥🗂️ Purga selettivamente dalla cache principale (`CONFIG.cacheName`) gli asset core
 * in caso di Major Update o corruzione critica, preservando gli altri contenuti e notificando i client.
 * @param {string|null} [serverV=null] - Nuova versione remota rilevata dal radar (se presente).
 * @returns {Promise<void>}
 */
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
    smartUpload.forget();
	globalPlaceholderBlob = null;
	globalPlaceholderPromise = null;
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
    // Se la chiave è già attiva in RAM verifichiamo comunque il canarino (prima era codice irraggiungibile 🐤)
    if (encryptionKey !== null) {
        try {
            const canaryText = CONFIG.vaultCanaryText;
            const enc = await encryptBlob(new Blob([canaryText], { type: "text/plain" }));
            const dec = await decryptBuffer(await enc.arrayBuffer());
            const ok = new TextDecoder().decode(dec) === canaryText;
            try { new Uint8Array(dec).fill(0); } catch (_) {}
            if (!ok) encryptionKey = null; // 🔒 Chiave incoerente: blocca (senza wipe, il verdetto lo darà il flusso sotto)
        } catch (_) {
            encryptionKey = null; // 🔒 Chiave inutilizzabile: richiede nuovo sblocco
        }
        if (encryptionKey !== null) return;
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
            /**
             * 🌡️⏱️ Applica un limite temporale massimo basato sull'idle dell'Event Loop durante
             * la verifica su disco del caveau per evitare blocchi su dispositivi sotto stress.
             */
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
                        // 🗝️ Qualsiasi materiale chiave valido: PIN (wrapped), legacy (master_key) o PRF → niente falsi wipe
                        const hasWrapped = await new Promise((resolve, reject) => {
                            const tx = db.transaction("keys", "readonly");
                            const st = tx.objectStore("keys");
                            const r1 = st.get("wrapped_master_key");
                            const r2 = st.get("master_key");
                            const r3 = st.get("prf_wrapped_master_key");
                            tx.oncomplete = () => resolve(!!(r1.result || r2.result || r3.result));
                            tx.onerror = () => reject(new Error("VAULT_KEY_READ_ERROR"));
                            tx.onabort = () => reject(new Error("VAULT_KEY_READ_ERROR"));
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

let lastVaultCheck = 0;
let isCanaryLock = false;
const CHECK_INTERVAL = 300000;
/**
 * ⏳🛡️🐺 Verifica l'integrità operativa del caveau e la validità temporale della sessione attiva,
 * ripristinando la chiave da `sessionKeyStore` se necessario ed eseguendo periodicamente
 * `deepVaultValidation` con semaforo anti-concorrenza (`isCanaryLock`).
 * @returns {Promise<boolean>} `true` se il caveau è sbloccato e integro, `false` altrimenti.
 */
const verifyVaultIntegrity = async () => {
    const now = Date.now();
    // 🔑 Single-flight restore: evita race al refresh offline e non cancella la sessione su miss temporaneo
    if (encryptionKey === null) {
        if (typeof ensureSessionRestored === 'function') {
            await ensureSessionRestored();
        } else {
            await getStoredKey(); // fallback
        }
    }
    if (encryptionKey === null) {
        lastVaultCheck = 0;
        // ⚠️ Non fare sessionKeyStore.clear() qui: un miss transitorio (IDB busy / SW appena riavviato)
        // non deve distruggere una sessione ancora valida. La scadenza TTL è già gestita in sessionKeyStore.get().
        return false;
    }
    // 🔑 REGOLA: chiave già in RAM → non invalidarla su errori I/O. Solo scadenza esplicita (null).
    const activeSession = await sessionKeyStore.get();
    if (activeSession === false) {
        // Errore transitorio di lettura: tieni la chiave in RAM, considera il caveau sbloccato
        return true;
    }
    if (activeSession === null) {
        // Sessione assente o scaduta per TTL (get ha già eventualmente purgato il record)
        encryptionKey = null;
        lastVaultCheck = 0;
        sessionRestorePromise = null;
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
 * (numero di iterazioni configurabile tramite CONFIG.PBKDF2_PIN_Interations, default 4500.000, SHA-256).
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
        : 450000;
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
let sessionExpiryTimer = null; // ⏱️ Timer di scadenza attiva del record di sessione su disco
const CLOCK_ROLLBACK_TOLERANCE_MS = 10 * 1000; // ⏱️ Tolleranza anti-falso positivo per micro-sync NTP/rete

// 🔒 Coordinamento blocco/ripristino: dopo un blocco nessuna lettura concorrente può riportare la chiave in RAM.
let vaultLockEpoch = 0;
let vaultLockInFlight = null;
/** 🔑⏳ Single-flight: una sola restore di sessione in volo (anti-race al riavvio SW / refresh offline). */
let sessionRestorePromise = null;
const purgeSessionKey = () => {
    vaultLockEpoch++;
    sessionRestorePromise = null; // 🔄 invalida restore in corso dopo lock/wipe
    const task = sessionKeyStore.clear().finally(() => {
        if (vaultLockInFlight === task) vaultLockInFlight = null;
    });
    vaultLockInFlight = task;
    return task;
};

/**
 * 🔑♻️ Ripristina la Master Key da sessionKeyStore (single-flight + retry).
 * Su Android/Chrome offline, dopo terminazione del SW IndexedDB spesso non è pronto
 * al primo tick: fino a 4 tentativi con backoff breve. Se fallisce, azzera la promise
 * così il fetch successivo può riprovare.
 * @returns {Promise<boolean>} true se encryptionKey è disponibile dopo il tentativo.
 */
const ensureSessionRestored = () => {
    if (encryptionKey !== null) return Promise.resolve(true);
    if (!sessionRestorePromise) {
        const epochAtStart = vaultLockEpoch;
        sessionRestorePromise = (async () => {
            const maxAttempts = 8;
            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                if (epochAtStart !== vaultLockEpoch) {
                    sessionRestorePromise = null;
                    return false;
                }
                try {
                    const got = await getStoredKey(null);
                    if (got && got !== false && encryptionKey !== null && epochAtStart === vaultLockEpoch) {
                        return true;
                    }
                } catch (_) {}
                if (attempt < maxAttempts) {
                    const waitMs = attempt === 1 ? 0 : Math.min(50, 15 * attempt);
                    if (waitMs) {
                        try {
                            await (typeof sleep === 'function' ? sleep(waitMs) : new Promise(r => setTimeout(r, waitMs)));
                        } catch (_) {}
                    }
                }
            }
            sessionRestorePromise = null;
            return encryptionKey !== null && epochAtStart === vaultLockEpoch;
        })();
    }
    return sessionRestorePromise;
};
Object.freeze(ensureSessionRestored);

/**
 * 🔑 True se Master Key in RAM oppure session key con TTL ancora valido (ripristinata da IDB).
 * @returns {Promise<boolean>}
 */
const ensureUnlockedOrRestoreSession = async () => {
    if (encryptionKey !== null) {
        // null = scaduta; false = errore I/O, tengo la chiave
        if (await sessionKeyStore.get() !== null) return true;
        encryptionKey = null;
        lastVaultCheck = 0;
        sessionRestorePromise = null;
        return false;
    }
    try { await ensureSessionRestored(); } catch (_) {}
    if (encryptionKey !== null) return true;
    try {
        const sess = await sessionKeyStore.get();
        if (sess && sess !== false) {
            encryptionKey = sess;
            if (typeof lastVaultCheck !== 'undefined') lastVaultCheck = Date.now();
            return true;
        }
    } catch (_) {}
    return encryptionKey !== null;
};
Object.freeze(ensureUnlockedOrRestoreSession);


const sessionKeyStore = {
    /**
     * 💾🔑⏳ Salva in IndexedDB la CryptoKey di sessione non esportabile, ancorando
     * l'istante di creazione (`createdAt`) e la scadenza temporale (`expiresAt`).
     * @param {CryptoKey|null} key - Chiave simmetrica non esportabile attiva in sessione.
     * @param {number} [ttlMs=SESSION_TTL_MS] - Durata della validità in millisecondi (default 10 minuti).
     * @param {ArrayBuffer|ArrayBufferView|null} [rawBytes=null] - Non più usato (mantenuto per compatibilità).
     * @returns {Promise<void>}
     */
    async set(key, ttlMs = SESSION_TTL_MS, rawBytes = null) {
        // Si salva la CryptoKey non esportabile: rawBytes resta in firma per i chiamanti, ma non viene scritto
        if (!key || key.extractable) return;

        let db = null;

        try {
            const safeTtl = (typeof ttlMs === "number" && Number.isFinite(ttlMs) && ttlMs > 0)
                ? ttlMs
                : SESSION_TTL_MS;

            const now = Date.now();
            db = await openVaultDB();
            await new Promise((res, rej) => {
                try {
                    const tx = db.transaction("keys", "readwrite");
                    const store = tx.objectStore("keys");
                    store.put(
                        { key, createdAt: now, expiresAt: now + safeTtl },
                        "session_wrapped_key"
                    );
                    store.delete("session_wrap_key"); // residuo del vecchio formato
                    tx.oncomplete = () => res();
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                } catch (err) {
                    rej(err);
                }
            });
            // ⏱️🧹 Scadenza ATTIVA: allo scadere del TTL il record viene cancellato dal disco anche se nessuno lo legge
            // (se il SW viene terminato prima, la pulizia avviene comunque in get()/verifyVaultIntegrity al riavvio).
            try {
                if (sessionExpiryTimer) clearTimeout(sessionExpiryTimer);
                sessionExpiryTimer = setTimeout(() => {
                    sessionExpiryTimer = null;
                    sessionKeyStore.clear().catch(() => {});
                }, safeTtl + 250);
            } catch (_) {}
        } catch (_) {
        } finally {
            if (db) {
                try { db.close(); } catch (_) {}
            }
        }
    },

    /**
     * 🔑⚙️ Recupera la chiave di sessione da IndexedDB se valida.
     * Se il TTL è superato o viene rilevato un rollback dell'orologio di sistema
     * (`Date.now() < createdAt - CLOCK_ROLLBACK_TOLERANCE_MS`), elimina il record e restituisce null.
     * @returns {Promise<CryptoKey|null|false>}
     *   - CryptoKey: sessione valida
     *   - null: assente o scaduta (TTL / clock rollback)
     *   - false: errore I/O transitorio (NON trattare come sessione scaduta)
     */
    async get() {
        let db = null;

        try {
            while (vaultLockInFlight) await vaultLockInFlight;
            const epochAtStart = vaultLockEpoch;
            db = await openVaultDB();
            const rec = await new Promise((res, rej) => {
                try {
                    const tx = db.transaction("keys", "readonly");
                    const r = tx.objectStore("keys").get("session_wrapped_key");
                    tx.oncomplete = () => res(r.result);
                    tx.onerror = () => rej(tx.error);
                    tx.onabort = () => rej(tx.error);
                } catch (err) {
                    rej(err);
                }
            });

            if (!rec) return null;

            // Record del vecchio formato (chiave grezza avvolta): si elimina, al prossimo sblocco si riscrive
            if (!rec.key) {
                await sessionKeyStore.clear();
                return null;
            }

            const now = Date.now();
            const isExpired = typeof rec.expiresAt === "number" && now > rec.expiresAt;
            const isClockRolledBack = typeof rec.createdAt === "number" && now < (rec.createdAt - CLOCK_ROLLBACK_TOLERANCE_MS);

            if (isExpired || isClockRolledBack) {
                await sessionKeyStore.clear();
                return null;
            }

            return epochAtStart === vaultLockEpoch ? rec.key : null;
        } catch (_) {
            // ⚠️ Errore I/O / IDB busy: NON equivale a sessione scaduta
            return false;
        } finally {
            if (db) {
                try { db.close(); } catch (_) {}
            }
        }
    },

    /**
     * 🧹🔑 Cancella in modo esplicito record di sessione (e l'eventuale residuo del vecchio formato) da IndexedDB.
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
 * 🧬🔢 CONTATORE TENTATIVI PASSKEY / BIOMETRIA ( PRF ) — SEPARATO e NON DISTRUTTIVO.
 * Un sensore rotto o un authenticator che fallisce NON deve mai portare al wipe del caveau:
 * dopo CONFIG.MAX_PRF_ATTEMPTS fallimenti la via biometrica viene solo SOSPESA e serve il PIN.
 * Il contatore si azzera: ✅ con uno sblocco PRF riuscito, ✅ con un PIN valido (getStoredKey / CHANGE_PIN), ✅ ri-registrando la passkey.
 */

const getMaxPrfAttempts = () => {
    const n = CONFIG?.MAX_PRF_ATTEMPTS;
    return (typeof n === 'number' && Number.isFinite(n) && n > 0) ? n : 9;
};
Object.freeze(getMaxPrfAttempts);

const getPrfMinIntervalMs = () => {
    const n = CONFIG?.PRF_MIN_INTERVAL_MS;
    return (typeof n === 'number' && Number.isFinite(n) && n >= 0) ? n : 500;
};
Object.freeze(getPrfMinIntervalMs);

let lastPrfAttemptAt = 0;

const touchPrfAttemptGate = (commit = true) => {
    const now = Date.now();
    const minMs = getPrfMinIntervalMs();
    if (minMs > 0 && lastPrfAttemptAt > 0) {
        const elapsed = now - lastPrfAttemptAt;
        if (elapsed < minMs) {
            return { allowed: false, waitMs: Math.max(0, minMs - elapsed) };
        }
    }
    if (commit) lastPrfAttemptAt = now;
    return { allowed: true, waitMs: 0 };
};
Object.freeze(touchPrfAttemptGate);

let failedPrfAttempts = 0; // fallback in RAM se IndexedDB non è scrivibile
/**
 * 🧬📖 Legge il numero corrente di tentativi WebAuthn PRF / Passkey falliti da IndexedDB
 * (con fallback al contatore volatile in RAM se il database non è disponibile).
 * @param {IDBDatabase|null} db - Connessione aperta al database `"PWA_Vault"`.
 * @returns {Promise<number>} Conteggio dei fallimenti PRF accumulati.
 */
const readPrfFailures = async (db) => {
    if (!db) return failedPrfAttempts;
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction("keys", "readonly");
            const req = tx.objectStore("keys").get("failed_prf_attempts");
            tx.oncomplete = () => resolve(Number.isFinite(req.result) ? req.result : 0);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    } catch (_) {
        return failedPrfAttempts;
    }
};
/**
 * 🧬⚠️ Incrementa il contatore non distruttivo dei tentativi WebAuthn PRF falliti
 * (raggiunto `CONFIG.MAX_PRF_ATTEMPTS` sospende solo la biometria senza mai cancellare il caveau).
 * @param {IDBDatabase|null} db - Connessione aperta al database `"PWA_Vault"`.
 * @returns {Promise<number>} Nuovo valore aggiornato dei tentativi PRF falliti.
 */
const registerPrfFailure = async (db) => {
    let next = 1;
    if (db) {
        try {
            next = await new Promise((resolve, reject) => {
                const tx = db.transaction("keys", "readwrite");
                const store = tx.objectStore("keys");
                const getReq = store.get("failed_prf_attempts");
                getReq.onsuccess = () => {
                    const n = (Number.isFinite(getReq.result) ? getReq.result : 0) + 1;
                    store.put(n, "failed_prf_attempts");
                    tx.oncomplete = () => resolve(n);
                    tx.onerror = () => reject(tx.error);
                    tx.onabort = () => reject(tx.error);
                };
                getReq.onerror = () => reject(getReq.error);
            });
        } catch (_) {
            next = failedPrfAttempts + 1;
        }
    } else {
        next = failedPrfAttempts + 1;
    }
    failedPrfAttempts = next;
    return next;
};
/**
 * 🧬✅ Azzera sia in RAM sia su IndexedDB il contatore dei fallimenti WebAuthn PRF
 * dopo uno sblocco valido (tramite PRF o PIN) o una nuova associazione credenziale.
 * @param {IDBDatabase|null} db - Connessione aperta al database `"PWA_Vault"` (opzionale).
 * @returns {Promise<void>}
 */
const resetPrfFailures = async (db) => {
    failedPrfAttempts = 0;
    let own = null;
    try {
        const target = db || (own = await openVaultDB());
        await new Promise((resolve) => {
            try {
                const tx = target.transaction("keys", "readwrite");
                tx.objectStore("keys").put(0, "failed_prf_attempts");
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
                tx.onabort = () => resolve();
            } catch (_) { resolve(); }
        });
    } catch (_) {
    } finally {
        if (own) { try { own.close(); } catch (_) {} }
    }
};

// ⏳ Errori PIN: 6 in tutto, con attesa crescente dopo i primi 5
const PIN_MAX_ATTEMPTS = 6;
const PIN_LOCK_MINUTES = Object.freeze([1, 5, 15, 30, 60]);
const pinLockDelayMs = (attempts) => attempts > 0
    ? PIN_LOCK_MINUTES[Math.min(attempts, PIN_LOCK_MINUTES.length) - 1] * 60 * 1000
    : 0;
// Millisecondi di attesa residui; mai oltre la durata prevista (orologio spostato indietro)
const getPinLockMs = async () => {
    let db = null;
    try {
        db = await openVaultDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction("keys", "readonly");
            const store = tx.objectStore("keys");
            const a = store.get("failed_pin_attempts");
            const u = store.get("pin_lock_until");
            tx.oncomplete = async () => {
                // 🚨 6 errori già registrati ma caveau ancora presente: completa la cancellazione
                if ((a.result || 0) >= PIN_MAX_ATTEMPTS) {
                    encryptionKey = null;
                    db.close();
                    try { await Destroy_ALL_Caches("PIN_BRUTE_FORCE_DETECTED"); } catch (_) {}
                    await new Promise((res) => {
                        const req = indexedDB.deleteDatabase("PWA_Vault");
                        req.onsuccess = req.onerror = req.onblocked = () => res();
                    });
                    resolve(60 * 60 * 1000);
                    return;
                }
                resolve(Math.max(0, Math.min((u.result || 0) - Date.now(), pinLockDelayMs(a.result || 0))));
            };
            tx.onerror = tx.onabort = () => reject(tx.error);
        });
    } catch (_) {
        return 0;
    } finally {
        if (db) { try { db.close(); } catch (_) {} }
    }
};
const pinWaitText = (ms) => `Riprova tra ${Math.ceil(ms / 60000)} min.`;

/**
 * ✅🔢 Azzera il contatore persistente e in RAM dei PIN errati dopo un accesso riuscito.
 * @param {IDBDatabase|null} db - Connessione già aperta.
 * @returns {Promise<void>}
 */
const resetPinFailures = async (db) => {
    failedPinAttempts = 0;
    if (!db) return;
    await new Promise((resolve) => {
        try {
            const tx = db.transaction("keys", "readwrite");
            tx.objectStore("keys").put(0, "failed_pin_attempts");
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
        } catch (_) { resolve(); }
    });
};
Object.freeze(resetPinFailures);

/**
 * 🚨🔢 UNICO PUNTO DI CONTEGGIO DEI PIN ERRATI (lockout condiviso)
 * Incrementa in modo persistente 'failed_pin_attempts'; al 6° errore avvia la Tabula Rasa.
 * Usato da getStoredKey, CHANGE_PIN e REGISTER_PRF: nessuna via laterale per il brute force.
 * @param {IDBDatabase|null} db - Connessione già aperta (se null, ripiega sul contatore in RAM).
 * @returns {Promise<number>} Numero di tentativi falliti correnti.
 */
const registerPinFailure = async (db) => {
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
                            store.put(Date.now() + pinLockDelayMs(next), "pin_lock_until");
                        tx.oncomplete = () => resolve(next);
                        tx.onerror = () => reject(tx.error);
                        tx.onabort = () => reject(tx.error);
                    };
                    getReq.onerror = () => reject(getReq.error);
                } catch (err) { reject(err); }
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

    if (currentAttempts >= PIN_MAX_ATTEMPTS) {
        console.error("🚨 SW: 6 tentativi PIN falliti! Tabula Rasa totale di sicurezza.");
        encryptionKey = null;
        (async () => {
            try {
                await Destroy_ALL_Caches("PIN_BRUTE_FORCE_DETECTED");
                await new Promise((res) => {
                    const req = indexedDB.deleteDatabase("PWA_Vault");
                    req.onsuccess = () => res();
                    req.onerror = () => res();
                    req.onblocked = () => res();
                });
            } catch (_) {}
        })();
    }
    return currentAttempts;
};

/**
 * 🔑 GESTIONE STORAGE CHIAVI: Estrazione e Clonazione Strutturata (Key Wrapped & PIN Protected).
 * Recupera l'oggetto CryptoKey opaco da IndexedDB tramite sblocco PIN o ripristina la chiave
 * di sessione ancora valida tramite sessionKeyStore, bonificando i buffer temporanei
 * (inclusi quelli del test canarino) in RAM al termine delle operazioni.
 * @param {Uint8Array|null} [pinBytes=null] - Byte del PIN opzionali per setup o sblocco.
 * @returns {Promise<CryptoKey|null|boolean|string>} L'istanza della chiave simmetrica non esportabile (extractable: false), oppure `"WIPED"` / `false` / `null`.
 */
const getStoredKey = async (pinBytes = null) => {
    if (!pinBytes && encryptionKey !== null) return encryptionKey;

    if (!pinBytes) {
        const epochAtStart = vaultLockEpoch;
        const restored = await sessionKeyStore.get();
        // false = errore I/O transitorio → propagare false (NON = sessione scaduta)
        // Critico su Chrome Android: IDB busy al risveglio SW non deve forzare PIN
        if (restored === false) return false;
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
    let pinRejected = false; // 🚩 true SOLO se la decrypt del wrapped key fallisce (PIN errato certo)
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
        // 🎯 Solo il fallimento di QUESTA decrypt prova che il PIN è sbagliato (fix anti-DoS: errori transitori non contano)
        let unwrappedRaw;
        try {
            unwrappedRaw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, kek, ciphertext);
        } catch (decErr) {
            pinRejected = true;
            throw decErr;
        }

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
        failedPrfAttempts = 0; // ✅ PIN valido: si riabilita anche la biometria

        // Resetta i tentativi falliti persistenti nello store (PIN + Passkey/Biometria)
        await new Promise((resolve) => {
            try {
                const tx = db.transaction("keys", "readwrite");
                tx.objectStore("keys").put(0, "failed_pin_attempts");
                tx.objectStore("keys").put(0, "failed_prf_attempts");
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

        // 🛟 Errore transitorio (DB non apribile, quota, ecc.): NON è un PIN errato → niente tentativo, niente wipe
        if (!pinRejected) {
            console.warn("⚠️ SW: Errore non legato al PIN in getStoredKey, tentativo non conteggiato.");
            return false;
        }

        // 🚨 Unico percorso lockout PIN (allineato a CHANGE_PIN / REGISTER_PRF)
        const currentAttempts = await registerPinFailure(db);
        if (currentAttempts >= PIN_MAX_ATTEMPTS) {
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

// 🔑🚀 Eager restore all'avvio dello script SW (anche senza evento activate).
// Quando Chrome termina il SW e lo riattiva su un fetch offline, activate NON rifà:
// solo lo script viene rivalutato. Avviare qui il restore fa guadagnare tempo prima del navigate.
try {
    if (typeof ensureSessionRestored === 'function') {
        ensureSessionRestored().catch(() => {});
    }
} catch (_) {}

/**
 * 🔐 ARCHITETTURA BUNKER: Cifratura asincrona dei flussi di memoria.
 * Cifra un Blob tramite algoritmo simmetrico AES-GCM a 256 bit usando una chiave dedicata
 * opzionale (es. durante un ciclo di sync attivo) oppure la `encryptionKey` attiva in RAM,
 * ripulendo i buffer temporanei in RAM tramite `.fill(0)`.
 * @param {Blob} blob - Il file binario grezzo da sottoporre a cifratura.
 * @param {CryptoKey|null} [overrideKey=null] - Chiave AES-GCM opzionale dedicata al flusso corrente (es. sync attivo); se assente usa `encryptionKey`.
 * @returns {Promise<Blob>} Il pacchetto protetto unificato contenente [12B IV + Ciphertext].
 */
const encryptBlob = async (blob, overrideKey = null, additionalData = null) => {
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
            { name: "AES-GCM", iv: iv, ...(additionalData && { additionalData }) },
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
const decryptBuffer = async (buffer, additionalData = null) => {
    if (!encryptionKey) {
        throw new Error("CRYPTO_KEY_UNAVAILABLE_IN_RAM");
    }
    let data = new Uint8Array(buffer);
    try {
        const iv = data.subarray(0, 12);
        const ciphertext = data.subarray(12);

        return await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: iv, ...(additionalData && { additionalData }) },
            encryptionKey,
            ciphertext
        );
    } catch (err) {
        console.error("❌🛡️ SW: Fallimento decrittazione.\nDati non integri o chiave errata.");
        throw new Error("VAULT_LOCKED_DECRYPTION", { cause: err });
    } finally {
        // 🚨 ZERO-TRUST: Distruzione perentoria del buffer cifrato originale in ogni percorso di uscita
        if (data) {
            try { data.fill(0); } catch (_) {}
            data = null;
        }
    }
};
Object.freeze(decryptBuffer);

/**
 * 🔗🔐 AAD del Bunker: lega il testo cifrato al percorso e al Content-Type della voce.
 * Le voci nuove portano 'X-PWA-AAD: 1'. Togliere l'header non le degrada: GCM fallisce.
 */
const bunkerAad = (path, contentType) => new TextEncoder().encode(JSON.stringify([
    'bunker:v1',
    new URL(path, self.location.origin).pathname.replace(/\/+/g, '/'),
    contentType || ''
]));
Object.freeze(bunkerAad);

// Ogni lettura dal Bunker verifica percorso e Content-Type: nessun formato senza AAD
const decryptCached = (buffer, response, path) => decryptBuffer(buffer, bunkerAad(path, response.headers.get('Content-Type')));
Object.freeze(decryptCached);

// 🛡️ Nel Bunker vale solo una voce cifrata E legata al proprio percorso
const isSealed = (r) => Boolean(r) && r.headers.get('X-PWA-Encrypted') === 'true' && r.headers.get('X-PWA-AAD') === '1';
Object.freeze(isSealed);

const matchSealed = async (cache, path) => {
    const found = await cache.match(path, { ignoreSearch: true });
    if (!found || isSealed(found)) return found;
    await cache.delete(path, { ignoreSearch: true });
    console.warn('⚠️ SW: Voce non conforme rimossa dal Bunker: ' + path);
    return undefined;
};
Object.freeze(matchSealed);

// 📦 Magazzino (in chiaro): si sposta anche a caveau chiuso
const moveUserCache = async () => {
    // Dalla versione più recente: se una voce esiste già, la copia più vecchia non la sovrascrive
    for (const name of CONFIG.legacyUserCacheNames) {
        if (!(await caches.has(name))) continue;
        const from = await caches.open(name);
        const to = await caches.open(CONFIG.userCacheName);
        for (const request of await from.keys()) {
            if (!(await to.match(request))) await to.put(request, await from.match(request));
            await from.delete(request);
        }
        await caches.delete(name);
    }
};
Object.freeze(moveUserCache);

// ♻️ Sposta il Bunker nella cache 8.1 una sola volta, a caveau aperto
const MIGRATION_FLAG = 'bunker_v811_migrated';
let bunkerMigration = null;
let bunkerMigrated = false;
const migrateBunker = () => {
    if (bunkerMigrated) return Promise.resolve();
    if (bunkerMigration) return bunkerMigration;
    bunkerMigration = (async () => {
        const db = await openVaultDB();
        const flag = (mode, op) => new Promise((res, rej) => {
            const tx = db.transaction('keys', mode);
            const req = op(tx.objectStore('keys'));
            tx.oncomplete = () => res(req.result);
            tx.onerror = tx.onabort = () => rej(tx.error);
        });
        try {
            // Già fatta: una vecchia cache ricomparsa dopo non viene più importata
            if (await flag('readonly', (st) => st.get(MIGRATION_FLAG))) {
                for (const name of CONFIG.legacyCacheNames) await caches.delete(name);
                bunkerMigrated = true;
                return;
            }
            if (!encryptionKey) return;
            let complete = true;
            for (const name of CONFIG.legacyCacheNames) {
                if (!(await caches.has(name))) continue;
                const from = await caches.open(name);
                const to = await caches.open(CONFIG.cacheName);
                // La vecchia cache non resta mai vuota: il watchdog dell'SDK la scambierebbe per un wipe
                const drop = async (r) => { if ((await from.keys()).length > 1) await from.delete(r); };
                for (const request of await from.keys()) {
                    if (!encryptionKey) return;
                    if (isSealed(await to.match(request))) { await drop(request); continue; }
                    const old = await from.match(request);
                    // Le voci in chiaro non si importano
                    if (old?.headers.get('X-PWA-Encrypted') !== 'true') { await drop(request); continue; }
                    let response = old.clone();
                    if (!isSealed(old)) {
                        const type = old.headers.get('Content-Type') || '';
                        let plain;
                        try {
                            plain = await decryptBuffer(await old.arrayBuffer());
                        } catch (_) {
                            if (!encryptionKey) return;
                            await drop(request); // illeggibile con questa chiave
                            continue;
                        }
                        try {
                            const plainBlob = new Blob([plain], { type });
                            new Uint8Array(plain).fill(0);
                            const headers = new Headers(old.headers);
                            headers.set('X-PWA-AAD', '1');
                            response = new Response(await encryptBlob(plainBlob, null, bunkerAad(request.url, type)), { status: 200, headers });
                        } catch (_) { complete = false; continue; }
                    }
                    try {
                        await to.put(request, response);
                        await drop(request);
                    } catch (_) { complete = false; } // spazio esaurito: si riprova
                }
                if (complete) await caches.delete(name);
            }
            if (complete) {
                await flag('readwrite', (st) => st.put(true, MIGRATION_FLAG));
                bunkerMigrated = true;
            }
        } finally {
            db.close();
        }
    })().catch(() => {}).finally(() => { bunkerMigration = null; });
    return bunkerMigration;
};
Object.freeze(migrateBunker);


/** v2.1
 * 🧬 INTEGRITÀ FORENSE & IMPRONTA USER-CACHE: Calcolo e Verifica Checksum.
 * Genera l'hash esadecimale di un Blob (compatibilità piena con chiamata classica a 1-2 argomenti)
 * oppure calcola/verifica un'impronta vincolata a contesto (path, MIME, timestamp/Last-Modified)
 * e a un separatore di dominio deterministico compatibile con il TTL di `userCache` (7d o configurato),
 * senza IV statico né dipendenza dalla Master Key in RAM.
 * Garantisce la bonifica immediata dei buffer binari in RAM tramite `.fill(0)` e la protezione
 * anti-timing in caso di errore.
 * @param {Blob} blob - Flusso binario grezzo su cui calcolare o verificare l'impronta.
 * @param {string} [algo='SHA-256'] - Algoritmo di digest Web Crypto ('SHA-256' | 'SHA-384' | 'SHA-512').
 * @param {Object|null} [options=null] - Opzioni opzionali per modalità avanzata:
 *   - `mode`: `'digest'` (default) | `'sign'` | `'verify'`
 *   - `expectedHash`: stringa esadecimale attesa (obbligatoria quando `mode === 'verify'`)
 *   - `context`: `{ path?: string, type?: string, date?: string, lastMod?: string }`
 *   - `useVaultSalt`: boolean (default `true`, abilita il separatore di dominio contestuale)
 * @returns {Promise<string|boolean|null>} Hash hex, `true`/`false` in modalità `'verify'`, oppure `null` in caso di errore.
 */
const getHash = async (blob, algo = 'SHA-256', options = null) => {
    let buffer = null;
    let hashBuffer = null;
    let saltInputBuf = null;
    let saltDigestBuf = null;

    const mode = options?.mode || 'digest';
    const context = options?.context || null;
    const expectedHash = typeof options?.expectedHash === 'string'
        ? options.expectedHash.trim().toLowerCase()
        : '';
    const useVaultSalt = options?.useVaultSalt !== false;

    /**
     * 🧹🧬 Bonifica con zero-fill tutti i buffer binari temporanei allocati durante il calcolo
     * o la verifica dell'impronta digitale (`buffer`, `hashBuffer`, `saltInputBuf`, `saltDigestBuf`).
     * @returns {void}
     */
    const wipeSensitiveBuffers = () => {
        if (buffer instanceof ArrayBuffer) {
            try { new Uint8Array(buffer).fill(0); } catch (_) {}
            buffer = null;
        }
        if (hashBuffer instanceof ArrayBuffer) {
            try { new Uint8Array(hashBuffer).fill(0); } catch (_) {}
            hashBuffer = null;
        }
        if (saltInputBuf instanceof ArrayBuffer) {
            try { new Uint8Array(saltInputBuf).fill(0); } catch (_) {}
            saltInputBuf = null;
        }
        if (saltDigestBuf instanceof ArrayBuffer) {
            try { new Uint8Array(saltDigestBuf).fill(0); } catch (_) {}
            saltDigestBuf = null;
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
        try { new Uint8Array(hashBuffer).fill(0); } catch (_) {}
        hashBuffer = null;

        // ⚡ Modalità standard retrocompatibile (senza contesto né modalità firma/verifica)
        if (!context && mode === 'digest') {
            return payloadHex;
        }

        // 🧩 FASE 2: Separatore di dominio deterministico (niente AES-GCM con IV statico)
        const pathPart = String(context?.path || '').trim();
        const typePart = String(context?.type || '').trim().toLowerCase();
        const datePart = String(context?.date || '').trim();
        const lastModPart = String(context?.lastMod || '').trim();

        let domainSaltHex = '';
        if (useVaultSalt) {
            const domainMaterial = `PANZER_USERCACHE_V2|${pathPart}|${typePart}`;
            saltInputBuf = new TextEncoder().encode(domainMaterial).buffer;
            saltDigestBuf = await crypto.subtle.digest(algo, saltInputBuf);
            try { new Uint8Array(saltInputBuf).fill(0); } catch (_) {}
            saltInputBuf = null;

            domainSaltHex = Array.from(new Uint8Array(saltDigestBuf))
                .map(b => b.toString(16).padStart(2, '0'))
                .join('');
            try { new Uint8Array(saltDigestBuf).fill(0); } catch (_) {}
            saltDigestBuf = null;
        }

        // 🧩 FASE 3: Composizione canonica vincolata a percorso, MIME, data/Last-Modified e dominio
        const canonicalString = [
            'v2',
            payloadHex,
            pathPart,
            typePart,
            datePart,
            lastModPart,
            domainSaltHex
        ].join('|');

        const canonicalBytes = new TextEncoder().encode(canonicalString);
        const finalDigestBuf = await crypto.subtle.digest(algo, canonicalBytes);
        canonicalBytes.fill(0);

        const computedHex = Array.from(new Uint8Array(finalDigestBuf))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
        try { new Uint8Array(finalDigestBuf).fill(0); } catch (_) {}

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
 * Analizza le intestazioni di tracciabilità 'X-PWA-Date' per eliminare dal Magazzino i file che hanno superato il Time-To-Live massimo di X giorni
 * (`CONFIG.userCacheTTL`, default 7). Con `CONFIG.userCacheEnabled === false` forza wipe totale del Magazzino.
 * In caso di saturazione dello storage (QuotaExceededError) o comando di sicurezza, esegue d'ufficio la tabula rasa radicale dell'intera userCache.
 * @param {boolean} [forceAll=false] - Se impostato su true, forza l'azzeramento perentorio e immediato di tutto il Magazzino senza controlli temporali.
 * @returns {Promise<void>}
 */
const cleanUserCache = async (forceAll = false) => {
    try {
        const cacheName = CONFIG.userCacheName || CONFIG.CACHE_NAME;
        // 📦🔓 Magazzino spento → sempre wipe completo (niente residui offline in chiaro)
        const mustWipeAll = forceAll || CONFIG.userCacheEnabled === false;
        const rawTtl = CONFIG.userCacheTTL;
        const ttlDays = (typeof rawTtl === 'number' && Number.isFinite(rawTtl) && rawTtl > 0) ? rawTtl : 7;
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        const now = Date.now();
        const maxAge = (ttlDays * 24 * 60 * 60 * 1000);
        let purged = 0;

        for (const request of requests) {
            if (mustWipeAll) {
                await cache.delete(request);
                purged++;
                continue;
            }

            const response = await cache.match(request);
            if (!response) continue;

            const dateHdr = response.headers.get('X-PWA-Date');
            const parsed = dateHdr ? parseInt(dateHdr, 10) : NaN;

            // 📜 Entry con X-PWA-Date valido: elimina se oltre TTL
            if (Number.isFinite(parsed) && parsed > 0 && (now - parsed) > maxAge) {
                console.info(`📜📦 SW: TTL Scaduto (${ttlDays}d), Del: ${request.url}`);
                await cache.delete(request);
                purged++;
                continue;
            }

            // 🧾 Entry legacy senza data di tracciabilità: non toccare (evita wipe accidentale di asset ancora validi)
            // ma se manca anche X-PWA-Hash è sospetta/vecchia → purga cautelativa
            if (!Number.isFinite(parsed) || parsed <= 0) {
                const hasHash = Boolean(response.headers.get('X-PWA-Hash'));
                if (!hasHash) {
                    console.info(`📜📦 SW: Entry Magazzino senza X-PWA-Date/Hash, Del: ${request.url}`);
                    await cache.delete(request);
                    purged++;
                }
            }
        }
        if (mustWipeAll) {
            console.info(`🧹 SW: UserCache svuotata (${purged} entry). forceAll=${forceAll} enabled=${CONFIG.userCacheEnabled !== false}`);
        } else if (purged > 0) {
            console.info(`📜📦 SW: TTL Magazzino — eliminate ${purged} entry scadute (TTL=${ttlDays}d).`);
        }
        lastUserCacheCleanAt = Date.now();
    } catch (e) {
        // ⚠️🏴‍☠️ LOG ANTI-PROFILING: Segnalazione protetta di errore durante la manutenzione della cache
        console.warn("⚠️ SW: Errore durante la pulizia cache utente", createCleanError("CacheWipeError", "Fallimento nell'esecuzione di cleanUserCache"));
    }
};
Object.freeze(cleanUserCache);

/** ⏱️ Throttle: ultima passata TTL Magazzino (ms epoch) */
let lastUserCacheCleanAt = 0;
let userCacheCleanInFlight = null;

/**
 * 🧹⏱️ Purga TTL Magazzino con throttle (`CONFIG.userCacheTTLCheckIntervalMs`, default 1h).
 * Idempotente e safe da chiamare su ogni fetch via `event.waitUntil`.
 * @param {boolean} [force=false] - Ignora il throttle (es. dopo sblocco vault o test orologio).
 * @returns {Promise<void>}
 */
const maybeCleanUserCache = async (force = false) => {
    try {
        const interval = (typeof CONFIG.userCacheTTLCheckIntervalMs === 'number' && CONFIG.userCacheTTLCheckIntervalMs >= 0)
            ? CONFIG.userCacheTTLCheckIntervalMs
            : (60 * 60 * 1000);
        const now = Date.now();
        if (!force && interval > 0 && (now - lastUserCacheCleanAt) < interval) {
            return;
        }
        if (userCacheCleanInFlight) {
            return userCacheCleanInFlight;
        }
        userCacheCleanInFlight = (async () => {
            try {
                await cleanUserCache(CONFIG.userCacheEnabled === false);
            } finally {
                userCacheCleanInFlight = null;
            }
        })();
        return userCacheCleanInFlight;
    } catch (_) {
        userCacheCleanInFlight = null;
    }
};
Object.freeze(maybeCleanUserCache);

/** v2.6
 * 🖥️🚨 INTERFACCIA DI CORTESIA: Generatore Statico Fallback Digitale (503).
 * Personalizzabile da app → SDK → SW (`UI_THEME.error` / SET_UI_THEME).
 * Colori bordo/SVG/testi/bottoni tematici + textarea segnalazione e mailto con nonce monouso.
 * Include doppio fallback (SW + browser onerror) sull'SVG di emergenza.
 * @param {Blob|string|null} logoBlob - Blob del logo Ente; se null o corrotto usa SVG di emergenza tematico.
 * @param {string} failedPath - URI della risorsa che ha generato il blocco.
 * @returns {Promise<Response>} HTML di cortesia con header di sicurezza.
 */
const generateErrorPage = async (logoBlob, failedPath) => {
    const theme = (typeof UI_THEME !== 'undefined' && UI_THEME.error) ? UI_THEME.error : {};
    const colors = theme.colors || {};
    const bodyBg = colors.bodyBg || '#000000';
    const borderCol = colors.boxBorder || '#ff4444';
    const headingCol = colors.heading || borderCol;
    const mutedCol = colors.textMuted || '#aaaaaa';
    const rawSvgStroke = typeof colors.svgStroke === 'string' ? colors.svgStroke.trim() : '';
    const svgStroke = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(rawSvgStroke)
        ? rawSvgStroke
        : (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(borderCol) ? borderCol : '#ff4444');
    const inputBg = colors.inputBg || '#111111';
    const inputBorder = colors.inputBorder || '#333333';
    const inputText = colors.inputText || '#ffffff';
    const btnBg = colors.btnBg || '#2563eb';
    const btnText = colors.btnText || '#ffffff';

    const svgRaw =
        '<svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="' + svgStroke +
        '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' +
        '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';

    let svgNewLogo;
    try {
        svgNewLogo = 'data:image/svg+xml;base64,' + btoa(svgRaw);
    } catch (_) {
        svgNewLogo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgRaw);
    }

    let imgContent = svgNewLogo;

    if (typeof Blob !== 'undefined' && logoBlob instanceof Blob && logoBlob.size > 0) {
        try {
            const candidate = await new Promise((res, rej) => {
                const r = new FileReader();
                r.onloadend = () => (typeof r.result === 'string' && r.result.startsWith('data:image/')
                    ? res(r.result)
                    : rej(new Error('InvalidImageDataUrl')));
                r.onerror = () => rej(new Error('ReadFailed'));
                r.readAsDataURL(logoBlob);
            });
            imgContent = candidate;
        } catch (e) {
            if (typeof createCleanError === 'function') {
                console.warn('⚠️ SW: ErrorPage B64 Not Blob...', createCleanError('AssetLoadingError', 'Fallimento decodifica risorsa grafica di fallback'));
            } else {
                console.warn('⚠️ SW: ErrorPage B64 Not Blob...');
            }
            imgContent = svgNewLogo;
        }
    }

    const maxPathLen = (typeof CONFIG !== 'undefined' && Number.isFinite(Number(CONFIG.MAX_PATH_LENGTH)))
        ? Number(CONFIG.MAX_PATH_LENGTH) : 200;

    let decodedPath = '???';
    try { decodedPath = decodeURIComponent(failedPath || '???').slice(0, maxPathLen); }
    catch (e) { decodedPath = 'URI non valido'; }

    const fallbackEscapeHtml = (str) => String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    const safePath = typeof escapeHtml === 'function' ? escapeHtml(decodedPath) : fallbackEscapeHtml(decodedPath);
    const pageTitle = fallbackEscapeHtml(theme.pageTitle || 'Risorsa non disponibile (503)');
    const headingIt = fallbackEscapeHtml(theme.headingIt || 'Risorsa non disponibile 📡❌');
    const headingEn = fallbackEscapeHtml(theme.headingEn || 'Resource not available 📡❌');
    const reportLabel = fallbackEscapeHtml(theme.reportLabel || '📝 Segnala il problema (opzionale)');
    const reportPlaceholder = fallbackEscapeHtml(theme.reportPlaceholder || 'Descrivi brevemente cosa stavi cercando...');
    const sendEmailBtn = fallbackEscapeHtml(theme.sendEmailBtn || '📧 Invia segnalazione via email');
    const emailSubject = theme.emailSubject || 'Segnalazione risorsa non disponibile - PWA PA';
    const emailTo = (typeof theme.emailTo === 'string' ? theme.emailTo : '').replace(/[^\w@.\-+]/g, '');

    // 🔐 CSP nonce (style+script) + nonce monouso per la segnalazione email
    const cspNonceBytes = crypto.getRandomValues(new Uint8Array(16));
    const cspNonce = btoa(String.fromCharCode(...cspNonceBytes));
    cspNonceBytes.fill(0);
    const nonceBytes = crypto.getRandomValues(new Uint8Array(12));
    const reportNonce = Array.from(nonceBytes).map(b => b.toString(16).padStart(2, '0')).join('');
    nonceBytes.fill(0);

    // 🎨 Solo colori CSS sicuri in interpolazione (difesa in profondità, tema già validato a monte)
    const safeCssColor = (v, fallback) => {
        const s = (typeof v === 'string' ? v : '').trim();
        if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s)) return s;
        if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(0|0?\.\d+|1(\.0)?)\s*)?\)$/.test(s)) return s;
        return fallback;
    };
    const cssBodyBg = safeCssColor(bodyBg, '#000000');
    const cssBorderCol = safeCssColor(borderCol, '#ff4444');
    const cssHeadingCol = safeCssColor(headingCol, cssBorderCol);
    const cssMutedCol = safeCssColor(mutedCol, '#aaaaaa');
    const cssInputBg = safeCssColor(inputBg, '#111111');
    const cssInputBorder = safeCssColor(inputBorder, '#333333');
    const cssInputText = safeCssColor(inputText, '#ffffff');
    const cssBtnBg = safeCssColor(btnBg, '#2563eb');
    const cssBtnText = safeCssColor(btnText, '#ffffff');
    // src attributo: evita rottura di virgolette su data-URL anomali
    const safeImgSrc = String(imgContent || '').replace(/"/g, '');

    const scriptBody = (
        '(function(){' +
        'var img=document.getElementById("err-logo"),fb=' + JSON.stringify(svgNewLogo) + ';' +
        'if(img){' +
        'var applyFb=function(){if(img.src!==fb){img.onerror=null;img.src=fb;}};' +
        'img.addEventListener("error",applyFb,{once:true});' +
        'if(img.complete&&img.naturalWidth===0){applyFb();}' +
        '}' +
        'var used=false,btn=document.getElementById("rbtn"),ta=document.getElementById("rta");' +
        'if(!btn||!ta)return;var n=' + JSON.stringify(reportNonce) + ',subj=' + JSON.stringify(emailSubject) +
        ',to=' + JSON.stringify(emailTo) + ',path=' + JSON.stringify(decodedPath) + ';' +
        'btn.addEventListener("click",function(){if(used)return;used=true;btn.disabled=true;' +
        'var body=encodeURIComponent("Nonce: "+n+"\\nPath: "+path+"\\nUA: "+(navigator.userAgent||"")+"\\n\\n"+(ta.value||"").slice(0,2000));' +
        'try{location.href="mailto:"+encodeURIComponent(to)+"?subject="+encodeURIComponent(subj)+"&body="+body;}catch(_){}' +
        'setTimeout(function(){used=false;btn.disabled=false;},1500);});' +
        '})();'
    ).replace(/</g, '\\u003c');

    const html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
        '<title>' + pageTitle + '</title><style nonce="' + cspNonce + '">' +
        '*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0;width:100%;min-height:100vh;min-height:100dvh;' +
        'background:' + cssBodyBg + ';color:#fff;font-family:system-ui,-apple-system,sans-serif}' +
        'body{display:flex;justify-content:center;align-items:center;padding:12px;overflow-x:hidden;overflow-y:auto}' +
        '.box{width:100%;max-width:960px;min-height:calc(100vh - 24px);min-height:calc(100dvh - 24px);' +
        'border:2px solid ' + cssBorderCol + ';border-radius:10px;display:flex;flex-direction:column;justify-content:center;' +
        'align-items:center;text-align:center;padding:24px 16px;gap:8px}' +
        'h2{color:' + cssHeadingCol + ';margin:4px 0;font-size:clamp(1.05rem,2.5vw,1.45rem);line-height:1.3}' +
        'small{color:' + cssMutedCol + ';margin-top:12px;font-size:clamp(0.65rem,1.8vw,0.8rem);line-height:1.4;' +
        'word-break:break-word;overflow-wrap:anywhere;max-width:100%;border-top:1px solid #222;padding-top:12px}' +
        'img{max-width:140px;width:auto;height:auto;max-height:26dvh;margin-bottom:14px;object-fit:contain}' +
        '.report{width:100%;max-width:520px;margin-top:16px;text-align:left}' +
        'label{display:block;color:' + cssMutedCol + ';font-size:0.85rem;margin-bottom:6px}' +
        'textarea{width:100%;min-height:88px;resize:vertical;background:' + cssInputBg + ';border:1px solid ' + cssInputBorder +
        ';color:' + cssInputText + ';border-radius:8px;padding:10px;font-family:inherit;font-size:0.9rem}' +
        'button{margin-top:10px;width:100%;padding:12px;border:none;border-radius:8px;background:' + cssBtnBg +
        ';color:' + cssBtnText + ';font-weight:700;font-size:0.95rem;cursor:pointer}button:disabled{opacity:.6;cursor:not-allowed}' +
        '</style></head><body><div class="box"><img id="err-logo" src="' + safeImgSrc + '" alt="Icona avviso">' +
        '<h2>' + headingIt + '</h2><h2>' + headingEn + '</h2><small>📄❌ ' + safePath + '</small>' +
        '<div class="report"><label for="rta">' + reportLabel + '</label>' +
        '<textarea id="rta" maxlength="2000" placeholder="' + reportPlaceholder + '"></textarea>' +
        '<button id="rbtn" type="button">' + sendEmailBtn + '</button></div></div>' +
        '<script nonce="' + cspNonce + '">' + scriptBody + '</script></body></html>';

    return new Response(html, {
        status: 503,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': "default-src 'none'; script-src 'nonce-" + cspNonce + "'; style-src 'nonce-" + cspNonce + "'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'no-store, private',
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()'
        }
    });
};
Object.freeze(generateErrorPage);

/** v2.5
 * 🔐🪖 INTERFACCIA DI SBLOCCO: Generatore Pagina Caveau Bloccato (PIN + Passkey).
 * Rilascia al frontend una pagina HTML autonoma, generata dal Service Worker, quando una risorsa
 * HTML cifrata nel Bunker non può essere decifrata perché la Master Key non è in RAM.
 * Replica l'aspetto del modale PIN dell'SDK e dialoga col SW via IPC
 * ('SUBMIT_PIN', 'GET_PRF_CONFIG', 'UNLOCK_PRF'): a sblocco avvenuto ricarica la pagina,
 * il SW decifra il vero documento e l'applicazione riparte normalmente.
 * Lo script inline è autorizzato da un nonce crittografico casuale per ogni risposta (CSP strict).
 * @returns {Response} Flusso HTML di sblocco iniettato con header di sicurezza.
 */
/**
 * 🔑👀 Legge solo createdAt/expiresAt della session key (niente decrypt).
 * @returns {Promise<'alive'|'expired'|'absent'|'unknown'>}
 */
const generateUnlockPage = () => {
    const nonceBytes = crypto.getRandomValues(new Uint8Array(16));
    const nonce = btoa(String.fromCharCode(...nonceBytes));
    nonceBytes.fill(0);

    const th = (typeof UI_THEME !== 'undefined' && UI_THEME.unlock) ? UI_THEME.unlock : {};
    const UI_STRINGS = Object.freeze({
        pageTitle: th.pageTitle || 'Sblocco Caveau',
        heroEmoji: th.heroEmoji || '🔐🪖',
        heading: th.heading || 'SICUREZZA BUNKER PA',
        entityName: th.entityName || 'Comune Generico',
        promptUnlock: th.promptUnlock || '🔒🔑 Inserisci il PIN per sbloccare il caveau:',
        pinPlaceholder: th.pinPlaceholder || 'Inserisci PIN (16-32 caratteri)',
        clearTitle: th.clearTitle || 'Svuota campo',
        clearLabel: th.clearLabel || '✕',
        prfButton: th.prfButton || '🔐🧬 Entra con Passkey / Biometria',
        unlockButton: th.unlockButton || 'Sblocca Caveau',
        checkingSession: th.checkingSession || '⏳🔐 Verifica sessione in corso...',
        sessionRestored: th.sessionRestored || '✅ Sessione già attiva. Ricarico...',
        wipedError: th.wipedError || '🚨💣 6 tentativi falliti! La stiva è stata distrutta per sicurezza.',
        wrongPinError: th.wrongPinError || '❌🔒 PIN errato. Riprova.',
        prfFallbackError: th.prfFallbackError || '🔐 Passkey non disponibile o annullata: inserisci il PIN.',
        pinLengthWarning: th.pinLengthWarning || '⚠️🔢 Inserisci un PIN valido (da 16 a 32 caratteri).',
        noControllerWarning: th.noControllerWarning || '⚠️ Controller non attivo. Ricarica la pagina.',
        checkingPin: th.checkingPin || '⏳ Verifica PIN...',
        sendPinError: th.sendPinError || '⚠️ Errore invio PIN al Service Worker.',
        checkingPrf: th.checkingPrf || '⏳ Verifica Passkey / Biometria...',
        prfUnavailableWarning: th.prfUnavailableWarning || '🔐 Passkey non disponibile: inserisci il PIN.',
        prfCancelledWarning: th.prfCancelledWarning || '⚠️ Passkey annullata: inserisci il PIN.',
        prfLockedWarning: th.prfLockedWarning || '🔒🧬 Troppi tentativi con Passkey / Biometria: inserisci il PIN.'
    });

    /**
     * 🛡️🔤 Sanitizza una stringa destinata al template HTML della schermata di sblocco caveau
     * codificando i caratteri speciali HTML per prevenire injection nel markup.
     * @param {*} str - Valore testuale da codificare.
     * @returns {string} Stringa con entità HTML sicure.
     */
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
  var formRevealed=false;
  var form=document.getElementById('form'),boot=document.getElementById('boot');
  var getSW=function(){return navigator.serviceWorker&&navigator.serviceWorker.controller;};
  var revealForm=function(){
    if(formRevealed)return;
    formRevealed=true;
    if(boot)boot.style.display='none';
    if(form)form.style.display='block';
    m.textContent=T.promptUnlock;
    m.style.color='#cbd5e1';
    try{p.focus();}catch(_){}
  };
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
  var card=document.querySelector('.c'),hint=document.getElementById('h'),cnt=document.getElementById('n'),capsOn=false;
  var meta=function(){var n=p.value.length;cnt.textContent=n+'/32';cnt.className=(n>=16&&n<=32)?'ok':'';hint.textContent=capsOn?'⇪ Blocco Maiuscole attivo':'';};
  var shake=function(){if(!card)return;card.classList.remove('sh');void card.offsetWidth;card.classList.add('sh');};
  if(card){card.addEventListener('animationend',function(e){if(e.animationName==='shake')card.classList.remove('sh');});}
  var caps=function(e){if(typeof e.getModifierState==='function'){capsOn=e.getModifierState('CapsLock');meta();}};
  p.addEventListener('input',meta);
  p.addEventListener('keydown',caps);
  p.addEventListener('keyup',caps);
  p.addEventListener('blur',function(){capsOn=false;meta();});
  var fail=function(t,c){m.textContent=t;m.style.color=c||'#f87171';b.disabled=false;k.disabled=false;if(!c)shake();};

  if(navigator.serviceWorker){
    navigator.serviceWorker.addEventListener('message',function(e){
      if(e.origin&&e.origin!==location.origin)return;
      var d=e.data||{};
      if(d.type==='VAULT_STATUS_RESULT'){
        if(d.unlocked){
          try{if(pollId){clearInterval(pollId);pollId=null;}}catch(_){}
          done();
          return;
        }
        // Desktop+mobile: non rivelare il form al primo unlocked:false.
        // Su Android il restore IDB può completarsi dopo il primo CHECK_VAULT_STATUS.
        // Il form appare solo a fine poll se la sessione resta realmente bloccata.
      } else if(d.type==='PIN_RESULT'){
        if(d.success){done();}
        else if(d.wiped){
          try{localStorage.removeItem('panzer_has_ever_synced');localStorage.removeItem('panzer_vault_synced');sessionStorage.removeItem('panzer_active_session');}catch(_){}
          m.textContent=T.wipedError;
          m.style.color='#f87171';
          setTimeout(function(){location.reload();},1500);
        } else { fail(d.error?('❌🔒 '+d.error):T.wrongPinError); p.focus(); }
      } else if(d.type==='PRF_CONFIG_RESULT'){
        if(d.prfLocked){k.style.display='none';m.textContent=T.prfLockedWarning;m.style.color='#fbbf24';}
        else if(d.enabled&&d.credentialId&&d.salt&&window.PublicKeyCredential&&(location.protocol==='https:'||location.hostname==='localhost')){
          prfCfg=d;k.style.display='block';
        }
      } else if(d.type==='PRF_UNLOCK_RESULT'){
        if(d.success){done();}
        else if(d.prfLocked){k.style.display='none';prfCfg=null;fail(T.prfLockedWarning,'#fbbf24');p.focus();}
        else{fail(T.prfFallbackError,'#fbbf24');}
      } else if(d.type==='PRF_FAILURE_COUNTED'){
        if(d.prfLocked){k.style.display='none';prfCfg=null;fail(T.prfLockedWarning,'#fbbf24');p.focus();}
      }
    });
  }

  var go=function(){
    var v=p.value;
    if(v.length<16||v.length>32){fail(T.pinLengthWarning,'#fbbf24');return;}
    var sw=getSW();
    if(!sw){fail(T.noControllerWarning,'#fbbf24');return;}
    p.value='';meta();b.disabled=true;m.style.color='#cbd5e1';m.textContent=T.checkingPin;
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
      } else {fail(T.prfUnavailableWarning,'#fbbf24');try{sw.postMessage({type:'REPORT_PRF_FAILURE'});}catch(_){}}
    }catch(_){fail(T.prfCancelledWarning,'#fbbf24');try{sw.postMessage({type:'REPORT_PRF_FAILURE'});}catch(_){}}
    finally{
      try{ch.fill(0);}catch(_){}
      if(copy){zeroBuf(copy);}
    }
  };

  if(clr){clr.addEventListener('click',function(){p.value='';meta();m.textContent=T.promptUnlock;m.style.color='#cbd5e1';p.focus();});}
  b.addEventListener('click',go);
  k.addEventListener('click',goPrf);
  p.addEventListener('keydown',function(e){if(e.key==='Enter')go();});
  var ask=function(){var sw=getSW();if(sw)sw.postMessage({type:'GET_PRF_CONFIG'});};
  var askStatus=function(){
    var sw=getSW();
    if(sw){try{sw.postMessage({type:'CHECK_VAULT_STATUS'});}catch(_){}}
  };
  askStatus();
  ask();
  // 🔄 Se sessione valida → VAULT_STATUS_RESULT unlocked e reload immediato (niente form).
  // Finestra estesa (30 x 60ms = 1800ms) per assorbire il cold-start/restore IDB su mobile.
  var polls=0;
  var POLL_MAX=50;
  var POLL_MS=60;
  var pollId=setInterval(function(){
    if(formRevealed){
      clearInterval(pollId);
      pollId=null;
      return;
    }
    polls++;
    askStatus();
    if(polls>=POLL_MAX){
      clearInterval(pollId);
      pollId=null;
      revealForm();
    }
  },POLL_MS);
  if(navigator.serviceWorker){
    navigator.serviceWorker.addEventListener('controllerchange',function(){askStatus();ask();});
  }
  document.addEventListener('visibilitychange',function(){
    if(!document.hidden&&!formRevealed&&pollId){askStatus();}
  });
})();`;

    const html = `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(UI_STRINGS.pageTitle)}</title><style nonce="${nonce}">*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;min-height:100vh;min-height:100dvh;display:flex;background:radial-gradient(900px 500px at 50% -10%,rgba(56,189,248,.16),transparent 65%),#020617;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#f8fafc;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}.c{position:relative;margin:auto;width:100%;max-width:400px;padding:28px 22px 22px;text-align:center;background:linear-gradient(180deg,#1e293b,#0f172a 55%);border:1px solid #475569;border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.55);animation:pop .26s cubic-bezier(.2,.9,.3,1.15) both}.c:before{content:'';position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,transparent,#38bdf8,transparent)}.i{display:flex;align-items:center;justify-content:center;width:max-content;min-width:64px;height:64px;padding:0 20px;margin:0 auto 12px;font-size:26px;white-space:nowrap;border-radius:32px;background:radial-gradient(circle at 30% 25%,rgba(56,189,248,.28),rgba(15,23,42,.92));border:1px solid rgba(56,189,248,.35);box-shadow:0 0 28px rgba(56,189,248,.18)}h3{margin:0 0 8px;color:#38bdf8;font-size:1.18rem;font-weight:700}p{margin:0 0 18px;min-height:2.7em;display:flex;align-items:center;justify-content:center;font-size:.9rem;line-height:1.4;color:#cbd5e1;overflow-wrap:anywhere}#boot{display:flex;justify-content:center;padding:6px 0 10px}.sp{width:26px;height:26px;border:3px solid #334155;border-top-color:#38bdf8;border-radius:50%;animation:spin .8s linear infinite}.en{font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:#94a3b8;margin-bottom:4px}.mt{display:flex;justify-content:space-between;gap:8px;min-height:1.15rem;margin:5px 0 12px;font-size:.74rem;color:#94a3b8;text-align:left;font-variant-numeric:tabular-nums}#h{color:#fbbf24}#n.ok{color:#4ade80}.c.sh{animation:shake .38s cubic-bezier(.36,.07,.19,.97) both}@keyframes shake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(3px)}30%,50%,70%{transform:translateX(-6px)}40%,60%{transform:translateX(6px)}}.rw{display:flex;gap:6px;align-items:stretch}.rw input{flex:1;min-width:0;margin-bottom:0}input{width:100%;padding:13px 12px;background:#090d16;border:1px solid #64748b;color:#f8fafc;font-size:1.05rem;border-radius:10px;text-align:center;letter-spacing:3px;margin-bottom:12px;transition:border-color .15s,box-shadow .15s}input::placeholder{letter-spacing:0;font-size:.88rem;color:#94a3b8}input:focus{outline:none;border-color:#38bdf8;box-shadow:0 0 0 3px rgba(56,189,248,.22)}button{width:100%;padding:13px 14px;border-radius:10px;font-size:1rem;cursor:pointer;transition:filter .15s,background .15s}button:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}#clr,#eye{width:auto;min-width:44px;padding:0 10px;background:#1e293b;color:#f8fafc;border:1px solid #64748b;font-weight:600}#clr:hover,#eye:hover{background:#334155}#b{background:linear-gradient(180deg,#2563eb,#1d4ed8);color:#fff;border:none;font-weight:700;box-shadow:0 6px 18px rgba(29,78,216,.35)}#b:hover:not(:disabled){filter:brightness(1.1)}#k{display:none;margin-bottom:12px;padding:12px;background:transparent;color:#38bdf8;border:1px solid #38bdf8;font-weight:600;font-size:.95rem}#k:hover:not(:disabled){background:rgba(56,189,248,.1)}button:disabled{opacity:.65;cursor:progress}@keyframes pop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:420px){.c{padding:24px 16px 18px;border-radius:16px}}@media(max-height:560px){.i{display:none}}@media(prefers-reduced-motion:reduce){.c,.c.sh{animation:none}.sp{animation-duration:1.8s}}#form{display:none}</style></head><body><div class="c"><div class="i">${escapeHtml(UI_STRINGS.heroEmoji)}</div><div class="en">${escapeHtml(UI_STRINGS.entityName)}</div><h3>${escapeHtml(UI_STRINGS.heading)}</h3><p id="m" role="status" aria-live="polite">${escapeHtml(UI_STRINGS.checkingSession || '⏳🔐 Verifica sessione in corso...')}</p><div id="boot" aria-hidden="true"><span class="sp"></span></div><div id="form"><div class="rw"><input id="p" name="panzer-vault-unlock-pin" type="password" minlength="16" maxlength="32" placeholder="${escapeHtml(UI_STRINGS.pinPlaceholder)}" autocomplete="current-password" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="go"><button id="eye" type="button" title="Mostra o nascondi PIN" aria-label="Mostra o nascondi PIN" aria-pressed="false">👁️</button><button id="clr" type="button" title="${escapeHtml(UI_STRINGS.clearTitle)}">${escapeHtml(UI_STRINGS.clearLabel)}</button></div><div class="mt"><span id="h" aria-live="polite"></span><span id="n">0/32</span></div><button id="k" type="button">${escapeHtml(UI_STRINGS.prfButton)}</button><button id="b" type="button">${escapeHtml(UI_STRINGS.unlockButton)}</button></div></div><script nonce="${nonce}">${script}</script><script nonce="${nonce}">(function(){var p=document.getElementById('p'),e=document.getElementById('eye'),t=null;if(!p||!e)return;var set=function(v){p.type=v?'text':'password';e.textContent=v?'🙈':'👁️';e.setAttribute('aria-pressed',String(v));clearTimeout(t);if(v)t=setTimeout(function(){set(false);},15000);};e.addEventListener('click',function(){set(p.type==='password');p.focus();});document.addEventListener('visibilitychange',function(){if(document.hidden)set(false);});})();</script></body></html>`;

    return new Response(html, {
        status: 200,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'`,
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'no-store, private',
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()'
        }
    });
};
Object.freeze(generateUnlockPage);
