/**
 * ⚙️⚡ App Controller 
 * Dashboard PA & Gestione UI
 * v2.4.7.0
 *
 * * 👤 Autore: Valentino Aglianó
 * Perito Informatico / Idoneo ASMEL 2025
 *
 * * 📜 License: EUPL-1.2
 */
import { PanzerSDK } from './SDK.js';

/**
 * ❄️ Congela ricorsivamente un oggetto di configurazione e le sue proprietà annidate.
 *
 * @template T
 * @param {T} obj - Oggetto da sigillare a runtime.
 * @returns {T} Lo stesso oggetto congelato ricorsivamente.
 */
const deepFreeze = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    Object.getOwnPropertyNames(obj).forEach((name) => {
        const prop = obj[name];
        if (prop && typeof prop === 'object') {
            deepFreeze(prop);
        }
    });
    return Object.freeze(obj);
};

/**
 * 🎨🔒 Tema sigillato del modale PIN e Passkey PRF per l'Ente Pubblico.
 * Immutabile a runtime tramite deepFreeze per prevenire UI spoofing e prototype pollution.
 */
const PIN_MODAL_THEME = deepFreeze({
    entityName: 'Comune Generico',
    colors: {
        primary: '#1d4ed8',
        cardBg: '#0f172a',
        modalBg: '#0f172a',
        textPrimary: '#f8fafc',
        textSecondary: '#cbd5e1',
        textMuted: '#94a3b8',
        accent: '#38bdf8',
        surfaceDark: '#1e293b',
        surfaceDeep: '#090d16',
        borderSubtle: '#475569',
        borderInput: '#64748b',
        success: '#4ade80',
        warning: '#fbbf24',
        error: '#f87171',
        shadow: 'rgba(0,0,0,0.5)'
    },
    icons: {
        security: '🔐🪖',
        passkey: '🧬🔐',
        clearField: '✕',
        closeModal: '✕',
        showPin: '👁️',
        hidePin: '🙈',
        copyPin: '📋',
        cleanBox: '🧹',
        generatePin: '🎲',
        passkeyAction: '🔐🧬'
    },
    titles: {
        securityBunker: 'SICUREZZA BUNKER PA',
        passkeySetup: 'ACCESSO RAPIDO PASSKEY',
        generatedPinLabel: '🔑🎲 PIN GENERATO (32 CARATTERI)'
    },
    defaults: {
        unlockMessage: 'Inserisci il PIN di sblocco:',
        defaultStatusColor: '#cbd5e1',
        feedbackWarningColor: '#fbbf24',
        feedbackSuccessColor: '#4ade80',
        feedbackErrorColor: '#f87171',
        feedbackInfoColor: '#38bdf8'
    },
    placeholders: {
        oldPin: 'Vecchio PIN',
        newPinSetup: 'Crea PIN (16-32 caratteri)',
        confirmPinSetup: 'Conferma PIN',
        newPinChange: 'Nuovo PIN (16-32 caratteri)',
        confirmPinChange: 'Conferma Nuovo PIN',
        currentPinPrf: 'Inserisci PIN corrente',
        unlockPin: 'Inserisci PIN'
    },
    buttons: {
        unlockSubmit: 'Sblocca Caveau',
        setupSubmit: 'Crea Caveau Cifrato',
        changeSubmit: 'Aggiorna PIN',
        registerPrfSubmit: '🧬 Associa Passkey / Biometria',
        prfUnlock: '🔐🧬 Entra con Passkey / Biometria',
        generateRandomPin: '🎲 Genera random PIN (32)',
        copyPin: '📋 Copia PIN (32)',
        cleanAndReturnSetup: '🧹 Pulisci e torna alla creazione',
        cleanAndReturnChange: '🧹 Pulisci e torna al cambio PIN',
        cancel: 'Annulla',
        skipPrf: 'Salta (usa solo PIN)',
        continueWithPin: '🔐 Continua con PIN',
        clearFieldTitle: 'Svuota campo',
        closeModalTitle: 'Chiudi',
        togglePinVisibilityTitle: 'Mostra o nascondi PIN generato'
    },
    labels: {
        confirmSavedCheckbox: '☑️ Ho copiato e salvato il PIN al sicuro (casella attiva dopo Copia).',
        passkeySetupPrompt: 'PIN impostato. Vuoi associare ora una Passkey / Biometria per sbloccare il caveau senza PIN?'
    },
    warnings: {
        generatedPinSetup: '⚠️🛡️ AVVISO OPERATIVO:\n• Salva subito questo PIN a 32 caratteri nel tuo gestore credenziali o in un luogo sicuro.\n• Senza PIN (né Passkey associata) il caveau cifrato non è recuperabile.\n• 📋🧹 Buona norma sugli appunti (clipboard): una volta incollato il PIN al sicuro, svuota o sovrascrivi gli appunti del sistema (Android, iOS, Windows, macOS, Linux) per non lasciare il PIN in memoria condivisa.\n• Prima completa "Crea Caveau Cifrato", poi potrai associare Passkey / Biometria (WebAuthn PRF) per l\'accesso rapido.',
        generatedPinChange: '⚠️🛡️ AVVISO OPERATIVO:\n• Salva subito il nuovo PIN a 32 caratteri nel tuo gestore credenziali o in un luogo sicuro.\n• Senza il PIN (né Passkey associata) non potrai sbloccare il caveau dopo il cambio.\n• 📋🧹 Buona norma sugli appunti (clipboard): una volta incollato il PIN al sicuro, svuota o sovrascrivi gli appunti del sistema (Android, iOS, Windows, macOS, Linux) per non lasciare il PIN in memoria condivisa.\n• Dopo il rientro, inserisci il Vecchio PIN (se non già compilato) e conferma con "Aggiorna PIN".',
        passkeyRetryOrSkip: '⚠️ Associazione non completata - Puoi riprovare oppure cliccare "Salta" per continuare con il PIN.',
        passkeyRetryOrPin: '⚠️ Associazione non completata — Puoi riprovare o usare il PIN.'
    },
    messages: {
        pinLengthRange: '⚠️🔢 Il PIN deve essere compreso tra 16 e 32 caratteri.',
        pinTooFewUnique: '⚠️ PIN troppo banale: usa almeno 6 caratteri differenti.',
        pinLowEntropy: '⚠️ PIN troppo prevedibile: aumenta la varietà dei caratteri.',
        pinSequential: '⚠️ PIN troppo banale: evita sequenze continue o invertite.',
        pinRepeatedPattern: '⚠️ PIN troppo banale: evita blocchi o sequenze ripetute.',
        pinRepeatedBlock: '⚠️ PIN troppo banale: evita ripetizioni di blocchi.',
        pinWeakToken: '⚠️ PIN troppo banale: evita parole o sequenze comuni.',
        pinRandomGenError: 'Impossibile generare un PIN casuale conforme ai requisiti',
        pinMismatch: '❌🔄 I PIN inseriti non coincidono. Riprova.',
        oldPinLengthRange: '⚠️🔢 Il vecchio PIN deve essere tra 16 e 32 caratteri.',
        newPinSameAsOld: '⚠️ Il nuovo PIN non può essere identico al vecchio PIN.',
        currentPinLengthRange: '⚠️🔢 Inserisci un PIN valido (16-32 caratteri).',
        unlockPinLengthRange: '⚠️🔢 Inserisci un PIN valido (16-32 caratteri).',
        genAppliedSetup: '✅🔑 Campi compilati con PIN (32). Clicca "Crea Caveau Cifrato" per proseguire.',
        genAppliedChange: '✅🔑 Nuovo PIN (32) compilato: inserisci il Vecchio PIN e clicca "Aggiorna PIN".',
        genReadyToCopy: '🎲🔐 PIN forte (32 caratteri) generato: copialo e salvalo prima di proseguire.',
        genCopiedSuccess: '📋✅ PIN (32) copiato: spunta la casella per proseguire.',
        genCopiedManual: '⚠️ Copia manuale dal campo (👁️ per visualizzare).',
        prfUnlockFallback: '🔐 Passkey non disponibile o annullata: inserisci il PIN.',
        prfUnlockError: '⚠️ Errore Passkey: inserisci il PIN.',
        // 🧬🔒 Allineato a CONFIG.MAX_PRF_ATTEMPTS del Service Worker (biometria sospesa → solo PIN)
        prfLocked: `🔒🧬 Troppi tentativi con Passkey / Biometria: inserisci il PIN.`,
        // ⏱️🧬 Allineato a CONFIG.PRF_MIN_INTERVAL_MS (anti-hammering SW)
        prfRateLimited: '⏱️🧬 Tentativi Passkey troppo ravvicinati: attendi un momento oppure usa il PIN.',
        vaultWiped: '🚨💣 6 tentativi falliti! La stiva è stata distrutta per sicurezza.',
        wrongPinFallback: 'PIN errato. Riprova.',
        changePinErrorFallback: 'Vecchio PIN errato o errore interno.',
        registerPrfErrorFallback: 'Associazione annullata o non riuscita.'
    },
    busyLabels: {
        creatingVault: '⏳ Creazione Caveau...',
        registeringPasskey: '⏳ Registrazione Passkey in corso...',
        updatingPin: '⏳ Aggiornamento PIN...',
        registeringPrf: '⏳ Registrazione Passkey...',
        verifyingPrf: '⏳ Verifica Passkey / Biometria...',
        verifyingPin: '⏳ Verifica PIN...'
    }
});

/**
 * 🔐🪖 Tema pagina sblocco caveau (SW generateUnlockPage). @version 1.0.0
 */
const UNLOCK_PAGE_THEME = deepFreeze({
    pageTitle: 'Sblocco Caveau', heroEmoji: '🔐🪖', heading: 'SICUREZZA BUNKER PA',
    entityName: PIN_MODAL_THEME.entityName,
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
    prfLockedWarning: `🔒🧬 Troppi tentativi con Passkey / Biometria: inserisci il PIN.`,
    colors: {
        bodyBg: '#0f172a', cardBg: '#1e293b', border: '#475569', text: '#f8fafc', textMuted: '#cbd5e1',
        accent: '#38bdf8', inputBg: '#0f172a', inputBorder: '#64748b', btnPrimary: '#2563eb',
        btnSecondaryBg: '#0f172a', btnClearBg: '#334155', warning: '#fbbf24', error: '#f87171',
        shadow: 'rgba(0,0,0,.5)'
    }
});

/**
 * 🚨📡 Tema pagina errore 503 (SW generateErrorPage). @version 1.0.0
 */
const ERROR_PAGE_THEME = deepFreeze({
    pageTitle: 'Risorsa non disponibile (503)',
    headingIt: 'Risorsa non disponibile 📡❌', headingEn: 'Resource not available 📡❌',
    reportLabel: '📝 Segnala il problema (opzionale)',
    reportPlaceholder: 'Descrivi brevemente cosa stavi cercando...',
    sendEmailBtn: '📧 Invia segnalazione via email',
    emailSubject: 'Segnalazione risorsa non disponibile - PWA PA', emailTo: 'test_PA@panzer.it',
    colors: {
        bodyBg: '#000000', boxBorder: '#ff4444', heading: '#ff4444', textMuted: '#aaaaaa',
        svgStroke: '#ff4444', inputBg: '#111111', inputBorder: '#333333', inputText: '#ffffff',
        btnBg: '#2563eb', btnText: '#ffffff'
    }
});

/**
 * 🕵️ Tema blocker modalità Incognito. @version 1.0.0
 */
const INCOGNITO_MODAL_THEME = deepFreeze({
    Icons: '⚠️ ❌🕵️',
    blockerID: 'PA_popup_Incognite',
    title: 'Modalità Protetta Richiesta',
    message: 'Il sistema di sicurezza <strong>🪖 PANZER SDK</strong> richiede una sessione di navigazione standard per garantire la persistenza dei documenti della Pubblica Amministrazione.<br><br>Ti invitiamo ad aprire l\'applicazione in una <strong>finestra di navigazione normale</strong>.',
    buttonText: '🔄 Ricarica in modalità normale',
    overlayBg: 'rgba(15, 23, 42, 0.98)', cardBg: '#1e293b', borderColor: '#475569',
    titleColor: '#f87171', textColor: '#cbd5e1', buttonBg: '#2563eb', buttonTextCol: '#ffffff'
});

/**
 * 🚨🗄️ Tema blocker wipe cache anomalo. @version 1.0.0
 */
const CACHE_WIPE_MODAL_THEME = deepFreeze({
    Icons: '🚨 ❌🗄️',
    blockerID: 'PA_popup_CacheWipe',
    title: 'Stiva Locale Compromessa o Svuotata',
    message: 'Il 🐺 watchdog di sicurezza <strong>🪖 PANZER SDK</strong> ha rilevato la rimozione imprevista della ⚠️❌🗄️ cache protetta.<br><br>È necessario ricaricare e risincronizzare la stiva della Pubblica Amministrazione.',
    buttonText: '🔄🗄️ Risincronizza e Ripristina Stiva',
    overlayBg: 'rgba(15, 23, 42, 0.98)', cardBg: '#1e293b', borderColor: '#475569',
    titleColor: '#f87171', textColor: '#cbd5e1', buttonBg: '#2563eb', buttonTextCol: '#ffffff'
});

/**
 * ✅🗑️ Tema blocker purga volontaria completata. @version 1.0.0
 */
const PURGE_SUCCESS_MODAL_THEME = deepFreeze({
    Icons: '✅🗑️',
    blockerID: 'PA_popup_PurgeSuccess',
    title: 'Purga Volontaria Completata',
    message: 'Hai pulito manualmente la stiva 🗑️🗄️ e la cache protetta.<br><br>Il sistema è pronto: <strong>ricarica la pagina</strong> per rigenerare il 🪖 Service-Worker e ripartire con un\'installazione pulita.',
    buttonText: '🔄 Ricarica e Riavvia Stiva',
    overlayBg: 'rgba(15, 23, 42, 0.98)', cardBg: '#1e293b', borderColor: '#475569',
    titleColor: '#38bdf8', textColor: '#cbd5e1', buttonBg: '#2563eb', buttonTextCol: '#ffffff'
});

/** 🖼️ Logo/segnaposto emergenza per SW (generateErrorPage / placeholder). */
const DEF_PLACEHOLDER_LOGO = './icon.png';

/**
 * 🎨 Payload temi UI per il Service Worker (unlock/error/placeholder).
 * @returns {Object}
 */
const buildUiThemePayload = () => Object.freeze({
    unlock: UNLOCK_PAGE_THEME,
    error: ERROR_PAGE_THEME,
    defPlaceHolderLogo: DEF_PLACEHOLDER_LOGO
});


document.addEventListener('DOMContentLoaded', async () => {
    'use strict';

    // 🖼️ Fallback mascotte (CSP-safe): retry su path precache, successo solo se naturalWidth > 0
    (() => {
        const mascot = document.getElementById('PA-header-mascot');
        const fallback = document.getElementById('PA-header-mascot-fallback');
        if (!mascot || !fallback) return;

        const MAX_RETRY_CYCLES = 3;
        const RETRY_DELAYS_MS = [400, 900, 1500];
        // Chiave allineata al precache Cache-First: mai query-string di bust
        const baseSrc = (mascot.getAttribute('src') || './Panzer-Core-Framework_Logo_PA.svg').split('?')[0];

        let retryCount = 0;
        let retryTimer = null;
        let disposed = false;
        let loadGen = 0; // ignora load/error di un src superato

        const clearRetryTimer = () => {
            if (retryTimer !== null) {
                clearTimeout(retryTimer);
                retryTimer = null;
            }
        };

        /** Successo solo se l'immagine ha pixel reali (mai fidarsi di complete da solo). */
        const isMascotValid = () =>
            mascot.complete && mascot.naturalWidth > 0 && mascot.naturalHeight > 0;

        const showMascot = () => {
            if (disposed) return;
            clearRetryTimer();
            retryCount = 0;
            fallback.classList.remove('visible');
            fallback.setAttribute('aria-hidden', 'true');
            mascot.style.display = '';
        };

        const showFallback = () => {
            if (disposed) return;
            clearRetryTimer();
            mascot.style.display = 'none';
            fallback.classList.add('visible');
            fallback.removeAttribute('aria-hidden');
        };

        /** Riassegna sempre il path precache pulito (forza nuovo fetch se serve). */
        const forceBaseSrc = () => {
            loadGen += 1;
            // remove + set: evita che alcuni browser ignorino lo stesso src
            mascot.removeAttribute('src');
            mascot.src = baseSrc;
        };

        const scheduleOrFail = () => {
            if (disposed) return;
            if (retryCount >= MAX_RETRY_CYCLES) {
                showFallback();
                return;
            }

            const delay = RETRY_DELAYS_MS[retryCount] ?? 1500;
            retryCount += 1;

            clearRetryTimer();
            retryTimer = setTimeout(() => {
                if (disposed) return;
                // Sempre baseSrc: niente ?_svg_retry (rompe Cache-First / precache)
                forceBaseSrc();
            }, delay);
        };

        const onLoad = () => {
            if (disposed) return;
            // Evento load di un ciclo precedente: ignora
            // (loadGen non è legato all'evento; validiamo solo lo stato attuale)
            if (isMascotValid()) {
                showMascot();
            } else {
                // complete ma senza pixel → trattalo come fallimento
                scheduleOrFail();
            }
        };

        const onError = () => {
            if (disposed) return;
            scheduleOrFail();
        };

        const onControllerChange = () => {
            if (disposed) return;
            retryCount = 0;
            clearRetryTimer();
            if (isMascotValid()) {
                showMascot();
                return;
            }
            // SW ha preso controllo / precache aggiornato: riallinea alla chiave pulita
            forceBaseSrc();
        };

        // 🔓 Allo sblocco del caveau riprova il logo (se era fallito a caveau chiuso)
        const chip = document.getElementById('PA-session-chip');
        const chipObserver = chip ? new MutationObserver(() => {
            if (chip.dataset.state === 'open' && fallback.classList.contains('visible')) {
                retryCount = 0;
                forceBaseSrc();
            }
        }) : null;
        chipObserver?.observe(chip, { attributes: true, attributeFilter: ['data-state'] });

        const cleanup = () => {
            disposed = true;
            clearRetryTimer();
            chipObserver?.disconnect();
            mascot.removeEventListener('load', onLoad);
            mascot.removeEventListener('error', onError);
            window.removeEventListener('pagehide', cleanup);
            window.removeEventListener('beforeunload', cleanup);
            if ('serviceWorker' in navigator && navigator.serviceWorker) {
                navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
            }
        };

        mascot.addEventListener('load', onLoad);
        mascot.addEventListener('error', onError);
        window.addEventListener('pagehide', cleanup, { once: true });
        window.addEventListener('beforeunload', cleanup, { once: true });
        if ('serviceWorker' in navigator && navigator.serviceWorker) {
            navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
        }

        // Stato iniziale: già in cache / già fallita / ancora in volo
        if (mascot.complete) {
            if (isMascotValid()) {
                showMascot();
            } else {
                scheduleOrFail();
            }
        }
        // se !complete: aspetta load o error dagli listener
    })();

    window.addEventListener('beforeunload', () => { });
    
    // 🌍 Calcolo automatico della base URL e dello scope in base a dove è installata la PWA
    const currentPath = window.location.pathname;
    const baseDir = currentPath.substring(0, currentPath.lastIndexOf('/') + 1);
    
    // 🎯 Percorsi per lo scope e il Service-Worker
    const getDefined_scope = baseDir;
    const getDefined_swPath = './ServiceWorker.js';

    // ⚙️📄 Core Assets allineati con percorsi relativi sicuri per il Service Worker.
    const getDefinedCoreAssets = () => Object.freeze([
        // PWA
        './',
        './index.html',
        './Panzer-Core-Framework_Logo_PA.svg',
        './js/invio.js',
        './js/app.js',
        './js/SDK.js',
        './js/sandbox_viewer.js',
        './ServiceWorker.js',
        './PA_PWA.webmanifest',
        './icon.png',
        './Res-PA-manifest.json',
        
        // pdf.js
        './js/pdf_min.js',
        './js/pdf_worker_min.js',
        './js/pdfjs/wasm/jbig2_nowasm_fallback.js',
        './js/pdfjs/wasm/openjpeg_nowasm_fallback.js'
]);
    
    // 🔎🏷️🗄️ Prefisso identificativo della cache scannerizzato dall'SDK (Immutabile)
    const getDefined_CacheNamePrefix = 'PA_PANZER_ENGINE_v';
    // ⏱️ Inattività prima del blocco del caveau (min 1 min; tetto max allineato dinamicamente al Caveau).
    const MIN_VAULT_IDLE_MS = 60 * 1000;
    const FALLBACK_MAX_VAULT_IDLE_MS = 10 * 60 * 1000;
    const getDefined_LockIdleMs = 10 * 60 * 1000;
    // 📱 Permanenza in background prima del blocco (min 1 s, max e default 60 s).
    const getDefined_BackgroundLockMs = 60 * 1000;
    // 🧹 Inattività prima della chiusura/pulizia del visore (default 15 min, clamp 1-60 min).
    const getDefined_ViewerIdleMs = 15 * 60 * 1000;
    const VIEWER_IDLE_MS = Math.min(Math.max(Number(getDefined_ViewerIdleMs) || 15 * 60 * 1000, 60 * 1000), 60 * 60 * 1000);
    // ⏳🛑 Tetto massimo ASSOLUTO di consultazione del visore dall'apertura del documento (non rinnovabile, clamp 15-120 min).
    const getDefined_ViewerMaxSessionMs = 60 * 60 * 1000;
    const VIEWER_MAX_SESSION_MS = Math.min(Math.max(Number(getDefined_ViewerMaxSessionMs) || 60 * 60 * 1000, 15 * 60 * 1000), 120 * 60 * 1000);

    // ⏳ Soglia di preavviso: 10% del tempo residuo, con sicurezza non meno di 30 secondi (30_000 ms).
    const computeExpiryWarnLeadMs = (remainingMs) => {
        const rem = Math.max(0, Number(remainingMs) || 0);
        if (rem <= 0) return 0;
        if (rem <= 30 * 1000) return rem;
        return Math.max(30 * 1000, Math.floor(rem * 0.10));
    };
    const computeExpiryWarnDelayMs = (remainingMs) => {
        const rem = Math.max(0, Number(remainingMs) || 0);
        if (rem <= 30 * 1000) return 0;
        const lead = computeExpiryWarnLeadMs(rem);
        return Math.max(0, rem - lead);
    };

    // 🕒 Tempo residuo leggibile: minuti arrotondati se > 120 s, altrimenti minuti+secondi o solo secondi.
    const formatRemainingHuman = (ms) => {
        const secs = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
        if (secs > 120) return `${Math.round(secs / 60)} min`;
        if (secs >= 60) return `${Math.floor(secs / 60)} min ${secs % 60} s`;
        return `${secs} s`;
    };

    // 📜🛒 Il file del manifesto delle risorse della 🏛️ PA.
    const getDefined_Manifest_Assets = './Res-PA-manifest.json';

    // ❄️ Sigilliamo l'intero perimetro di configurazione globale del client
    Object.freeze(getDefinedCoreAssets());

    // 🎯 DOM UI Elements
    const statusBadge = document.getElementById('PA-status-badge');
    const btnSync = document.getElementById('PA-btn-sync');
    const btnPurge = document.getElementById('PA-btn-purge');
    const btnClearLog = document.getElementById('PA-btn-clear-log');
    const btnRefreshStorage = document.getElementById('PA-btn-refresh-storage');

    const progressBar = document.getElementById('PA-progress-bar');
    const progressText = document.getElementById('PA-progress-text');

    const metricCompleted = document.getElementById('metric-completed');
    const metricTotal = document.getElementById('metric-total');
    const metricFailed = document.getElementById('metric-failed');
    const metricRetries = document.getElementById('metric-retries');

    const terminalOutput = document.getElementById('PA-terminal-output');
    const storageTbody = document.getElementById('PA-storage-tbody');
    const storageSearch = document.getElementById('PA-storage-search');

    // 📖 Legenda stati storage (Bunker / Magazzino) — collassabile 🔺/🔻
    (() => {
        if (!storageTbody) return;
        const table = storageTbody.closest('table') || storageTbody.parentElement;
        const host = table ? table.parentElement : storageTbody.parentElement;
        if (!host || document.getElementById('PA-storage-legend')) return;

        const legend = document.createElement('div');
        legend.id = 'PA-storage-legend';
        legend.style.cssText = 'margin: 8px 0 12px; font-size: 0.85rem; color: var(--text-muted, #94a3b8); user-select: none;';

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.id = 'PA-storage-legend-toggle';
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.setAttribute('aria-controls', 'PA-storage-legend-body');
        toggleBtn.style.cssText = [
            'display: inline-flex',
            'align-items: center',
            'gap: 6px',
            'background: transparent',
            'border: 1px solid var(--border-subtle, #475569)',
            'border-radius: 8px',
            'color: var(--text-secondary, #cbd5e1)',
            'padding: 6px 10px',
            'cursor: pointer',
            'font: inherit',
            'font-size: 0.85rem',
            'touch-action: manipulation'
        ].join(';');

        const iconSpan = document.createElement('span');
        iconSpan.id = 'PA-storage-legend-icon';
        iconSpan.textContent = '🔻';
        iconSpan.setAttribute('aria-hidden', 'true');

        const labelSpan = document.createElement('span');
        labelSpan.textContent = 'Legenda stati storage';

        toggleBtn.appendChild(iconSpan);
        toggleBtn.appendChild(labelSpan);

        const body = document.createElement('div');
        body.id = 'PA-storage-legend-body';
        body.hidden = true;
        body.style.cssText = 'margin-top: 8px; padding: 10px 12px; border-radius: 8px; background: rgba(15, 23, 42, 0.55); border: 1px solid var(--border-subtle, #334155); line-height: 1.55;';

        const lines = [
            ['🟢', 'Bunker (cifrato) = stiva protetta'],
            ['🔵', 'Magazzino (chiaro) = cache pubblica'],
            ['🟣', 'Bunker + Magazzino'],
            ['🔴', 'Assente = non in cache']
        ];
        lines.forEach(([emoji, textLine]) => {
            const row = document.createElement('div');
            row.style.cssText = 'display: flex; gap: 8px; align-items: flex-start;';
            const em = document.createElement('span');
            em.textContent = emoji;
            em.style.cssText = 'flex: 0 0 auto;';
            const tx = document.createElement('span');
            tx.textContent = textLine;
            row.appendChild(em);
            row.appendChild(tx);
            body.appendChild(row);
        });

        let expanded = false;
        const setExpanded = (next) => {
            expanded = next;
            body.hidden = !expanded;
            iconSpan.textContent = expanded ? '🔺' : '🔻';
            toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        };
        toggleBtn.addEventListener('click', () => setExpanded(!expanded));

        legend.appendChild(toggleBtn);
        legend.appendChild(body);

        if (table && table.parentElement === host) {
            host.insertBefore(legend, table);
        } else if (storageSearch && storageSearch.parentElement) {
            storageSearch.parentElement.insertBefore(legend, storageSearch.nextSibling);
        } else {
            host.insertBefore(legend, host.firstChild);
        }
    })();

    const toggleCoreAssets = document.getElementById('PA-toggle-core-assets');

    // 🗂️ Filtro per tipo di cache, inserito accanto al campo di ricerca
    const cacheFilter = document.createElement('select');
    cacheFilter.id = 'PA-storage-cache-filter';
    cacheFilter.className = 'search-input';
    cacheFilter.setAttribute('aria-label', 'Filtra per tipo di cache');
    cacheFilter.style.cssText = 'width: auto; flex: 0 1 auto; cursor: pointer;';
    [
        ['all', '🗂️ Tutte le cache'],
        ['bunker', '🟢 Bunker (cifrato)'],
        ['user', '🔵 Magazzino (pubblico)'],
        ['both', '🟣 In entrambe'],
        ['absent', '🔴 Assenti']
    ].forEach(([value, label]) => cacheFilter.add(new Option(label, value)));
    storageSearch?.after(cacheFilter);
    const btnRefreshCoreTable = document.getElementById('PA-btn-refresh-core-table');

    // 🔒 Modal Sandbox CSP & Zoom
    const sandboxModal = document.getElementById('PA-sandbox-modal');
    let sandboxFrame = document.getElementById('PA-sandbox-frame');
    const sandboxTitle = document.getElementById('PA-sandbox-title');
    const btnCloseSandbox = document.getElementById('PA-btn-close-sandbox');
    const btnZoomIn = document.getElementById('PA-btn-zoom-in');
    const btnZoomOut = document.getElementById('PA-btn-zoom-out');

    let syncDebounceTimer = null;
    let manifestCache = null;
    let activeObjectUrl = null;
    let activeRawBuffer = null;
    let currentZoom = 1.0;
    let totalCombinedCount = 0;
    
    let activeMimeType = null;
    let activePageObjectUrls = [];
    let activeFallbackObjectUrl = null;
    let activePageBlobs = [];
    let activeSandboxNonce = null;
    let activeSandboxPort = null; // 🔌 Porta dedicata MessageChannel verso l'iframe sandboxato
    let sandboxHistoryPushed = false;
    let closingFromPopstate = false;
    let ignoreNextPopstate = false; // 🔙 popstate generato dal nostro history.back(), da non trattare come "Indietro"
    let openSequence = 0;           // 🔢 Incrementato a ogni apertura/chiusura: annulla i caricamenti superati

    // 🧹 Voce "visore" rimasta da prima di un ricaricamento: non è più valida.
    try {
        if (window.history.state && window.history.state.panzerViewer) window.history.replaceState(null, '');
    } catch (_) {}

    /**
     * 🖼️ Sostituisce l'iframe del visore con uno nuovo (stessi id, classi e stili).
     * Ricaricare lo stesso iframe aggiunge una voce alla cronologia del browser, e il tasto
     * Indietro la consuma senza chiudere il visore. Il primo caricamento di un iframe nuovo no.
     *
     * @param {string|null} html - Documento srcdoc, oppure null per un frame vuoto.
     * @returns {void}
     */
    const replaceSandboxFrame = (html) => {
        if (!sandboxFrame) return;
        const fresh = sandboxFrame.cloneNode(false);
        fresh.removeAttribute('src');
        fresh.removeAttribute('srcdoc');
        fresh.setAttribute('sandbox', 'allow-scripts');
        if (html !== null) fresh.srcdoc = html;
        sandboxFrame.replaceWith(fresh);
        sandboxFrame = fresh;
    };

    const pushSandboxHistoryState = () => {
        if (sandboxHistoryPushed) return;
        try {
            if (window.history.state && window.history.state.panzerViewer) {
                sandboxHistoryPushed = true;
                return;
            }
            window.history.pushState({ panzerViewer: true, ts: Date.now() }, '');
            sandboxHistoryPushed = true;
        } catch (_) {}
    };
    
    let viewerIdleTimer = null;   // ⏱️ Timer di pulizia del visore
    let viewerExpiryWarnTimer = null; // ⏳ Timer preavviso scadenza sessione visore
    let viewerSessionDeadline = 0;    // 🕒 Scadenza stimata sessione visore (ms)
    let viewerMaxTimer = null;        // 🛑 Timer del tetto massimo assoluto del visore
    let viewerMaxWarnTimer = null;    // ⏳ Timer del preavviso (10% residuo, min 30 s) del tetto massimo
    let viewerMaxDeadline = 0;        // 🧱 Scadenza assoluta del visore (ms): mai spostata da attività/zoom/Continua
    let viewerMaxWarnAcked = false;   // ✅ Preavviso del tetto già confermato con "Ho capito"
    let fullLockGeneration = 0;   // 🔒 Incrementato a ogni blocco totale: annulla le aperture in corso
    let pendingOpen = null;       // 🔁 Documento da riaprire dopo lo sblocco (PIN pigro su 403)

    const VAULT_CLOSED_BANNER_ID = 'PA-vault-closed-notice';
    const VIEWER_WARN_NOTICE_ID = 'PA-viewer-expiry-warning';
    const VIEWER_MAX_NOTICE_KIND = 'viewer_max_session';
    const VIEWER_WARN_LEAD_MS = computeExpiryWarnLeadMs(VIEWER_IDLE_MS);
    
    /**
     * 🖥️ Scrive una riga di diagnostica formattata nella console terminale della dashboard.
     *
     * @param {'info'|'success'|'warn'|'error'|'sync'|'vault'} level - Livello di log.
     * @param {string} text - Messaggio da stampare.
     * @returns {void}
     */
    const logToTerminal = (level, text) => {
        const timeString = new Date().toLocaleTimeString('it-IT', { hour12: false });
        const line = document.createElement('div');
        const classMap = {
            info: 'log-info',
            success: 'log-success',
            warn: 'log-warn',
            error: 'log-error',
            sync: 'log-sync',
            vault: 'log-vault'
        };
        line.className = `terminal-line ${classMap[level] || 'log-info'}`;
        line.textContent = `[${timeString}] ${text}`;
        terminalOutput.appendChild(line);
        terminalOutput.scrollTop = terminalOutput.scrollHeight;
    };

    /**
     * 🏷️ Aggiorna testo e classe CSS del badge di stato principale della dashboard.
     *
     * @param {string} stateText - Etichetta testuale dello stato.
     * @param {string} badgeClass - Classe CSS da applicare al badge.
     * @returns {void}
     */
    const setStatusBadge = (stateText, badgeClass) => {
        statusBadge.textContent = stateText;
        statusBadge.className = `badge-status ${badgeClass}`;
    };
    
    /**
     * 🧹 Rimuove i flag di sincronizzazione e sessione locale dagli storage del browser.
     *
     * @returns {void}
     */
    const clearPanzerSessionFlags = () => {
        try {
            localStorage.removeItem('panzer_has_ever_synced');
            localStorage.removeItem('panzer_vault_synced');
            sessionStorage.removeItem('panzer_active_session');
        } catch (_) {}
    };
    
    /**
     * 🧭 Normalizza il sistema operativo verso i valori standard:
     * WINDOWS, ANDROID, ChromeOS, IOS, MAC, LINUX (oppure 'na' se non rilevabile).
     *
     * @returns {string} Etichetta OS standard.
     */
    const normalizeStandardOs = () => {
        const plat = (typeof navigator !== 'undefined' && navigator.platform) ? String(navigator.platform) : '';
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? String(navigator.userAgent) : '';
        const combined = `${plat} ${ua}`.toLowerCase();

        if (combined.includes('cros') || combined.includes('chromeos')) return 'ChromeOS';
        if (combined.includes('android')) return 'ANDROID';
        if (/iphone|ipad|ipod/.test(combined)) return 'IOS';
        if (/mac|darwin/.test(combined)) return 'MAC';
        if (/win32|win64|windows|wince/.test(combined) && !combined.includes('darwin')) return 'WINDOWS';
        if (combined.includes('linux')) return 'LINUX';
        return 'na';
    };

    /**
     * 💾 Normalizza o mappa la RAM verso i profili standard: Bassa, Media, Alta (oppure 'na').
     *
     * @param {string|number} [rawRam] - Valore grezzo o profilo selezionato.
     * @returns {string} Profilo RAM standard.
     */
    const normalizeRamProfile = (rawRam) => {
        if (rawRam === undefined || rawRam === null) return 'na';
        const s = String(rawRam).trim();
        if (!s || s.toLowerCase() === 'na') return 'na';
        if (s === 'Bassa' || s === 'Media' || s === 'Alta') return s;
        const gb = Number(s);
        if (Number.isFinite(gb) && gb > 0) {
            if (gb <= 2) return 'Bassa';
            if (gb <= 8) return 'Media';
            return 'Alta';
        }
        return 'na';
    };

    /**
     * 🧬🔐 Deriva (dal PIN di setup + hardware invariante) o recupera il DEV-ID forense a 4 byte (32 bit). 👤🫆
     *
     * @param {string} [pin] - 🔑 PIN in chiaro (passato esclusivamente in fase di creazione caveau).
     * @returns {Promise<string>} 🆔 Stringa esadecimale maiuscola a 8 caratteri (4 byte) oppure '' se non inizializzata.
     */
    const getOrCreateBrowserProfileSalt = async (pin) => {
        const LS_KEY = 'panzer_browser_profile_salt_v1';
        const OPFS_FILE = '.panzer_profile_anchor.bin';
        const isValid = (v) => typeof v === 'string' && /^[0-9a-f]{8}$/i.test(v.trim());
        const toHex = (buf) => Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

        let derived = '';

        // 🔑 1. Derivazione deterministica (HMAC-SHA256 PIN + Hardware invariante) + bonifica Zero-Trust RAM
        if (typeof pin === 'string' && pin.length > 0) {
            const enc = new TextEncoder();
            const pinBytes = enc.encode(pin);
            const domainBytes = enc.encode('PANZER_PA_FORENSIC_WATERMARK_HMAC_V1');
            let sigRaw = null;
            let pinAnchorBytes = null;
            let hwPayloadBytes = null;
            let finalHashRaw = null;
            let devIdBytes = null;

            try {
                const hmacKey = await crypto.subtle.importKey('raw', domainBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
                sigRaw = await crypto.subtle.sign('HMAC', hmacKey, pinBytes);
                pinAnchorBytes = new Uint8Array(sigRaw, 0, 8);
                const pinAnchorHex = toHex(pinAnchorBytes);

                const hwCores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 'na';
                const hwRam = normalizeRamProfile(
                    typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 'na'
                );
                const hwTouch = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
                const hwScreen = (typeof screen !== 'undefined' && screen) ? `${screen.width}x${screen.height}` : '0x0';
                const hwDepth = (typeof screen !== 'undefined' && screen && typeof screen.colorDepth === 'number') ? screen.colorDepth : 'na';
                const hwOs = normalizeStandardOs();
                let hwTz = 'UTC';
                try { hwTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (_) {}

                const combinedPayload = [
                    pinAnchorHex,
                    hwCores,
                    hwRam,
                    hwTouch,
                    hwScreen,
                    hwDepth,
                    hwOs,
                    hwTz
                ].join('|');

                hwPayloadBytes = enc.encode(combinedPayload);
                finalHashRaw = await crypto.subtle.digest('SHA-256', hwPayloadBytes);
                devIdBytes = new Uint8Array(finalHashRaw, 0, 4);
                derived = toHex(devIdBytes);
            } catch (_) {
                // 🛡️ Errore WebCrypto intercettato: la bonifica avviene comunque nel finally
            } finally {
                pinBytes.fill(0);
                domainBytes.fill(0);
                if (pinAnchorBytes) pinAnchorBytes.fill(0);
                if (hwPayloadBytes) hwPayloadBytes.fill(0);
                if (devIdBytes) devIdBytes.fill(0);
                if (sigRaw) { try { new Uint8Array(sigRaw).fill(0); } catch (_) {} }
                if (finalHashRaw) { try { new Uint8Array(finalHashRaw).fill(0); } catch (_) {} }
            }
        }

        // 🗄️ 2. Lettura fault-tolerant da localStorage e OPFS
        let lsSalt = '';
        let opfsSalt = '';
        let opfsRoot = null;

        try {
            const rawLs = localStorage.getItem(LS_KEY);
            if (isValid(rawLs)) lsSalt = rawLs.trim().toUpperCase();
        } catch (_) {}

        try {
            if (navigator.storage && typeof navigator.storage.getDirectory === 'function') {
                opfsRoot = await navigator.storage.getDirectory();
                const fh = await opfsRoot.getFileHandle(OPFS_FILE, { create: false });
                const file = await fh.getFile();
                const rawOpfs = await file.text();
                if (isValid(rawOpfs)) opfsSalt = rawOpfs.trim().toUpperCase();
            }
        } catch (_) {}

        // 🔄 3. Risoluzione deterministica e riallineamento incrociato degli storage
        const resolved = isValid(derived) ? derived : (opfsSalt || lsSalt);
        if (!resolved) return '';

        if (lsSalt !== resolved) {
            try { localStorage.setItem(LS_KEY, resolved); } catch (_) {}
        }

        if (opfsSalt !== resolved) {
            let writer = null;
            try {
                if (!opfsRoot && navigator.storage && typeof navigator.storage.getDirectory === 'function') {
                    opfsRoot = await navigator.storage.getDirectory();
                }
                if (opfsRoot) {
                    const fh = await opfsRoot.getFileHandle(OPFS_FILE, { create: true });
                    writer = await fh.createWritable();
                    await writer.write(resolved);
                    await writer.close();
                    writer = null;
                }
            } catch (_) {
                if (writer) { try { await writer.abort(); } catch (_) {} }
            }
        }

        return resolved;
    };

    // 🛡️ Blocker Universale per i messaggi all'utente (slot singolo, priorità, responsive mobile/desktop)
    const UNIVERSAL_NOTICE_BLOCKER_ID = 'PA-universal-notice-blocker';
    const VAULT_LOCKED_NOTICE_ID = 'PA-vault-locked-blocker-notice';
    const NOTICE_PRIORITY = { info: 1, warning: 2, critical: 3 };
    let activeNoticeMeta = null;

    /**
     * 🧽 Rimuove eventuali avvisi o blocker attivi dell'interfaccia utente.
     *
     * @returns {void}
     */
    const clearAllUserNotices = () => {
        activeNoticeMeta = null;
        for (const id of [UNIVERSAL_NOTICE_BLOCKER_ID, VAULT_LOCKED_NOTICE_ID, VAULT_CLOSED_BANNER_ID, VIEWER_WARN_NOTICE_ID]) {
            const el = document.getElementById(id);
            if (el) el.remove();
        }
    };

    /**
     * 📣 Renderizza un avviso universale a slot singolo con gestione della priorità e azione associata.
     *
     * @param {Object} [options] - Configurazione dell'avviso.
     * @returns {void}
     */
    const renderUniversalNotice = ({
        kind = 'status',
        priority = 'info',
        detailText = '',
        actionLabel = 'OK',
        actionStyle = 'primary',
        onAction = null,
        placement = 'top',
        suppressIfDuplicate = false
    } = {}) => {
        if (document.visibilityState && document.visibilityState !== 'visible') return;

        const prioNum = NOTICE_PRIORITY[priority] || NOTICE_PRIORITY.info;
        if (suppressIfDuplicate && activeNoticeMeta && activeNoticeMeta.kind === kind && activeNoticeMeta.text === detailText) {
            return;
        }
        if (activeNoticeMeta && activeNoticeMeta.prioNum > prioNum && document.getElementById(UNIVERSAL_NOTICE_BLOCKER_ID)) {
            return;
        }

        clearAllUserNotices();

        const isCritical = priority === 'critical';
        const borderColor = isCritical ? '#f87171' : '#f59e0b';
        const textColor = isCritical ? '#fecaca' : '#fde68a';
        const verticalPos = placement === 'bottom'
            ? 'bottom: calc(16px + env(safe-area-inset-bottom, 0px));'
            : 'top: calc(14px + env(safe-area-inset-top, 0px));';

        const banner = document.createElement('div');
        banner.id = UNIVERSAL_NOTICE_BLOCKER_ID;
        banner.dataset.noticeKind = kind;
        banner.setAttribute('role', isCritical ? 'alert' : 'status');
        banner.setAttribute('aria-live', isCritical ? 'assertive' : 'polite');
        banner.style.cssText = `
            position: fixed;
            ${verticalPos}
            left: 50%;
            transform: translateX(-50%);
            z-index: 2147483646;
            max-width: min(560px, calc(100vw - 20px));
            width: calc(100% - 20px);
            background: rgba(15, 23, 42, 0.97);
            border: 1px solid ${borderColor};
            border-radius: 12px;
            padding: 11px 14px;
            box-shadow: 0 18px 42px rgba(0, 0, 0, 0.78);
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px 12px;
            color: ${textColor};
            font-family: system-ui, -apple-system, sans-serif;
            font-size: clamp(0.84rem, 2.5vw, 0.9rem);
            box-sizing: border-box;
        `;

        const msgSpan = document.createElement('span');
        msgSpan.textContent = detailText;
        msgSpan.style.cssText = 'line-height: 1.4; flex: 1 1 220px; word-break: break-word;';

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.textContent = actionLabel;
        const btnBg = actionStyle === 'warn' ? '#d97706' : '#2563eb';
        actionBtn.style.cssText = `
            flex-shrink: 0;
            background: ${btnBg};
            color: #ffffff;
            border: none;
            border-radius: 7px;
            padding: 7px 13px;
            min-height: 34px;
            font-weight: 600;
            font-size: 0.85rem;
            cursor: pointer;
            touch-action: manipulation;
        `;
        actionBtn.addEventListener('click', () => {
            clearAllUserNotices();
            if (typeof onAction === 'function') {
                onAction();
            }
        });

        banner.appendChild(msgSpan);
        banner.appendChild(actionBtn);
        activeNoticeMeta = { kind, prioNum, text: detailText };
        (document.documentElement || document.body).appendChild(banner);
    };

    /**
     * 🔕 Chiude e annulla l'avviso di scadenza imminente del visore.
     *
     * @returns {void}
     */
    const dismissViewerExpiryWarning = () => {
        clearTimeout(viewerExpiryWarnTimer);
        viewerExpiryWarnTimer = null;
        const blocker = document.getElementById(UNIVERSAL_NOTICE_BLOCKER_ID);
        if (blocker && blocker.dataset.noticeKind === 'viewer_expiry') {
            clearAllUserNotices();
        }
        const warnEl = document.getElementById(VIEWER_WARN_NOTICE_ID);
        if (warnEl) warnEl.remove();
    };

    const VAULT_CLOSED_CARD_ID = 'PA-caveau-chiuso-blocker';
    const SESSION_ACTIVITY_CARD_ID = 'PA-session-activity-blocker';
    const VAULT_CLOSED_SUPPRESS_SESSION_KEY = 'pa_caveau_chiuso_suppress_tab_v1';
    const VAULT_CLOSED_SUPPRESS_7D_KEY = 'pa_caveau_chiuso_suppress_7d_v1';
    const SESSION_STATUS_REFRESH_MS = 15 * 1000;
    let sessionIdleWarned = false;
    let sessionTtlWarned = false;
    let sessionStatusAt = 0;
    let sessionUnlocked = false;
    let sessionStatusKnown = false; // true dopo la prima risposta valida del SW (evita il falso "Caveau chiuso" all'avvio)
    // 🙈 Dopo blocco in background (60s): VIETATO mostrare "Caveau Chiuso". Solo PIN.
    // Si azzera solo dopo sblocco riuscito (markSessionOpenNow).
    let blockCaveauChiusoAfterBackground = false;

    // 🔄📡 Preferenza: auto-sync della stiva a ogni sblocco PIN / Passkey (non al restore sessione).
    const AUTOSYNC_ON_UNLOCK_KEY = 'panzer_autosync_on_unlock_v1';
    /**
     * 📥 Legge il flag auto-sync allo sblocco (default: true).
     * @returns {boolean}
     */
    const getAutosyncOnUnlock = () => {
        try {
            const raw = localStorage.getItem(AUTOSYNC_ON_UNLOCK_KEY);
            if (raw === null || raw === undefined) return true;
            return raw === '1' || raw === 'true';
        } catch (_) {
            return true;
        }
    };
    /**
     * 💾 Persiste il flag auto-sync allo sblocco.
     * @param {boolean} enabled
     * @returns {void}
     */
    const setAutosyncOnUnlock = (enabled) => {
        try {
            localStorage.setItem(AUTOSYNC_ON_UNLOCK_KEY, enabled ? '1' : '0');
        } catch (_) {}
    };
    // 🧾 Richiesta di sync in attesa dei prerequisiti (manifesto, sync precedente, caveau aperto).
    let autosyncPending = false;
    let autosyncRetryTimer = null;
    // 🔁 Sopravvive al ricaricamento tecnico della pagina (stessa scheda).
    const PENDING_SYNC_KEY = 'panzer_pending_sync_v1';

    /**
     * 🧽 Annulla la richiesta di sync in coda.
     * @returns {void}
     */
    const cancelPendingSync = () => {
        autosyncPending = false;
        clearTimeout(autosyncRetryTimer);
        autosyncRetryTimer = null;
    };

    /**
     * 🚦 Avvia il sync in coda appena tutti i prerequisiti sono soddisfatti.
     * Richiamata allo sblocco, a manifesto caricato e finché un altro sync è attivo.
     * @returns {void}
     */
    const flushPendingSync = () => {
        clearTimeout(autosyncRetryTimer);
        autosyncRetryTimer = null;
        if (!autosyncPending) return;
        const sdkInst = getSdkInstance();
        if (sdkInst && (sdkInst._isPurging || sdkInst._wipeConfirmed)) {
            cancelPendingSync();
            return;
        }
        // Offline o caveau chiuso: resta in coda (onOnline / prossimo sblocco).
        if (!navigator.onLine || (sessionStatusKnown && !sessionUnlocked)) return;
        if (!manifestCache) return; // ripresa dal loader del manifesto
        if (sdkInst?.isSyncActive?.()) {
            autosyncRetryTimer = setTimeout(flushPendingSync, 2000);
            return;
        }
        if (!btnSync) return;
        autosyncPending = false;
        btnSync.click();
    };

    /**
     * 📌 Mette in coda un sync e tenta subito di avviarlo.
     * @returns {void}
     */
    const queueSync = () => {
        autosyncPending = true;
        flushPendingSync();
    };

    /**
     * 🚀 Richiede il sync dopo uno sblocco esplicito PIN/Passkey (non al restore sessione).
     * Se il manifesto non è ancora arrivato la richiesta resta in coda, non viene scartata.
     * @returns {void}
     */
    const maybeTriggerAutosyncAfterUnlock = () => {
        if (!getAutosyncOnUnlock()) return;
        if (!navigator.onLine) {
            logToTerminal('info', `🔄📴 [ AUTO-SYNC ] Sblocco online richiesto: rete assente, sync rimandato`);
        } else {
            logToTerminal('sync', `🔄📡 [ AUTO-SYNC ] Sblocco → sincronizzazione stiva richiesta\n` +
                `   └─ ${manifestCache ? 'Preferenza attiva (panzer_autosync_on_unlock_v1)' : 'In attesa del manifesto'}`);
        }
        queueSync();
    };

    /**
     * ✅ Segna subito il caveau come aperto dopo uno sblocco riuscito (PIN, Passkey, setup),
     * senza attendere il prossimo polling di stato.
     *
     * @returns {void}
     */
    const markSessionOpenNow = () => {
        sessionUnlocked = true;
        sessionStatusKnown = true;
        sessionStatusAt = Date.now();
        // ✅ Sblocco riuscito: si può di nuovo mostrare "Caveau Chiuso" in primo piano.
        blockCaveauChiusoAfterBackground = false;
        vaultLockingInProgress = false;
    };

    /**
     * 🔓✅ Commit UI unico post-sblocco (PIN / Passkey / restore).
     * Idempotente: riallinea flag, card, chip e dashboard senza dipendere da un refresh pagina.
     *
     * @param {Object} [opts]
     * @param {boolean} [opts.resumePending=true] - Riapre eventuale documento 403 in coda.
     * @param {boolean} [opts.fromUnlock=false] - True solo dopo PIN/Passkey/setup espliciti (auto-sync).
     * @returns {void}
     */
    const commitUiAfterUnlock = (opts = {}) => {
        const resumePending = opts.resumePending !== false;
        const fromUnlock = opts.fromUnlock === true;
        try {
            const sdkInst = getSdkInstance();
            if (sdkInst && sdkInst.vaultManager && typeof sdkInst.vaultManager.acknowledgeUnlocked === 'function') {
                sdkInst.vaultManager.acknowledgeUnlocked();
            }
        } catch (_) {}
        markSessionOpenNow();
        dismissVaultClosedCard();
        clearAllUserNotices();
        dismissSessionActivityPrompt();
        try {
            const sdkInst = getSdkInstance();
            updateSessionChip(sdkInst && sdkInst.vaultManager ? sdkInst.vaultManager : null);
        } catch (_) {}
        restoreDashboardAfterUnlock();
        // 🔄 Auto-sync solo su sblocco esplicito (PIN / Passkey / setup), non sul restore sessione.
        if (fromUnlock) {
            maybeTriggerAutosyncAfterUnlock();
        }
        // 🔁 Sync interrotto da un ricaricamento tecnico: riprende anche dopo il restore sessione.
        try {
            if (sessionStorage.getItem(PENDING_SYNC_KEY) === '1') {
                sessionStorage.removeItem(PENDING_SYNC_KEY);
                queueSync();
            }
        } catch (_) {}
        flushPendingSync(); // richieste rimaste in coda mentre il caveau era chiuso
        // 🧰 Pagina di servizio: si apre solo dopo PIN/Passkey inseriti (mai su sessione ripristinata).
        if (resumePending && pendingServiceUrl) {
            const url = pendingServiceUrl;
            pendingServiceUrl = null;
            if (navigator.onLine) {
                window.location.assign(url); // stessa finestra: resta dentro la PWA
                return;
            }
            logToTerminal('warn', '🧰📴 [ SERVIZIO ] Rete persa: pagina non aperta');
        }
        if (resumePending && typeof resumePendingOpen === 'function') {
            resumePendingOpen();
        }
    };

    /**
     * 🏷️ Aggiorna il chip di stato sessione nell'header (aperto + conto alla rovescia / chiuso).
     *
     * @param {Object|null} vm - Istanza del VaultManager.
     * @returns {void}
     */
    const updateSessionChip = (vm) => {
        const chip = document.getElementById('PA-session-chip');
        const label = document.getElementById('PA-session-chip-text');
        if (!chip || !label) return;

        let state = 'checking';
        let text = 'Verifica sessione…';
        if (vm && sessionStatusKnown) {
            if (sessionUnlocked) {
                const { idleMs, ttlMs } = vm.getRemainingTimes();
                const leftMs = (ttlMs !== null && ttlMs !== undefined) ? Math.min(idleMs, ttlMs) : idleMs;
                const total = Math.max(0, Math.ceil(leftMs / 1000));
                const mm = String(Math.floor(total / 60)).padStart(2, '0');
                const ss = String(total % 60).padStart(2, '0');
                state = total <= 60 ? 'warn' : 'open';
                text = `🔓 Caveau aperto · ${mm}:${ss}`;
            } else {
                state = 'locked';
                text = '🔒 Caveau chiuso · Sblocca';
            }
        }
        if (chip.dataset.state !== state) chip.dataset.state = state;
        if (label.textContent !== text) label.textContent = text;
    };

    const sessionChipEl = document.getElementById('PA-session-chip');
    if (sessionChipEl) {
        sessionChipEl.addEventListener('click', () => {
            if (sessionChipEl.dataset.state === 'locked' && typeof showPinModal === 'function') {
                showPinModal('unlock', '🔒🔑 Inserisci il PIN o usa Passkey per sbloccare il caveau:');
            }
        });
    }

    /**
     * 🔌 Restituisce l'istanza attiva di PanzerSDK se inizializzata.
     *
     * @returns {PanzerSDK|null} Istanza SDK o null.
     */
    const getSdkInstance = () => (typeof sdk !== 'undefined' && sdk) ? sdk : null;

    /**
     * 🤫 Verifica se l'avviso di caveau chiuso è stato silenziato per sessione o per 7 giorni.
     *
     * @returns {boolean} True se l'avviso è attualmente silenziato.
     */
    const isVaultClosedSuppressed = () => {
        const mem = (typeof window !== 'undefined' && window.__panzerSuppressMem) || null;
        try {
            if (sessionStorage.getItem(VAULT_CLOSED_SUPPRESS_SESSION_KEY) === '1') return true;
        } catch (_) {
            if (mem && mem.get(VAULT_CLOSED_SUPPRESS_SESSION_KEY) === true) return true;
        }
        try {
            const raw7d = localStorage.getItem(VAULT_CLOSED_SUPPRESS_7D_KEY);
            if (raw7d) {
                const until = Number(raw7d);
                if (Number.isFinite(until) && Date.now() < until) return true;
                localStorage.removeItem(VAULT_CLOSED_SUPPRESS_7D_KEY);
            }
        } catch (_) {
            if (mem && mem.has(VAULT_CLOSED_SUPPRESS_7D_KEY)) {
                const until = mem.get(VAULT_CLOSED_SUPPRESS_7D_KEY);
                if (typeof until === 'number' && Date.now() < until) return true;
                mem.delete(VAULT_CLOSED_SUPPRESS_7D_KEY);
            }
        }
        return false;
    };

    /**
     * 🪟 Delega al metodo interno dell'SDK il rendering di una card di blocco modale.
     *
     * @param {Object} blockerCfg - Configurazione del blocker.
     * @returns {boolean} True se il rendering tramite SDK è stato eseguito.
     */
    const renderCardBlockerViaSdk = (blockerCfg) => {
        const sdkInst = getSdkInstance();
        if (sdkInst && typeof sdkInst._renderModalBlocker === 'function') {
            sdkInst._renderModalBlocker(blockerCfg);
            return true;
        }
        return false;
    };

    /**
     * 🔒 Mostra il modale o avviso di caveau chiuso con opzioni di sblocco o prosecuzione lettura.
     *
     * @param {string} [detailText] - Messaggio esplicativo mostrato all'utente.
     * @returns {void}
     */
    const showCaveauChiusoModal = (detailText = 'Il caveau è attualmente <strong>chiuso</strong> e la chiave in RAM è stata bonificata.<br><br>Puoi <strong>continuare a leggere</strong> l\'eventuale documento già aperto nel visore, ma per accedere ad altre risorse o operazioni protette devi <strong>sbloccare nuovamente il caveau</strong>.') => {
        const vm = getSdkInstance() && getSdkInstance().vaultManager;
        // 🤫 REGOLA ASSOLUTA: dopo background (60s) NON mostrare mai "Caveau Chiuso".
        // Solo PIN/Passkey fino allo sblocco riuscito.
        if (blockCaveauChiusoAfterBackground) return;
        if (document.visibilityState !== 'visible') return;
        if (vm && (vm._silentLock || vm._lockedWhileHidden)) return;
        const openPin = document.getElementById('PA-pin-manager-modal');
        if (openPin && openPin.style.display !== 'none') return; // il PIN è già a video

        if (isVaultClosedSuppressed()) {
            logToTerminal('vault', `🔕🔒 [ CAVEAU ] Avviso Caveau Chiuso silenziato\n` +
            `   └─ Preferenza attiva per scheda/PWA o 7 giorni`)
            return;
        }

        const rendered = renderCardBlockerViaSdk({
            Icons: '🔒🗄️',
            blockerID: VAULT_CLOSED_CARD_ID,
            title: 'Caveau Chiuso',
            message: detailText,
            overlayBg: 'rgba(15, 23, 42, 0.82)',
            cardBg: '#1e293b',
            borderColor: '#334155',
            titleColor: '#facc15',
            textColor: '#e2e8f0',
            checkboxes: [
                {
                    id: 'pa-suppress-tab-pwa',
                    key: 'suppressTabOrPwa',
                    label: 'Non mostrare più finché non chiudi la scheda browser o la PWA',
                    storageKey: VAULT_CLOSED_SUPPRESS_SESSION_KEY,
                    storageKind: 'session',
                    color: '#cbd5e1'
                },
                {
                    id: 'pa-suppress-7-days',
                    key: 'suppress7Days',
                    label: 'Non mostrare per 7 giorni',
                    storageKey: VAULT_CLOSED_SUPPRESS_7D_KEY,
                    storageKind: 'local7d',
                    color: '#cbd5e1'
                }
            ],
            buttons: [
                {
                    text: '🔓 Sblocca ora',
                    bg: '#2563eb',
                    color: '#ffffff',
                    closeOnClick: true,
                    action: () => {
                        if (typeof showPinModal === 'function') {
                            showPinModal('unlock', '🔒🔑 Inserisci il PIN o usa Passkey per sbloccare il caveau:');
                        }
                    }
                },
                {
                    text: '📖 Continua a leggere',
                    bg: '#334155',
                    color: '#f8fafc',
                    border: '1px solid #475569',
                    closeOnClick: true,
                    action: () => {
                        logToTerminal('vault', `📖🔒 [ CAVEAU ] Prosecuzione lettura con caveau chiuso\n` +
            `   └─ Scelta confermata dall'operatore`)
                    }
                }
            ]
        });

        if (!rendered) {
            renderUniversalNotice({
                kind: 'vault_locked',
                priority: 'critical',
                detailText: '🔒 Caveau Chiuso: sblocca la sessione con PIN o Passkey per accedere alle risorse protette.',
                actionLabel: '🔓 Sblocca ora',
                actionStyle: 'primary',
                placement: 'top',
                onAction: () => {
                    if (typeof showPinModal === 'function') {
                        showPinModal('unlock', '🔒🔑 Inserisci il PIN o usa Passkey per sbloccare il caveau:');
                    }
                }
            });
        }
    };

    /**
     * 🚨 Alias di notifica per informare l'utente che il caveau risulta bloccato.
     *
     * @param {string} [detailText] - Messaggio esplicativo.
     * @returns {void}
     */
    const showLockedVaultAlert = (detailText = 'Il caveau è attualmente <strong>chiuso</strong> e la chiave in RAM è stata bonificata.<br><br>Puoi <strong>continuare a leggere</strong> l\'eventuale documento già aperto nel visore, ma per accedere ad altre risorse o operazioni protette devi <strong>sbloccare nuovamente il caveau</strong>.') => {
        showCaveauChiusoModal(detailText);
    };

    /**
     * 🗄️ Alias di notifica per mostrare l'avviso di chiusura del caveau.
     *
     * @param {string} [detailText] - Messaggio esplicativo.
     * @returns {void}
     */
    const showVaultClosedNotice = (detailText = 'Il caveau è attualmente <strong>chiuso</strong> e la chiave in RAM è stata bonificata.<br><br>Puoi <strong>continuare a leggere</strong> l\'eventuale documento già aperto nel visore, ma per accedere ad altre risorse o operazioni protette devi <strong>sbloccare nuovamente il caveau</strong>.') => {
        showCaveauChiusoModal(detailText);
    };

    /**
     * ⏱️ Mostra il prompt di verifica attività prima della scadenza per inattività o per TTL.
     *
     * @param {number} secsLeft - Secondi residui stimati.
     * @param {'idle'|'ttl'} [reason='idle'] - Motivo della scadenza imminente.
     * @returns {void}
     */
    const showSessionActivityPrompt = (secsLeft, reason = 'idle') => {
        if (document.visibilityState && document.visibilityState !== 'visible') return;
        const isTtl = reason === 'ttl';
        if (isTtl) return;
        const promptText = `Il caveau si blocca per inattività tra circa <strong>${secsLeft}s</strong>.<br><br>Premi <strong>Continua</strong> per restare nella sessione.`;
        const buttonText = '▶ Continua';
        const rendered = renderCardBlockerViaSdk({
            Icons: '⏱️🛡️',
            blockerID: SESSION_ACTIVITY_CARD_ID,
            title: 'Verifica Attività di Sessione',
            message: promptText,
            overlayBg: 'rgba(15, 23, 42, 0.82)',
            cardBg: '#1e293b',
            borderColor: '#334155',
            titleColor: '#38bdf8',
            textColor: '#e2e8f0',
            buttons: [
                {
                    text: buttonText,
                    bg: '#2563eb',
                    color: '#ffffff',
                    closeOnClick: true,
                    action: () => {
                        const sdkInst = getSdkInstance();
                        if (sdkInst && sdkInst.vaultManager && typeof sdkInst.vaultManager.resetInactivityTimer === 'function') {
                            sdkInst.vaultManager.resetInactivityTimer();
                        }
                        if (sandboxModal && sandboxModal.classList.contains('active')) {
                            armViewerTimer(true);
                        }
                        armSessionActivityTimer();
                        logToTerminal('vault', `▶✅ [ SESSIONE ] Interazione registrata\n` +
            `   └─ Timer di attività, sessione e inattività riallineati`)
                    }
                }
            ]
        });

        if (!rendered) {
            renderUniversalNotice({
                kind: 'viewer_expiry',
                priority: 'warning',
                detailText: isTtl
                    ? `⏳ TTL del caveau in scadenza (~${secsLeft}s): poi servirà un nuovo sblocco.`
                    : `⏳ Blocco per inattività tra ~${secsLeft}s. Premi Continua per proseguire.`,
                actionLabel: buttonText,
                actionStyle: 'warn',
                placement: 'bottom',
                suppressIfDuplicate: true,
                onAction: () => {
                    const sdkInst = getSdkInstance();
                    if (sdkInst && sdkInst.vaultManager && typeof sdkInst.vaultManager.resetInactivityTimer === 'function') {
                        sdkInst.vaultManager.resetInactivityTimer();
                    }
                    armSessionActivityTimer();
                }
            });
        }
    };

    // 🔁 Riabilita l'avviso di inattività (dopo conferma dell'utente).
    /**
     * 🔁 Reimposta il flag di preavviso di inattività di sessione.
     *
     * @returns {void}
     */
    const armSessionActivityTimer = () => {
        sessionIdleWarned = false;
    };

    /**
     * ❎ Chiude la card di verifica attività di sessione.
     *
     * @returns {void}
     */
    const dismissSessionActivityPrompt = () => dismissCard(SESSION_ACTIVITY_CARD_ID);

    /**
     * ❎ Chiude la card di avviso di caveau chiuso.
     *
     * @returns {void}
     */
    const dismissVaultClosedCard = () => dismissCard(VAULT_CLOSED_CARD_ID);

    /**
     * 🗑️ Rimuove una card modale dal DOM e ripristina lo scorrimento della pagina.
     *
     * @param {string} cardId - Identificativo DOM della card.
     * @returns {void}
     */
    const dismissCard = (cardId) => {
        const card = document.getElementById(cardId);
        if (!card) return;
        card.remove();
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
    };

    /**
     * 🔄 Aggiorna periodicamente lo stato di sblocco del caveau interrogando il VaultManager.
     *
     * @param {Object} vm - Istanza del VaultManager.
     * @returns {void}
     */
    const refreshSessionStatus = (vm) => {
        sessionStatusAt = Date.now();
        vm.checkStatus((status) => {
            if (!status || status.timedOut) return; // nessuna risposta: stato ignoto, si riprova
            const unlocked = !!status.unlocked;
            sessionStatusKnown = true;
            // 🛡️🧹 Evita di mostrare "Caveau Chiuso" durante purga/wipe, blocco in background
            // o se la stiva non è più configurata. "Caveau Chiuso" solo con scheda in uso (visibile)
            // dopo scadenza sessione in primo piano (mai dopo background 60s).
            const sdkInst = getSdkInstance();
            const wipeOrPurgeActive = !!(sdkInst && (sdkInst._isPurging || sdkInst._wipeConfirmed));
            const silentOrBg = !!(vm._silentLock || vm._lockedWhileHidden);
            const tabVisible = !document.visibilityState || document.visibilityState === 'visible';
            // 🙈 Scheda nascosta o post-background: non mostrare "Caveau Chiuso".
            // Se il SW conferma unlocked, riallinea comunque (flag silent possono essere residuali post-unlock).
            if (!tabVisible || blockCaveauChiusoAfterBackground || silentOrBg) {
                if (unlocked) {
                    markSessionOpenNow();
                    try {
                        if (vm && typeof vm.acknowledgeUnlocked === 'function') vm.acknowledgeUnlocked();
                    } catch (_) {}
                } else {
                    sessionUnlocked = false;
                }
                if (blockCaveauChiusoAfterBackground) dismissVaultClosedCard();
                return;
            }
            // Solo transizione unlocked→locked a scheda visibile, in primo piano, MAI dopo background.
            if (
                !wipeOrPurgeActive &&
                status.configured &&
                sessionUnlocked &&
                !unlocked
            ) {
                dismissSessionActivityPrompt();
                showVaultClosedNotice();
            }
            sessionUnlocked = unlocked;
        });
    };

    // 🙈 Scadenze a scheda nascosta: nessun avviso, al rientro solo la richiesta PIN.
    let unlockedWhenHidden = false;
    document.addEventListener('visibilitychange', () => {
        const sdkInst = getSdkInstance();
        const vm = sdkInst && sdkInst.vaultManager;
        if (!vm) return;
        if (document.visibilityState === 'hidden') {
            unlockedWhenHidden = sessionUnlocked;
            sessionUnlocked = false;
            // Qualsiasi card informativa non deve restare in sospeso dietro la scheda.
            dismissVaultClosedCard();
            return;
        }
        // 🔓 Rientro in primo piano: se c'era stato un blocco background, SOLO PIN.
        // Eccezione: sblocco appena completato (grace) → non ribloccare l'UI.
        const withinUnlockGrace = !!(vm._isWithinUnlockGrace && vm._isWithinUnlockGrace());
        if (!withinUnlockGrace && (blockCaveauChiusoAfterBackground || vm._silentLock || vm._lockedWhileHidden)) {
            dismissVaultClosedCard();
            clearAllUserNotices();
            sessionUnlocked = false;
            sessionStatusKnown = true;
            // PIN: lo richiede handleVisibilityResume / handleForegroundVaultResume.
            // Qui non aprire "Caveau Chiuso" in nessun caso.
            unlockedWhenHidden = false;
            return;
        }
        if (withinUnlockGrace) {
            markSessionOpenNow();
            try { vm.acknowledgeUnlocked?.(); } catch (_) {}
        }
        if (!unlockedWhenHidden) return;
        unlockedWhenHidden = false;
        // Rientro entro i 60 s: il SW (anche se riavviato) ripristina la chiave dalla
        // sessione cifrata (TTL 10 min). Se la chiave è viva, il caveau resta aperto.
        vm.checkStatus((status) => {
            if (!status || status.timedOut) {
                // Stato ignoto: non dichiarare chiuso; un eventuale 403 chiederà il PIN.
                sessionUnlocked = true;
                return;
            }
            if (status.configured && !status.unlocked) {
                blockCaveauChiusoAfterBackground = true;
                dismissVaultClosedCard();
                vm.lockAll('background_timeout', '🔒 Sessione scaduta in background. Inserisci il PIN o usa Passkey:');
            } else if (status.unlocked) {
                markSessionOpenNow();
            }
        });
    });

    // ⏱️ Verifica attività: avvisa PRIMA della scadenza più vicina (inattività o TTL del caveau).
    setInterval(() => {
        const sdkInst = getSdkInstance();
        const vm = sdkInst && sdkInst.vaultManager;
        updateSessionChip(vm);
        if (!vm || document.visibilityState !== 'visible') return;

        const { idleMs, ttlMs } = vm.getRemainingTimes();
        const ttlElapsed = sessionUnlocked && ttlMs === 0;
        if (Date.now() - sessionStatusAt >= (ttlElapsed ? 2000 : SESSION_STATUS_REFRESH_MS)) {
            refreshSessionStatus(vm);
        }
        if (!sessionUnlocked) return;

        const leadMs = computeExpiryWarnLeadMs(vm.INACTIVITY_LIMIT_MS);
        const ttlLeadMs = computeExpiryWarnLeadMs(vm.getMaxIdleMs());
        if (idleMs > leadMs) sessionIdleWarned = false;
        if (ttlMs === null || ttlMs > ttlLeadMs) sessionTtlWarned = false;

        if (idleMs > 0 && idleMs <= leadMs && !sessionIdleWarned) {
            sessionIdleWarned = true;
            showSessionActivityPrompt(Math.ceil(idleMs / 1000), 'idle');
        }
    }, 1000);

    /**
     * ⏳ Mostra l'avviso di chiusura automatica per inattività del visore e della sessione.
     *
     * @param {number} secsLeft - Secondi stimati prima della chiusura.
     * @returns {void}
     */
    const showViewerExpiryWarning = (secsLeft) => {
        if (!sandboxModal || !sandboxModal.classList.contains('active')) return;
        const msg = `⏳ Visore e attività: chiusura automatica tra ~${secsLeft}s per inattività. Vuoi continuare?`;
        renderUniversalNotice({
            kind: 'viewer_expiry',
            priority: 'warning',
            detailText: msg,
            actionLabel: '▶ Continua',
            actionStyle: 'warn',
            placement: 'bottom',
            suppressIfDuplicate: true,
            onAction: () => {
                armViewerTimer(true);
                const sdkInst = getSdkInstance();
                if (sdkInst && sdkInst.vaultManager && typeof sdkInst.vaultManager.resetInactivityTimer === 'function') {
                    sdkInst.vaultManager.resetInactivityTimer();
                }
                armSessionActivityTimer();
                logToTerminal('vault', `⏳✅ [ VISORE ] Timer visore e inattività riarmati\n` +
            `   └─ Conferma ricevuta dall'operatore`)
            }
        });
        logToTerminal('warn', `⏳⚠️ [ INATTIVITÀ ] Preavviso chiusura visore e sessione\n` +
            `   └─ Chiusura stimata tra ~${secsLeft}s per inattività`)
    };

    // 🧹 Riavvia il timer di pulizia del visore e il preavviso (solo se il visore è aperto).
    /**
     * ⏱️ Arma o riallinea il timer di inattività del visore e il relativo preavviso.
     *
     * @param {boolean} [forceReset=false] - Forza il ricalcolo della scadenza di inattività.
     * @returns {void}
     */
    const armViewerTimer = (forceReset = false) => {
        clearTimeout(viewerIdleTimer);
        viewerIdleTimer = null;
        clearTimeout(viewerExpiryWarnTimer);
        viewerExpiryWarnTimer = null;

        if (!sandboxModal || !sandboxModal.classList.contains('active')) {
            dismissViewerExpiryWarning();
            viewerSessionDeadline = 0;
            return;
        }

        const now = Date.now();
        if (forceReset || !viewerSessionDeadline || viewerSessionDeadline <= now) {
            viewerSessionDeadline = now + VIEWER_IDLE_MS;
        }
        // 🧱 L'inattività non può mai superare il tetto massimo assoluto: la chiusura oltre quel punto spetta al tetto.
        if (viewerMaxDeadline && viewerSessionDeadline > viewerMaxDeadline) viewerSessionDeadline = viewerMaxDeadline;
        const cappedByMax = !!viewerMaxDeadline && viewerSessionDeadline >= viewerMaxDeadline;
        // 🔕 Niente "Vuoi continuare?" se al tetto massimo mancano meno di 30 s (Continua non potrebbe prolungare nulla).
        const maxTooClose = () => !!viewerMaxDeadline && (viewerMaxDeadline - Date.now()) < 30 * 1000;

        // 🛑 Scadenza coincidente col tetto: lo gestisce il timer del tetto (avviso dedicato, nessun doppio messaggio).
        if (cappedByMax) {
            dismissViewerExpiryWarning();
            return;
        }

        const remaining = Math.max(1000, viewerSessionDeadline - now);
        const dynLead = computeExpiryWarnLeadMs(remaining);
        const warnDelay = computeExpiryWarnDelayMs(remaining);

        if (warnDelay <= 0) {
            if (!maxTooClose()) showViewerExpiryWarning(Math.max(1, Math.ceil(remaining / 1000)));
        } else {
            dismissViewerExpiryWarning();
            viewerExpiryWarnTimer = setTimeout(() => {
                if (!sandboxModal || !sandboxModal.classList.contains('active')) return;
                if (maxTooClose()) return;
                const remNow = Math.max(1, Math.ceil((viewerSessionDeadline - Date.now()) / 1000));
                showViewerExpiryWarning(remNow);
            }, warnDelay);
        }

        viewerIdleTimer = setTimeout(() => {
            dismissViewerExpiryWarning();
            viewerSessionDeadline = 0;
            logToTerminal('vault', `⏱️🧹 [ INATTIVITÀ ] Tempo di inattività scaduto\n` +
            `   └─ Chiusura visore e bonifica RAM avviate`)
            const sdkInst = getSdkInstance();
            if (sdkInst && sdkInst.vaultManager) {
                sdkInst.vaultManager.lockAll('inactivity', '🔒 Sessione scaduta per inattività. Inserisci il PIN o usa Passkey:');
            } else {
                closeSandbox();
            }
        }, remaining);
    };

    // ⏳🛑 TETTO MASSIMO ASSOLUTO DEL VISORE: parte solo all'apertura del documento, mai rinnovabile.
    /**
     * 🛑 Azzera timer, scadenza e avviso del tetto massimo assoluto del visore.
     *
     * @returns {void}
     */
    const clearViewerMaxSession = () => {
        clearTimeout(viewerMaxTimer);
        viewerMaxTimer = null;
        clearTimeout(viewerMaxWarnTimer);
        viewerMaxWarnTimer = null;
        viewerMaxDeadline = 0;
        viewerMaxWarnAcked = false;
        const blocker = document.getElementById(UNIVERSAL_NOTICE_BLOCKER_ID);
        if (blocker && blocker.dataset.noticeKind === VIEWER_MAX_NOTICE_KIND) clearAllUserNotices();
    };

    // ⏳📢 Preavviso non rinnovabile (solo "Ho capito"): priorità critica, così "viewer_expiry" non lo sostituisce.
    /**
     * 📢 Mostra l'avviso critico non rinnovabile del limite massimo di consultazione del visore.
     *
     * @returns {void}
     */
    const showViewerMaxWarning = () => {
        if (!viewerMaxDeadline || viewerMaxWarnAcked) return;
        if (document.visibilityState !== 'visible') return; // 🙈 mai a scheda nascosta (al rientro si ricontrolla)
        if (!sandboxModal || !sandboxModal.classList.contains('active')) return;
        const remaining = viewerMaxDeadline - Date.now();
        if (remaining <= 0) return;
        if (activeNoticeMeta && activeNoticeMeta.kind === VIEWER_MAX_NOTICE_KIND && document.getElementById(UNIVERSAL_NOTICE_BLOCKER_ID)) return;
        const mins = Math.round(VIEWER_MAX_SESSION_MS / 60000);
        renderUniversalNotice({
            kind: VIEWER_MAX_NOTICE_KIND,
            priority: 'critical',
            detailText: `⏳🛑 Limite massimo di consultazione del visore (${mins} min): chiusura tra ~${formatRemainingHuman(remaining)}. Il limite non è rinnovabile: salva ciò che serve prima della chiusura.`,
            actionLabel: 'Ho capito',
            actionStyle: 'warn',
            placement: 'bottom',
            onAction: () => {
                viewerMaxWarnAcked = true;
                logToTerminal('vault', `⏳✅ [ LIMITE VISORE ] Preavviso limite massimo confermato\n` +
            `   └─ Preso in carico dall'operatore`)
            }
        });
        logToTerminal('warn', `⏳🛑 [ LIMITE VISORE ] Preavviso tetto massimo di consultazione\n` +
            `   └─ Chiusura tra ~${formatRemainingHuman(remaining)} (limite non rinnovabile)`)
    };

    // 🛑🧹 Scadenza del tetto: chiude il visore, bonifica la RAM e impone un nuovo sblocco (senza preavviso se già scaduto).
    /**
     * 🧹 Chiude il visore, bonifica la RAM e forza il blocco alla scadenza del tetto massimo.
     *
     * @param {string} [source='timer'] - Origine della scadenza.
     * @returns {void}
     */
    const expireViewerMaxSession = (source = 'timer') => {
        if (!viewerMaxDeadline) return;
        const mins = Math.round(VIEWER_MAX_SESSION_MS / 60000);
        clearViewerMaxSession();
        logToTerminal('vault', `⏱️🛑🧹 [ LIMITE VISORE ] Tetto massimo di consultazione raggiunto\n` +
            `   ├─ Limite: ${mins} min\n` +
            `   └─ Origine: ${source} (chiusura visore e bonifica RAM)`)
        closeSandbox();
        const sdkInst = getSdkInstance();
        if (sdkInst && sdkInst.vaultManager) {
            // 🔄 Azzera il throttle di blocco così la scadenza del tetto al rientro impone sempre chiusura e PIN.
            sdkInst.vaultManager._lastFullLockAt = 0;
            sdkInst.vaultManager.lockAll('viewer_max_session', `🔒 Tempo massimo di consultazione del visore (${mins} min) raggiunto. Inserisci il PIN o usa Passkey:`);
        }
    };

    // ▶️🛑 Avvio: una sola volta per documento aperto; non viene mai richiamato da attività, zoom o "Continua".
    /**
     * ▶️ Avvia i timer di preavviso e scadenza per il tetto massimo del visore.
     *
     * @returns {void}
     */
    const startViewerMaxSession = () => {
        clearViewerMaxSession();
        viewerMaxDeadline = Date.now() + VIEWER_MAX_SESSION_MS;
        viewerMaxWarnTimer = setTimeout(showViewerMaxWarning, computeExpiryWarnDelayMs(VIEWER_MAX_SESSION_MS));
        viewerMaxTimer = setTimeout(() => expireViewerMaxSession('timer'), VIEWER_MAX_SESSION_MS);
    };

    // 👁️🛑 Rientro in primo piano (timer congelati/sospensione): se il tetto è già superato chiude subito, senza preavviso.
    /**
     * 👁️ Verifica il tetto massimo del visore al rientro in primo piano della scheda.
     *
     * @returns {void}
     */
    const checkViewerMaxOnResume = () => {
        if (!viewerMaxDeadline || document.visibilityState !== 'visible') return;
        if (!sandboxModal || !sandboxModal.classList.contains('active')) {
            clearViewerMaxSession();
            return;
        }
        const remaining = viewerMaxDeadline - Date.now();
        if (remaining <= 0) {
            expireViewerMaxSession('rientro');
        } else if (remaining <= computeExpiryWarnLeadMs(VIEWER_MAX_SESSION_MS)) {
            showViewerMaxWarning();
        }
    };

    // 🔁 Dopo lo sblocco riapre il documento che aveva ricevuto 403.
    /**
     * 🔁 Riapre nel visore l'eventuale documento rimasto in sospeso dopo uno sblocco.
     *
     * @returns {void}
     */
    const resumePendingOpen = () => {
        if (!pendingOpen) return;
        const p = pendingOpen;
        pendingOpen = null;
        setTimeout(() => openInSandbox(p.url, p.fileName), 150);
    };
    
    /**
     * 👁️🔐 Riallinea il Caveau alla riapertura della scheda in primo piano.
     * Emette l'eventuale log di bonifica accodato durante la chiusura in background,
     * chiude eventuali visori attivi e forza la richiesta PIN o Passkey anche se il TTL
     * nel Service Worker non è ancora scaduto.
     * @returns {boolean} True se era attiva una chiusura in background gestita al rientro.
     */
    const handleForegroundVaultResume = () => {
        // ☀️ Esegue il riallineamento solo quando il documento è effettivamente visibile
        if (document.visibilityState !== 'visible') return false;
        if (!sdk || !sdk.vaultManager || typeof sdk.vaultManager.handleVisibilityResume !== 'function') {
            return false;
        }

        // 🔒 SDK gestisce UNA sola richiesta PIN (idempotente su visibility/pageshow/focus).
        // Qui solo side-effect UI: niente secondo showPinModal.
        const vm = sdk.vaultManager;
        if (vm._isWithinUnlockGrace && vm._isWithinUnlockGrace()) {
            markSessionOpenNow();
            try { vm.acknowledgeUnlocked?.(); } catch (_) {}
            return false;
        }
        const wasLockedHidden = vm.handleVisibilityResume();
        if (wasLockedHidden) {
            // 🔕 Background → SOLO PIN. Chiudi e vieta "Caveau Chiuso".
            blockCaveauChiusoAfterBackground = true;
            dismissVaultClosedCard();
            clearAllUserNotices();
            if (typeof closeSandbox === 'function') {
                closeSandbox();
            }
            vaultLockingInProgress = false;
            sessionUnlocked = false;
            sessionStatusKnown = true;
        }
        return wasLockedHidden;
    };
    
    /**
     * 🎨 Foglio di stile unico dei modali PIN/Passkey (alimentato dal tema sigillato PIN_MODAL_THEME).
     * Iniettato una sola volta: sostituisce gli stili inline sparsi e abilita animazioni, focus ring,
     * layout mobile-safe (scroll interno, safe-area, tastiera) e rispetto di prefers-reduced-motion.
     *
     * @returns {void}
     */
    const PIN_MODAL_STYLE_ID = 'PA-pin-modal-style';
    const ensurePinModalStyles = () => {
        if (document.getElementById(PIN_MODAL_STYLE_ID)) return;
        const c = PIN_MODAL_THEME.colors;
        const css = `
.pa-pin-overlay{--pa-accent:${c.accent};--pa-primary:${c.primary};--pa-text:${c.textPrimary};--pa-text2:${c.textSecondary};--pa-muted:${c.textMuted};--pa-border:${c.borderSubtle};--pa-border-in:${c.borderInput};--pa-ok:${c.success};--pa-warn:${c.warning};--pa-err:${c.error};--pa-deep:${c.surfaceDeep};--pa-surface:${c.surfaceDark};
position:fixed;inset:0;z-index:2147483647;display:flex;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;box-sizing:border-box;
padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--pa-text);
background:radial-gradient(900px 500px at 50% -10%,rgba(56,189,248,.16),transparent 65%),rgba(2,6,23,.95);
-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);animation:pa-fade .2s ease-out both}
html:has(.pa-pin-overlay[style*="display: flex"]){overflow:hidden}
.pa-pin-card{position:relative;margin:auto;width:100%;max-width:400px;box-sizing:border-box;padding:28px 22px 22px;text-align:center;
background:linear-gradient(180deg,var(--pa-surface),${c.cardBg} 55%);border:1px solid var(--pa-border);border-radius:18px;
box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.03) inset;overflow:hidden;animation:pa-pop .26s cubic-bezier(.2,.9,.3,1.15) both}
.pa-pin-card::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,transparent,var(--pa-accent),transparent)}
.pa-pin-badge{box-sizing:border-box;min-width:64px;height:64px;padding:0 20px;margin:0 auto 12px;display:flex;align-items:center;justify-content:center;width:max-content;white-space:nowrap;font-size:26px;border-radius:32px;
background:radial-gradient(circle at 30% 25%,rgba(56,189,248,.28),rgba(15,23,42,.92));border:1px solid rgba(56,189,248,.35);box-shadow:0 0 28px rgba(56,189,248,.18)}
.pa-pin-entity{font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--pa-muted);margin-bottom:4px}
.pa-pin-title{margin:0 0 8px;font-size:1.18rem;font-weight:700;color:var(--pa-accent)}
.pa-pin-msg{margin:0 0 18px;min-height:2.7em;display:flex;align-items:center;justify-content:center;font-size:.9rem;line-height:1.4;color:var(--pa-text2);overflow-wrap:anywhere}
.pa-pin-close{position:absolute;top:10px;right:10px;width:36px;height:36px;display:flex;align-items:center;justify-content:center;background:transparent;color:var(--pa-muted);
border:1px solid var(--pa-border);border-radius:10px;cursor:pointer;font-size:1rem;line-height:1;transition:background .15s,color .15s}
.pa-pin-close:hover{background:rgba(148,163,184,.14);color:var(--pa-text)}
.pa-field{margin-bottom:12px;text-align:left}
.pa-field-row{display:flex;gap:6px;align-items:stretch}
.pa-pin-input{flex:1;min-width:0;box-sizing:border-box;padding:13px 12px;background:var(--pa-deep);border:1px solid var(--pa-border-in);border-radius:10px;color:var(--pa-text);
font-size:1.05rem;text-align:center;letter-spacing:3px;transition:border-color .15s,box-shadow .15s}
.pa-pin-input:focus{outline:none;border-color:var(--pa-accent);box-shadow:0 0 0 3px rgba(56,189,248,.22)}
.pa-pin-input::placeholder{letter-spacing:0;font-size:.88rem;color:var(--pa-muted)}
.pa-icon-btn{flex:0 0 auto;min-width:44px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;background:#1e293b;color:var(--pa-text);
border:1px solid var(--pa-border-in);border-radius:10px;cursor:pointer;font-size:1rem;line-height:1;transition:background .15s}
.pa-icon-btn:hover{background:#334155}
.pa-field-meta{display:flex;justify-content:space-between;gap:8px;min-height:1.15rem;margin-top:5px;font-size:.74rem;color:var(--pa-muted)}
.pa-field-hint{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere}
.pa-field-hint.is-ok,.pa-field-count.is-ok{color:var(--pa-ok)}
.pa-field-hint.is-warn{color:var(--pa-warn)}
.pa-field-hint.is-err{color:var(--pa-err)}
.pa-field-count{flex:0 0 auto;font-variant-numeric:tabular-nums}
.pa-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;padding:13px 14px;border-radius:10px;font-size:1rem;font-weight:700;
cursor:pointer;border:1px solid transparent;transition:filter .15s,background .15s,transform .05s}
.pa-btn:active:not(:disabled){transform:translateY(1px)}
.pa-btn:disabled{opacity:.65;cursor:progress}
.pa-btn+.pa-btn{margin-top:10px}
.pa-btn-primary{background:linear-gradient(180deg,#2563eb,var(--pa-primary));color:#fff;box-shadow:0 6px 18px rgba(29,78,216,.35)}
.pa-btn-primary:hover:not(:disabled){filter:brightness(1.1)}
.pa-btn-primary:disabled::before{content:"";width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:pa-spin .7s linear infinite}
.pa-btn-outline{background:transparent;color:var(--pa-accent);border-color:var(--pa-accent);font-weight:600;font-size:.95rem}
.pa-btn-outline:hover:not(:disabled){background:rgba(56,189,248,.1)}
.pa-btn-quiet{background:var(--pa-deep);color:var(--pa-text2);border-color:var(--pa-border);font-weight:600;font-size:.92rem}
.pa-btn-quiet:hover:not(:disabled){background:#111a2e}
.pa-pin-card button:focus-visible,.pa-pin-card input:focus-visible,.pa-pin-card textarea:focus-visible{outline:2px solid var(--pa-accent);outline-offset:2px}
.pa-shake{animation:pa-shake .38s cubic-bezier(.36,.07,.19,.97) both}
@keyframes pa-fade{from{opacity:0}to{opacity:1}}
@keyframes pa-pop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
@keyframes pa-shake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(3px)}30%,50%,70%{transform:translateX(-6px)}40%,60%{transform:translateX(6px)}}
@keyframes pa-spin{to{transform:rotate(360deg)}}
@media (max-width:420px){.pa-pin-card{padding:24px 16px 18px;border-radius:16px}}
@media (max-height:560px){.pa-pin-badge{display:none}.pa-pin-msg{min-height:0;margin-bottom:12px}}
@media (prefers-reduced-motion:reduce){.pa-pin-overlay,.pa-pin-card,.pa-shake{animation:none!important}.pa-btn-primary:disabled::before{animation-duration:1.8s}}
`;
        const styleEl = document.createElement('style');
        styleEl.id = PIN_MODAL_STYLE_ID;
        styleEl.textContent = css;
        document.head.appendChild(styleEl);
    };

    /**
     * 🔏 Modale Grafico Unificato per Gestione PIN e Passkey PRF (Setup, Sblocco, Cambio, Associa PRF).
     * Gestisce all'interno dello stesso involucro la creazione del caveau e la modifica del PIN
     * (inclusa la generazione opzionale di un PIN casuale a 32 caratteri con avviso, conferma e bonifica Zero-Trust),
     * lo sblocco con PIN o WebAuthn PRF e l'associazione della credenziale PRF.
     *
     * @param {'unlock'|'setup'|'change'|'register-prf'} [mode='unlock'] - Modalità operativa del modale.
     * @param {string} [messageText=PIN_MODAL_THEME.defaults.unlockMessage] - Messaggio informativo mostrato all'utente.
     * @returns {void}
     */
    const showPinModal = (mode = 'unlock', messageText = PIN_MODAL_THEME.defaults.unlockMessage) => {
        // 🕵️🚫 Se il blocker Incognito è attivo, nessun modale PIN/Creazione Caveau deve ricomparire sotto o sopra di esso
        if (document.getElementById(INCOGNITO_MODAL_THEME.blockerID)) return;
        // 🗑️🚨 Stesso discorso durante purga o wipe (anche se un controllo asincrono arriva in ritardo)
        if (document.getElementById(CACHE_WIPE_MODAL_THEME.blockerID) ||
            document.getElementById(PURGE_SUCCESS_MODAL_THEME.blockerID) ||
            sdk?._isPurging || sdk?._wipeConfirmed) return;
        const themeColors = PIN_MODAL_THEME.colors;
        const themeIcons = PIN_MODAL_THEME.icons;
        const themeTitles = PIN_MODAL_THEME.titles;
        const themePlaceholders = PIN_MODAL_THEME.placeholders;
        const themeButtons = PIN_MODAL_THEME.buttons;
        const themeLabels = PIN_MODAL_THEME.labels;
        const themeWarnings = PIN_MODAL_THEME.warnings;
        const themeMessages = PIN_MODAL_THEME.messages;
        const themeBusy = PIN_MODAL_THEME.busyLabels;

        // =========================================================================
        // 🪟 1. INIZIALIZZAZIONE CONTENITORE MODALE GLOBALE
        // =========================================================================
        ensurePinModalStyles();
        let pinModal = document.getElementById('PA-pin-manager-modal');
        if (!pinModal) {
            pinModal = document.createElement('div');
            pinModal.id = 'PA-pin-manager-modal';
            pinModal.className = 'pa-pin-overlay';
            pinModal.setAttribute('role', 'dialog');
            pinModal.setAttribute('aria-modal', 'true');
            pinModal.setAttribute('aria-labelledby', 'pa-pin-title');
            document.body.appendChild(pinModal);
        }

        // 🔏 Unlock già a video: non ricostruire il modale (evita doppio PIN / reset campi).
        if (mode === 'unlock') {
            dismissVaultClosedCard();
            dismissSessionActivityPrompt();
        }
        if (mode === 'unlock' && pinModal.style.display !== 'none' && pinModal.style.display !== '' && document.getElementById('pa-pin-1')
            && !['change', 'register-prf'].includes(pinModal.dataset.mode)) {
            return;
        }
        // 🔓 Sessione già sbloccata: non richiedere di nuovo il PIN.
        if (mode === 'unlock' && sessionUnlocked && !blockCaveauChiusoAfterBackground) {
            return;
        }
        pinModal.dataset.mode = mode; // letto da initVaultCheck per l'auto-chiusura se la sessione rientra

        // =========================================================================
        // 🧠 2. STATO LOCALE, GENERATORE RANDOM PIN (32) E BONIFICA ZERO-TRUST
        // =========================================================================
        let setupPinTemp = '';
        let generatedPinDraft = '';
        const supportsPinGenerator = (mode === 'setup' || mode === 'change');
        const canDismissModal = (mode === 'change' || mode === 'register-prf');

        const getTargetPinFields = () => {
            if (mode === 'change') {
                return {
                    first: document.getElementById('pa-pin-1'),
                    second: document.getElementById('pa-pin-2'),
                    applyDraft: (draft) => {
                        const p1El = document.getElementById('pa-pin-1');
                        const p2El = document.getElementById('pa-pin-2');
                        if (p1El) p1El.value = draft;
                        if (p2El) p2El.value = draft;
                        syncPinFieldMeta();
                        return p1El;
                    },
                    onAppliedMsg: themeMessages.genAppliedChange,
                    cleanBtnLabel: themeButtons.cleanAndReturnChange
                };
            }
            return {
                first: document.getElementById('pa-pin-1'),
                second: document.getElementById('pa-pin-2'),
                applyDraft: (draft) => {
                    const p1El = document.getElementById('pa-pin-1');
                    const p2El = document.getElementById('pa-pin-2');
                    if (p1El && p2El) {
                        p1El.value = draft;
                        p2El.value = draft;
                    }
                    syncPinFieldMeta();
                        return p1El;
                },
                onAppliedMsg: themeMessages.genAppliedSetup,
                cleanBtnLabel: themeButtons.cleanAndReturnSetup
            };
        };

        // 🎲 Generatore crittografico di PIN casuale a 32 caratteri (rejection sampling + Fisher-Yates + validazione pattern)
        const generateRandomStrongPin32 = () => {
            const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
            const lower = 'abcdefghijkmnopqrstuvwxyz';
            const digits = '23456789';
            const symbols = '!@#$%*-_=+?';
            const fullAlphabet = upper + lower + digits + symbols;
            const len = 32;
            const maxAttempts = 16;

            const pickFromAlphabet = (alphabet) => {
                const maxValid = Math.floor(256 / alphabet.length) * alphabet.length;
                const tmp = new Uint8Array(1);
                while (true) {
                    crypto.getRandomValues(tmp);
                    if (tmp[0] < maxValid) {
                        const ch = alphabet[tmp[0] % alphabet.length];
                        tmp[0] = 0;
                        return ch;
                    }
                }
            };

            const requiredGroups = [upper, lower, digits, symbols];
            const randByte = new Uint8Array(1);

            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                const outChars = [];
                for (let i = 0; i < requiredGroups.length; i++) {
                    outChars.push(pickFromAlphabet(requiredGroups[i]));
                }
                while (outChars.length < len) {
                    outChars.push(pickFromAlphabet(fullAlphabet));
                }

                for (let i = outChars.length - 1; i > 0; i--) {
                    const limit = Math.floor(256 / (i + 1)) * (i + 1);
                    let r = 0;
                    while (true) {
                        crypto.getRandomValues(randByte);
                        if (randByte[0] < limit) {
                            r = randByte[0] % (i + 1);
                            randByte[0] = 0;
                            break;
                        }
                    }
                    const swapTmp = outChars[i];
                    outChars[i] = outChars[r];
                    outChars[r] = swapTmp;
                }

                const pinStr = outChars.join('');
                outChars.fill('\0');

                if (validateNonTrivialPinUI(pinStr) === null) {
                    randByte[0] = 0;
                    return pinStr;
                }
            }

            randByte[0] = 0;
            throw new Error(themeMessages.pinRandomGenError);
        };

        // 🔄 Riallinea contatori/hint dei campi PIN dopo modifiche programmatiche del value (generatore, pulizia, reset).
        const syncPinFieldMeta = () => {
            pinModal.querySelectorAll('.pa-pin-input').forEach((el) => {
                el.dispatchEvent(new Event('input'));
            });
        };

        const setModalFeedback = (text, color = themeColors.warning) => {
            const msgEl = document.getElementById('pa-pin-modal-msg');
            if (msgEl) {
                msgEl.textContent = text;
                msgEl.style.color = color;
            }
            syncPinFieldMeta();
            // 📳 Errore: piccola scossa della card (rimossa a fine animazione per poterla rilanciare)
            if (color === themeColors.error) {
                const cardEl = pinModal.querySelector('.pa-pin-card');
                if (cardEl) {
                    cardEl.classList.remove('pa-shake');
                    void cardEl.offsetWidth;
                    cardEl.classList.add('pa-shake');
                    cardEl.addEventListener('animationend', () => cardEl.classList.remove('pa-shake'), { once: true });
                }
            }
        };

        // 🧹 Bonifica il riquadro interno del PIN generato e azzera la bozza temporanea
        const scrubGeneratedPinBox = () => {
            const genInp = document.getElementById('pa-gen-pin-input');
            const eyeBtn = document.getElementById('pa-gen-pin-eye-btn');
            const confirmRow = document.getElementById('pa-gen-pin-confirm-row');
            const confirmChk = document.getElementById('pa-gen-pin-confirm-chk');
            const cleanBtn = document.getElementById('pa-gen-pin-clean-btn');
            const copyFeedback = document.getElementById('pa-gen-pin-copy-msg');

            if (genInp) {
                const curLen = genInp.value.length || 32;
                genInp.value = '0'.repeat(curLen);
                genInp.value = '';
                genInp.type = 'password';
            }
            if (eyeBtn) {
                eyeBtn.textContent = themeIcons.showPin;
            }
            if (confirmChk) {
                confirmChk.checked = false;
                confirmChk.disabled = true;
            }
            if (confirmRow) {
                confirmRow.style.opacity = '0.5';
                confirmRow.style.cursor = 'not-allowed';
            }
            if (cleanBtn) {
                cleanBtn.disabled = true;
                cleanBtn.style.opacity = '0.55';
            }
            if (copyFeedback) {
                copyFeedback.textContent = '';
            }
            if (generatedPinDraft) {
                generatedPinDraft = '0'.repeat(generatedPinDraft.length);
                generatedPinDraft = '';
            }
        };

        const closeModalCleanly = () => {
            scrubGeneratedPinBox();
            if (setupPinTemp) {
                setupPinTemp = '0'.repeat(setupPinTemp.length);
                setupPinTemp = '';
            }
            ['pa-pin-old', 'pa-pin-1', 'pa-pin-2'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            // Cambio PIN: il flag lo azzera l'SDK a fine operazione. Passkey: comportamento invariato.
            if (mode === 'register-prf' && sdk?.vaultManager) sdk.vaultManager._isChangingPin = false;
            pinModal.style.display = 'none';
        };


        // =========================================================================
        // 🛡️ 3. VALIDAZIONE ROBUSTEZZA PIN E COSTRUTTORI ELEMENTI UI
        // =========================================================================
        const validateNonTrivialPinUI = (pinStr) => {
            if (typeof pinStr !== 'string' || pinStr.length < 16 || pinStr.length > 32) {
                return themeMessages.pinLengthRange;
            }
            const chars = Array.from(pinStr);
            const lower = pinStr.toLowerCase();
            if (new Set(chars).size < 6) {
                return themeMessages.pinTooFewUnique;
            }
            const freq = new Map();
            for (let i = 0; i < chars.length; i++) {
                freq.set(chars[i], (freq.get(chars[i]) || 0) + 1);
            }
            let entropy = 0;
            for (const c of freq.values()) {
                const p = c / chars.length;
                entropy -= p * Math.log2(p);
            }
            if (entropy < 2.35) {
                return themeMessages.pinLowEntropy;
            }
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
                return themeMessages.pinSequential;
            }
            for (let patLen = 1; patLen <= Math.floor(chars.length / 2); patLen++) {
                const unit = chars.slice(0, patLen).join('');
                const repeated = unit.repeat(Math.ceil(chars.length / patLen)).slice(0, chars.length);
                if (repeated === pinStr) {
                    return themeMessages.pinRepeatedPattern;
                }
            }
            for (let blockLen = 3; blockLen <= 8; blockLen++) {
                for (let i = 0; i <= chars.length - (blockLen * 2); i++) {
                    const b1 = chars.slice(i, i + blockLen).join('');
                    const b2 = chars.slice(i + blockLen, i + (blockLen * 2)).join('');
                    if (b1 === b2) {
                        return themeMessages.pinRepeatedBlock;
                    }
                }
            }
            const weakTokens = [
                'password', 'passphrase', 'admin', 'administrator', 'root', 'qwerty',
                'azerty', 'qwertz', 'letmein', 'welcome', 'changeme', 'default',
                'secret', 'vault', 'caveau', 'panzer', 'bunker', '1234567890',
                '0987654321', 'abcdefgh', 'zyxwvuts', 'iloveyou', 'monkey', 'dragon'
            ];
            const compact = lower.replace(/[^a-z0-9]/g, '');
            for (let i = 0; i < weakTokens.length; i++) {
                const tok = weakTokens[i];
                if (lower.includes(tok) || compact.includes(tok)) {
                    return themeMessages.pinWeakToken;
                }
            }
            return null;
        };

        const makePinRow = (id, placeholder, autocompleteValue, marginBottom = '12px') => {
            // 🧭 Ruolo del campo: nuovo PIN (setup/cambio), conferma, oppure PIN esistente
            const kind = (id === 'pa-pin-1' && autocompleteValue === 'new-password') ? 'new'
                : (id === 'pa-pin-2' ? 'confirm' : 'current');

            const field = document.createElement('div');
            field.className = 'pa-field';
            field.style.marginBottom = marginBottom;

            const row = document.createElement('div');
            row.className = 'pa-field-row';

            const inp = document.createElement('input');
            inp.type = 'password';
            inp.id = id;
            inp.name = id;
            inp.className = 'pa-pin-input';
            inp.placeholder = placeholder;
            inp.setAttribute('aria-label', placeholder);
            inp.minLength = 16;
            inp.maxLength = 32;
            inp.autocomplete = autocompleteValue;
            inp.spellcheck = false;
            inp.autocapitalize = 'off';
            inp.enterKeyHint = 'go';
            inp.setAttribute('autocorrect', 'off');

            // 👁️ Mostra/nascondi il PIN digitato (si richiude da solo dopo 15 s)
            const eyeTitle = 'Mostra o nascondi PIN';
            const eyeBtn = document.createElement('button');
            eyeBtn.type = 'button';
            eyeBtn.className = 'pa-icon-btn';
            eyeBtn.title = eyeTitle;
            eyeBtn.setAttribute('aria-label', eyeTitle);
            eyeBtn.setAttribute('aria-pressed', 'false');
            eyeBtn.textContent = themeIcons.showPin;
            let eyeTimer = null;
            const setVisible = (visible) => {
                inp.type = visible ? 'text' : 'password';
                eyeBtn.textContent = visible ? themeIcons.hidePin : themeIcons.showPin;
                eyeBtn.setAttribute('aria-pressed', String(visible));
                clearTimeout(eyeTimer);
                if (visible) eyeTimer = setTimeout(() => setVisible(false), 15000);
            };
            eyeBtn.addEventListener('click', () => {
                setVisible(inp.type === 'password');
                inp.focus();
            });

            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.className = 'pa-icon-btn';
            clearBtn.title = themeButtons.clearFieldTitle;
            clearBtn.setAttribute('aria-label', themeButtons.clearFieldTitle);
            clearBtn.textContent = themeIcons.clearField;
            clearBtn.addEventListener('click', () => {
                inp.value = '';
                setVisible(false);
                setModalFeedback(messageText, themeColors.textSecondary);
                inp.focus();
            });

            row.appendChild(inp);
            row.appendChild(eyeBtn);
            row.appendChild(clearBtn);

            // 📏 Riga meta: hint live (Caps Lock / robustezza / coincidenza) + contatore caratteri
            const meta = document.createElement('div');
            meta.className = 'pa-field-meta';
            const hint = document.createElement('span');
            hint.className = 'pa-field-hint';
            hint.setAttribute('aria-live', 'polite');
            const count = document.createElement('span');
            count.className = 'pa-field-count';
            meta.appendChild(hint);
            meta.appendChild(count);

            let capsOn = false;
            const refresh = () => {
                const v = inp.value;
                const n = v.length;
                count.textContent = `${n}/32`;
                count.classList.toggle('is-ok', n >= 16 && n <= 32);

                let text = '';
                let cls = '';
                if (capsOn) {
                    text = '⇪ Blocco Maiuscole attivo';
                    cls = 'is-warn';
                } else if (kind === 'new' && n > 0) {
                    if (n < 16) {
                        text = `Ancora ${16 - n} caratteri`;
                    } else {
                        const err = validateNonTrivialPinUI(v);
                        text = err || '✓ PIN robusto';
                        cls = err ? 'is-warn' : 'is-ok';
                    }
                } else if (kind === 'confirm' && n > 0) {
                    const first = document.getElementById('pa-pin-1');
                    if (first && first.value) {
                        if (first.value === v) {
                            text = '✓ I PIN coincidono';
                            cls = 'is-ok';
                        } else if (n >= first.value.length) {
                            text = themeMessages.pinMismatch;
                            cls = 'is-err';
                        }
                    }
                }
                hint.textContent = text;
                hint.className = 'pa-field-hint' + (cls ? ' ' + cls : '');
            };

            inp.addEventListener('input', () => {
                refresh();
                if (kind === 'new') {
                    const confirmEl = document.getElementById('pa-pin-2');
                    if (confirmEl) confirmEl.dispatchEvent(new Event('input'));
                }
            });
            const trackCaps = (e) => {
                if (typeof e.getModifierState === 'function') {
                    const next = e.getModifierState('CapsLock');
                    if (next !== capsOn) { capsOn = next; refresh(); }
                }
            };
            inp.addEventListener('keydown', trackCaps);
            inp.addEventListener('keyup', trackCaps);
            inp.addEventListener('blur', () => {
                if (capsOn) { capsOn = false; refresh(); }
            });
            inp._paSetVisible = setVisible; // usato dal listener globale: PIN sempre nascosto con scheda in background
            refresh();

            field.appendChild(row);
            field.appendChild(meta);
            return field;
        };

        // =========================================================================
        // 🧩 4. COSTRUZIONE DELLA CARD PER MODALITÀ (SETUP / CHANGE / PRF / UNLOCK)
        // =========================================================================
        const buildPinCardFragment = () => {
            const frag = document.createDocumentFragment();
            const card = document.createElement('div');
            card.dataset.entityName = PIN_MODAL_THEME.entityName;
            card.className = 'pa-pin-card';

            if (canDismissModal) {
                const closeXBtn = document.createElement('button');
                closeXBtn.type = 'button';
                closeXBtn.id = 'pa-pin-close-x';
                closeXBtn.setAttribute('aria-label', themeButtons.closeModalTitle);
                closeXBtn.title = themeButtons.closeModalTitle;
                closeXBtn.className = 'pa-pin-close';
                closeXBtn.textContent = themeIcons.closeModal;
                card.appendChild(closeXBtn);
            }

            const iconDiv = document.createElement('div');
            iconDiv.className = 'pa-pin-badge';
            iconDiv.setAttribute('aria-hidden', 'true');
            iconDiv.textContent = themeIcons.security;
            card.appendChild(iconDiv);

            const entityEl = document.createElement('div');
            entityEl.className = 'pa-pin-entity';
            entityEl.textContent = PIN_MODAL_THEME.entityName;
            card.appendChild(entityEl);

            const titleEl = document.createElement('h3');
            titleEl.id = 'pa-pin-title';
            titleEl.className = 'pa-pin-title';
            titleEl.textContent = themeTitles.securityBunker;
            card.appendChild(titleEl);

            const msgEl = document.createElement('p');
            msgEl.id = 'pa-pin-modal-msg';
            msgEl.className = 'pa-pin-msg';
            msgEl.setAttribute('role', 'status');
            msgEl.setAttribute('aria-live', 'polite');
            msgEl.textContent = messageText;
            card.appendChild(msgEl);

            let buttonText = themeButtons.unlockSubmit;

            if (supportsPinGenerator) {
                const isChangeMode = (mode === 'change');
                // 📦 Sotto-blocco A: Vista principale (setup o change) riutilizzata nello stesso modale
                const setupMainView = document.createElement('div');
                setupMainView.id = isChangeMode ? 'pa-change-main-view' : 'pa-setup-main-view';

                if (isChangeMode) {
                    setupMainView.appendChild(makePinRow('pa-pin-old', themePlaceholders.oldPin, 'current-password', '12px'));
                    setupMainView.appendChild(makePinRow('pa-pin-1', themePlaceholders.newPinChange, 'new-password', '12px'));
                    setupMainView.appendChild(makePinRow('pa-pin-2', themePlaceholders.confirmPinChange, 'new-password', '16px'));
                    buttonText = themeButtons.changeSubmit;
                } else {
                    setupMainView.appendChild(makePinRow('pa-pin-1', themePlaceholders.newPinSetup, 'new-password', '12px'));
                    setupMainView.appendChild(makePinRow('pa-pin-2', themePlaceholders.confirmPinSetup, 'new-password', '16px'));
                    buttonText = themeButtons.setupSubmit;
                }

                const actionBtn = document.createElement('button');
                actionBtn.id = 'pa-pin-action-btn';
                actionBtn.className = 'pa-btn pa-btn-primary';
                actionBtn.textContent = buttonText;
                setupMainView.appendChild(actionBtn);

                const genPinBtn = document.createElement('button');
                genPinBtn.type = 'button';
                genPinBtn.id = 'pa-gen-random-pin-btn';
                genPinBtn.className = 'pa-btn pa-btn-quiet';
                genPinBtn.textContent = themeButtons.generateRandomPin;
                setupMainView.appendChild(genPinBtn);

                card.appendChild(setupMainView);

                // 📦 Sotto-blocco B: Contenitore interno PIN generato (readOnly + 👁️ + 📋 + Avviso + ☑️ bloccata fino a copia + 🧹)
                const genBox = document.createElement('div');
                genBox.id = 'pa-setup-generated-box';
                genBox.style.cssText = 'display: none; text-align: left;';

                const genLabel = document.createElement('label');
                genLabel.htmlFor = 'pa-gen-pin-input';
                genLabel.style.cssText = `display: block; font-size: 0.85rem; color: ${themeColors.accent}; font-weight: 600; margin-bottom: 8px; text-align: center;`;
                genLabel.textContent = themeTitles.generatedPinLabel;
                genBox.appendChild(genLabel);

                const genRow = document.createElement('div');
                genRow.style.cssText = 'display: flex; gap: 6px; align-items: center; margin-bottom: 8px;';

                const genInp = document.createElement('input');
                genInp.type = 'password';
                genInp.id = 'pa-gen-pin-input';
                genInp.readOnly = true;
                genInp.setAttribute('aria-readonly', 'true');
                genInp.spellcheck = false;
                genInp.style.cssText = `flex: 1; min-width: 0; padding: 10px; box-sizing: border-box; background: ${themeColors.surfaceDeep}; border: 1px solid ${themeColors.borderSubtle}; color: ${themeColors.textPrimary}; font-size: 0.92rem; border-radius: 6px; text-align: center; letter-spacing: 1px;`;

                const eyeBtn = document.createElement('button');
                eyeBtn.type = 'button';
                eyeBtn.id = 'pa-gen-pin-eye-btn';
                eyeBtn.title = themeButtons.togglePinVisibilityTitle;
                eyeBtn.setAttribute('aria-label', themeButtons.togglePinVisibilityTitle);
                eyeBtn.style.cssText = `padding: 10px 11px; background: ${themeColors.modalBg}; color: ${themeColors.textPrimary}; border: 1px solid ${themeColors.borderSubtle}; border-radius: 6px; cursor: pointer; font-size: 0.95rem; line-height: 1;`;
                eyeBtn.textContent = themeIcons.showPin;

                genRow.appendChild(genInp);
                genRow.appendChild(eyeBtn);
                genBox.appendChild(genRow);

                const copyBtn = document.createElement('button');
                copyBtn.type = 'button';
                copyBtn.id = 'pa-gen-pin-copy-btn';
                copyBtn.style.cssText = `width: 100%; padding: 10px; margin-bottom: 6px; background: ${themeColors.modalBg}; color: ${themeColors.accent}; border: 1px solid ${themeColors.accent}; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 0.92rem;`;
                copyBtn.textContent = themeButtons.copyPin;
                genBox.appendChild(copyBtn);

                const copyFeedback = document.createElement('div');
                copyFeedback.id = 'pa-gen-pin-copy-msg';
                copyFeedback.style.cssText = `min-height: 18px; font-size: 0.82rem; color: ${themeColors.success}; text-align: center; margin-bottom: 10px;`;
                genBox.appendChild(copyFeedback);

                const warnArea = document.createElement('textarea');
                warnArea.id = 'pa-gen-pin-warning';
                warnArea.readOnly = true;
                warnArea.rows = 6;
                warnArea.style.cssText = `width: 100%; padding: 10px; box-sizing: border-box; background: ${themeColors.modalBg}; border: 1px solid ${themeColors.borderSubtle}; color: ${themeColors.textSecondary}; font-size: 0.82rem; line-height: 1.45; border-radius: 6px; resize: none; overflow-y: auto; margin-bottom: 12px;`;
                warnArea.value = isChangeMode
                    ? themeWarnings.generatedPinChange
                    : themeWarnings.generatedPinSetup;
                genBox.appendChild(warnArea);

                const confirmRow = document.createElement('label');
                confirmRow.id = 'pa-gen-pin-confirm-row';
                confirmRow.htmlFor = 'pa-gen-pin-confirm-chk';
                confirmRow.style.cssText = `display: flex; gap: 8px; align-items: flex-start; font-size: 0.84rem; color: ${themeColors.textPrimary}; cursor: not-allowed; opacity: 0.5; margin-bottom: 12px;`;

                const confirmChk = document.createElement('input');
                confirmChk.type = 'checkbox';
                confirmChk.id = 'pa-gen-pin-confirm-chk';
                confirmChk.disabled = true;
                confirmChk.style.cssText = `margin-top: 2px; width: 16px; height: 16px; accent-color: ${themeColors.primary}; cursor: pointer; flex-shrink: 0;`;

                const confirmSpan = document.createElement('span');
                confirmSpan.textContent = themeLabels.confirmSavedCheckbox;

                confirmRow.appendChild(confirmChk);
                confirmRow.appendChild(confirmSpan);
                genBox.appendChild(confirmRow);

                const cleanAndReturnBtn = document.createElement('button');
                cleanAndReturnBtn.type = 'button';
                cleanAndReturnBtn.id = 'pa-gen-pin-clean-btn';
                cleanAndReturnBtn.disabled = true;
                cleanAndReturnBtn.style.cssText = `width: 100%; padding: 11px; background: ${themeColors.surfaceDeep}; color: ${themeColors.textPrimary}; border: 1px solid ${themeColors.borderSubtle}; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 0.92rem; opacity: 0.55;`;
                cleanAndReturnBtn.textContent = isChangeMode ? themeButtons.cleanAndReturnChange : themeButtons.cleanAndReturnSetup;
                genBox.appendChild(cleanAndReturnBtn);

                card.appendChild(genBox);
            } else if (mode === 'register-prf') {
                card.appendChild(makePinRow('pa-pin-1', themePlaceholders.currentPinPrf, 'current-password', '12px'));
                const cancelBtn = document.createElement('button');
                cancelBtn.type = 'button';
                cancelBtn.id = 'pa-pin-cancel-btn';
                cancelBtn.className = 'pa-btn pa-btn-quiet';
                cancelBtn.style.marginBottom = '10px';
                cancelBtn.textContent = themeButtons.cancel;
                card.appendChild(cancelBtn);
                buttonText = themeButtons.registerPrfSubmit;

                const actionBtn = document.createElement('button');
                actionBtn.id = 'pa-pin-action-btn';
                actionBtn.className = 'pa-btn pa-btn-primary';
                actionBtn.textContent = buttonText;
                card.appendChild(actionBtn);
            } else {
                card.appendChild(makePinRow('pa-pin-1', themePlaceholders.unlockPin, 'current-password', '12px'));
                const prfBtn = document.createElement('button');
                prfBtn.type = 'button';
                prfBtn.id = 'pa-prf-unlock-btn';
                prfBtn.className = 'pa-btn pa-btn-outline';
                prfBtn.style.cssText = 'display: none; margin-bottom: 12px;';
                prfBtn.textContent = themeButtons.prfUnlock;
                card.appendChild(prfBtn);
                buttonText = themeButtons.unlockSubmit;

                const actionBtn = document.createElement('button');
                actionBtn.id = 'pa-pin-action-btn';
                actionBtn.className = 'pa-btn pa-btn-primary';
                actionBtn.textContent = buttonText;
                card.appendChild(actionBtn);
            }

            frag.appendChild(card);
            return frag;
        };

        // =========================================================================
        // 🔌 5. MONTAGGIO CARD E LISTENER DI NAVIGAZIONE / GENERAZIONE / PRF
        // =========================================================================
        pinModal.replaceChildren(buildPinCardFragment());
        pinModal.style.display = 'flex';

        const btn = document.getElementById('pa-pin-action-btn');
        const pin1Input = document.getElementById('pa-pin-1');
        if (pin1Input) pin1Input.focus({ preventScroll: true });

        const closeXBtn = document.getElementById('pa-pin-close-x');
        if (closeXBtn) {
            closeXBtn.addEventListener('click', closeModalCleanly);
        }

        const cancelBtn = document.getElementById('pa-pin-cancel-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', closeModalCleanly);
        }

        // 🎲 Listener pannello interno PIN generato a 32 caratteri (setup e change nello stesso modale)
        if (supportsPinGenerator) {
            const genPinBtn = document.getElementById('pa-gen-random-pin-btn');
            const setupMainView = document.getElementById(mode === 'change' ? 'pa-change-main-view' : 'pa-setup-main-view');
            const genBox = document.getElementById('pa-setup-generated-box');
            const genInp = document.getElementById('pa-gen-pin-input');
            const eyeBtn = document.getElementById('pa-gen-pin-eye-btn');
            const copyBtn = document.getElementById('pa-gen-pin-copy-btn');
            const copyFeedback = document.getElementById('pa-gen-pin-copy-msg');
            const confirmRow = document.getElementById('pa-gen-pin-confirm-row');
            const confirmChk = document.getElementById('pa-gen-pin-confirm-chk');
            const cleanAndReturnBtn = document.getElementById('pa-gen-pin-clean-btn');

            const enableConfirmCheckboxAfterCopy = () => {
                if (confirmChk) {
                    confirmChk.disabled = false;
                }
                if (confirmRow) {
                    confirmRow.style.opacity = '1';
                    confirmRow.style.cursor = 'pointer';
                }
            };

            if (confirmChk && cleanAndReturnBtn) {
                confirmChk.addEventListener('change', () => {
                    const checked = Boolean(confirmChk.checked);
                    cleanAndReturnBtn.disabled = !checked;
                    cleanAndReturnBtn.style.opacity = checked ? '1' : '0.55';
                });
            }

            if (eyeBtn && genInp) {
                eyeBtn.addEventListener('click', () => {
                    const isHidden = genInp.type === 'password';
                    genInp.type = isHidden ? 'text' : 'password';
                    eyeBtn.textContent = isHidden ? themeIcons.hidePin : themeIcons.showPin;
                });
            }

            if (copyBtn) {
                copyBtn.addEventListener('click', async () => {
                    if (!generatedPinDraft) return;
                    let copiedOk = false;
                    try {
                        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                            await navigator.clipboard.writeText(generatedPinDraft);
                            copiedOk = true;
                        }
                    } catch (_) {}

                    if (!copiedOk && genInp) {
                        try {
                            const prevType = genInp.type;
                            genInp.type = 'text';
                            genInp.select();
                            copiedOk = document.execCommand('copy');
                            genInp.type = prevType;
                            if (window.getSelection) window.getSelection().removeAllRanges();
                        } catch (_) {}
                    }

                    if (copyFeedback) {
                        if (copiedOk) {
                            enableConfirmCheckboxAfterCopy();
                            copyFeedback.textContent = themeMessages.genCopiedSuccess;
                            copyFeedback.style.color = themeColors.success;
                        } else {
                            copyFeedback.textContent = themeMessages.genCopiedManual;
                            copyFeedback.style.color = themeColors.warning;
                        }
                    }
                });
            }

            if (genPinBtn && setupMainView && genBox && genInp) {
                genPinBtn.addEventListener('click', () => {
                    if (generatedPinDraft) {
                        generatedPinDraft = '0'.repeat(generatedPinDraft.length);
                        generatedPinDraft = '';
                    }
                    generatedPinDraft = generateRandomStrongPin32();
                    genInp.type = 'password';
                    genInp.value = generatedPinDraft;
                    if (eyeBtn) eyeBtn.textContent = themeIcons.showPin;
                    if (confirmChk) {
                        confirmChk.checked = false;
                        confirmChk.disabled = true;
                    }
                    if (confirmRow) {
                        confirmRow.style.opacity = '0.5';
                        confirmRow.style.cursor = 'not-allowed';
                    }
                    if (cleanAndReturnBtn) {
                        cleanAndReturnBtn.disabled = true;
                        cleanAndReturnBtn.style.opacity = '0.55';
                    }
                    if (copyFeedback) {
                        copyFeedback.textContent = '';
                    }
                    setupMainView.style.display = 'none';
                    genBox.style.display = 'block';
                    setModalFeedback(themeMessages.genReadyToCopy, themeColors.accent);
                });
            }

            if (cleanAndReturnBtn && setupMainView && genBox) {
                cleanAndReturnBtn.addEventListener('click', () => {
                    if (!confirmChk || confirmChk.disabled || !confirmChk.checked) return;

                    const targetMeta = getTargetPinFields();
                    let focusTarget = null;
                    if (generatedPinDraft && typeof targetMeta.applyDraft === 'function') {
                        focusTarget = targetMeta.applyDraft(generatedPinDraft);
                    }

                    // 🧹 Bonifica Zero-Trust del campo PIN generato prima del rientro alla vista principale
                    scrubGeneratedPinBox();
                    genBox.style.display = 'none';
                    setupMainView.style.display = 'block';
                    setModalFeedback(targetMeta.onAppliedMsg, themeColors.success);
                    if (focusTarget) focusTarget.focus();
                });
            }
        }

                // 🔐🧬 Sblocco rapido tramite WebAuthn PRF (allineato a policy SW: lock + rate-limit)
        const prfBtn = document.getElementById('pa-prf-unlock-btn');
        // ⏱️ Gate UI anti-doppio-click (specchio soft di CONFIG.PRF_MIN_INTERVAL_MS = 500)
        let lastPrfUiAttemptAt = 0;
        const PRF_UI_MIN_INTERVAL_MS = 500;

        /**
         * 🧬🔒 Nasconde il bottone Passkey e invita al PIN (policy MAX_PRF_ATTEMPTS / prfLocked).
         * @returns {void}
         */
        const hidePrfButtonForPinOnly = () => {
            if (!prfBtn) return;
            prfBtn.style.display = 'none';
            prfBtn.disabled = true;
        };

        /**
         * 🧬📦 Normalizza l'esito PRF dell'SDK (boolean legacy oppure oggetto SW).
         * @param {*} raw - true/false oppure { success, prfLocked, rateLimited, waitMs, error }
         * @returns {{ ok: boolean, prfLocked: boolean, rateLimited: boolean, waitMs: number, error: string }}
         */
        const normalizePrfUnlockResult = (raw) => {
            if (raw === true) {
                return { ok: true, prfLocked: false, rateLimited: false, waitMs: 0, error: '' };
            }
            if (raw && typeof raw === 'object') {
                const ok = raw.success === true || raw.unlocked === true || raw.ok === true;
                return {
                    ok,
                    prfLocked: Boolean(raw.prfLocked),
                    rateLimited: Boolean(raw.rateLimited),
                    waitMs: Math.max(0, Number(raw.waitMs) || 0),
                    error: typeof raw.error === 'string' ? raw.error : ''
                };
            }
            return { ok: false, prfLocked: false, rateLimited: false, waitMs: 0, error: '' };
        };

        if (mode === 'unlock' && prfBtn && sdk && sdk.vaultManager && typeof sdk.vaultManager.canUsePrf === 'function') {
            // 👁️ Mostra Passkey solo se supportata e non sospesa (prfLocked dal SW / SDK)
            (async () => {
                try {
                    let supported = await sdk.vaultManager.canUsePrf();
                    let prfLocked = false;
                    // 🔧 Se l'SDK espone lo stato PRF (GET_PRF_CONFIG), rispetta prfLocked
                    if (typeof sdk.vaultManager.getPrfConfig === 'function') {
                        try {
                            const cfg = await sdk.vaultManager.getPrfConfig();
                            if (cfg && typeof cfg === 'object') {
                                if (cfg.enabled === false && cfg.prfLocked === true) {
                                    supported = false;
                                    prfLocked = true;
                                } else if (cfg.prfLocked === true) {
                                    supported = false;
                                    prfLocked = true;
                                } else if (cfg.enabled === false) {
                                    supported = false;
                                }
                            }
                        } catch (_) { /* best-effort */ }
                    }
                    if (supported && !prfLocked && pinModal.style.display !== 'none') {
                        prfBtn.style.display = 'block';
                        prfBtn.disabled = false;
                    } else if (prfLocked) {
                        hidePrfButtonForPinOnly();
                        setModalFeedback(themeMessages.prfLocked || themeMessages.prfUnlockFallback, themeColors.warning);
                    }
                } catch (_) { /* silenzioso: resta solo PIN */ }
            })();

            prfBtn.addEventListener('click', async () => {
                if (!sdk || !sdk.vaultManager || typeof sdk.vaultManager.unlockVaultWithFallback !== 'function') return;

                const now = Date.now();
                if (lastPrfUiAttemptAt > 0 && (now - lastPrfUiAttemptAt) < PRF_UI_MIN_INTERVAL_MS) {
                    setModalFeedback(themeMessages.prfRateLimited || themeMessages.prfUnlockFallback, themeColors.warning);
                    logToTerminal('info', `⏱️🧬 [ PASSKEY ] Tentativo PRF troppo ravvicinato (UI gate)\n` +
            `   └─ Attendi o usa il PIN`);
                    if (pin1Input) pin1Input.focus();
                    return;
                }
                lastPrfUiAttemptAt = now;

                prfBtn.disabled = true;
                const origText = prfBtn.textContent;
                prfBtn.textContent = themeBusy.verifyingPrf;

                try {
                    const raw = await sdk.vaultManager.unlockVaultWithFallback(() => {});
                    const res = normalizePrfUnlockResult(raw);

                    if (res.ok) {
                        closeModalCleanly();
                        commitUiAfterUnlock({ resumePending: true, fromUnlock: true });
                        logToTerminal('success', `🔓🧬 [ PASSKEY ] Caveau sbloccato tramite WebAuthn PRF\n` +
            `   └─ Autenticazione biometrica/passkey completata`);
                        return;
                    }

                    prfBtn.textContent = origText;

                    if (res.prfLocked) {
                        hidePrfButtonForPinOnly();
                        setModalFeedback(res.error || themeMessages.prfLocked || themeMessages.prfUnlockFallback, themeColors.warning);
                        logToTerminal('warn', `🔒🧬 [ PASSKEY ] Biometria sospesa (prfLocked)\n` +
            `   └─ Richiesto sblocco con PIN`);
                    } else if (res.rateLimited) {
                        prfBtn.disabled = false;
                        const waitHint = res.waitMs > 0 ? ` (~${Math.ceil(res.waitMs / 100) / 10}s)` : '';
                        setModalFeedback(
                            (themeMessages.prfRateLimited || themeMessages.prfUnlockFallback) + waitHint,
                            themeColors.warning
                        );
                        logToTerminal('info', `⏱️🧬 [ PASSKEY ] Rate-limit PRF dal Service Worker\n` +
            `   └─ waitMs=${res.waitMs || 0}`);
                    } else {
                        prfBtn.disabled = false;
                        setModalFeedback(res.error || themeMessages.prfUnlockFallback, themeColors.warning);
                        logToTerminal('info', `🔐🔑 [ FALLBACK PIN ] Sblocco Passkey PRF non completato\n` +
            `   └─ Fallback all'inserimento del PIN`);
                    }
                    if (pin1Input) pin1Input.focus();
                } catch (err) {
                    prfBtn.disabled = false;
                    prfBtn.textContent = origText;
                    const msg = (err && typeof err.message === 'string' && err.message) ? err.message : '';
                    const locked = /prfLocked|Troppi tentativi con Passkey/i.test(msg);
                    if (locked) {
                        hidePrfButtonForPinOnly();
                        setModalFeedback(themeMessages.prfLocked || themeMessages.prfUnlockError, themeColors.warning);
                    } else {
                        setModalFeedback(themeMessages.prfUnlockError, themeColors.warning);
                    }
                    logToTerminal('warn', `⚠️🧬 [ PASSKEY ] Errore durante lo sblocco PRF\n` +
            `   └─ Fallback all'inserimento del PIN`);
                    if (pin1Input) pin1Input.focus();
                }
            });
        }

        // =========================================================================
        // ⚡ 6. ESECUZIONE AZIONE PRINCIPALE (SETUP / CHANGE / REGISTER-PRF / UNLOCK)
        // =========================================================================
        const handleAction = () => {
            if (!sdk || !sdk.vaultManager) return;

            const wipeClipboardBestEffort = () => {
                try {
                    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        navigator.clipboard.writeText('').catch(() => {});
                    }
                } catch (_) {}
            };

            if (mode === 'setup' || mode === 'change') {
                const p1El = document.getElementById('pa-pin-1');
                const p2El = document.getElementById('pa-pin-2');
                const p1Val = p1El.value;
                const p2Val = p2El.value;

                const strengthErr = validateNonTrivialPinUI(p1Val);
                if (strengthErr) {
                    setModalFeedback(strengthErr, themeColors.warning);
                    if (p1El) p1El.focus();
                    return;
                }
                if (p1Val !== p2Val) {
                    setModalFeedback(themeMessages.pinMismatch, themeColors.error);
                    if (p2El) p2El.focus();
                    return;
                }

                p1El.value = '';
                p2El.value = '';

                if (mode === 'setup') {
                    // 🆕 Creazione Caveau Cifrato e proposta opzionale registrazione Passkey PRF
                    scrubGeneratedPinBox();
                    setupPinTemp = p1Val;
                    btn.disabled = true;
                    const origSetupText = btn.textContent;
                    btn.textContent = themeBusy.creatingVault;

                    sdk.vaultManager.submitPin(setupPinTemp, 'setup', async (res) => {
                        btn.disabled = false;
                        btn.textContent = origSetupText;

                        if (res && res.success) {
                            markSessionOpenNow();
                            // 🧬 Deriva, persiste e stampa subito il DEV-ID forense della postazione per il registro IT
                            const stationDevId = await getOrCreateBrowserProfileSalt(setupPinTemp);

                            logToTerminal('success', `🔓✅ [ CAVEAU ] Caveau creato e sbloccato correttamente\n` +
            `   └─ Chiave cifrata inizializzata in sessione`)
                            if (stationDevId) {
                logToTerminal('vault', `🆔🫆 [ DEV-ID ] Postazione dell'Operatore PA: ${stationDevId}\n` +
            `   └─ 👨‍💻 Annotare nel registro IT per Audit Forense dei 📄📸`)
                            }
                            // 🔓 Commit unico post-setup: flag, chip, dashboard (nessun documento 403 in coda al primo setup)
                            commitUiAfterUnlock({ resumePending: false, fromUnlock: true });

                            const canPrf = sdk.vaultManager && typeof sdk.vaultManager.canUsePrf === 'function'
                                ? await sdk.vaultManager.canUsePrf()
                                : false;

                            if (canPrf && typeof sdk.vaultManager.registerPrfCredential === 'function') {
                                const prfFrag = document.createDocumentFragment();
                                const prfCard = document.createElement('div');
                                prfCard.dataset.entityName = PIN_MODAL_THEME.entityName;
                                prfCard.className = 'pa-pin-card';

                                const prfIcon = document.createElement('div');
                                prfIcon.className = 'pa-pin-badge';
                                prfIcon.setAttribute('aria-hidden', 'true');
                                prfIcon.textContent = themeIcons.passkey;
                                prfCard.appendChild(prfIcon);

                                const prfTitle = document.createElement('h3');
                                prfTitle.id = 'pa-pin-title';
                                prfTitle.className = 'pa-pin-title';
                                prfTitle.textContent = themeTitles.passkeySetup;
                                prfCard.appendChild(prfTitle);

                                const prfMsg = document.createElement('p');
                                prfMsg.id = 'pa-prf-setup-msg';
                                prfMsg.className = 'pa-pin-msg';
                                prfMsg.setAttribute('role', 'status');
                                prfMsg.textContent = themeLabels.passkeySetupPrompt;
                                prfCard.appendChild(prfMsg);

                                const regBtn = document.createElement('button');
                                regBtn.type = 'button';
                                regBtn.id = 'pa-prf-register-btn';
                                regBtn.className = 'pa-btn pa-btn-primary';
                                regBtn.textContent = themeButtons.prfUnlock;
                                prfCard.appendChild(regBtn);

                                const skipBtn = document.createElement('button');
                                skipBtn.type = 'button';
                                skipBtn.id = 'pa-prf-skip-btn';
                                skipBtn.className = 'pa-btn pa-btn-quiet';
                                skipBtn.textContent = themeButtons.skipPrf;
                                prfCard.appendChild(skipBtn);

                                prfFrag.appendChild(prfCard);
                                pinModal.replaceChildren(prfFrag);

                                const setupMsg = document.getElementById('pa-prf-setup-msg');

                                if (skipBtn) {
                                    skipBtn.addEventListener('click', () => {
                                        closeModalCleanly();
                                    });
                                }

                                if (regBtn) {
                                    regBtn.addEventListener('click', async () => {
                                        regBtn.disabled = true;
                                        if (skipBtn) skipBtn.disabled = true;
                                        const origRegText = regBtn.textContent;
                                        regBtn.textContent = themeBusy.registeringPasskey;

                                        const regRes = await sdk.vaultManager.registerPrfCredential(setupPinTemp);
                                        if (setupPinTemp) {
                                            setupPinTemp = '0'.repeat(setupPinTemp.length);
                                            setupPinTemp = '';
                                        }
                                        if (regRes && regRes.success) {
                                            logToTerminal('success', `🔐🧬 [ PASSKEY ] Credenziale PRF associata al caveau\n` +
            `   └─ Accesso rapido abilitato sul dispositivo`)
                                            closeModalCleanly();
                                        } else {
                                            regBtn.disabled = false;
                                            if (skipBtn) skipBtn.disabled = false;
                                            regBtn.textContent = origRegText;
                                            if (setupMsg) {
                                                setupMsg.textContent = themeWarnings.passkeyRetryOrSkip;
                                                setupMsg.style.color = themeColors.warning;
                                            }
                                            logToTerminal('warn', `⚠️🧬 [ PASSKEY ] Associazione PRF non completata\n` +
            `   ├─ Motivo: ${regRes?.error || 'annullata'}\n` +
            `   └─ Fallback al solo PIN`)
                                        }
                                    });
                                }
                            } else {
                                closeModalCleanly();
                            }
                        } else {
                            setupPinTemp = '';
                            if (res && (res.wiped || (res.attemptsLeft === 0) || (res.error && res.error.toLowerCase().includes("rimasti 0")))) {
                                setModalFeedback(themeMessages.vaultWiped, themeColors.error);
                                clearPanzerSessionFlags();
                                setTimeout(() => window.location.reload(), 1200);
                            } else {
                                setModalFeedback(`❌🔒 ${res?.error || themeMessages.wrongPinFallback}`, themeColors.error);
                                if (pin1Input) pin1Input.focus();
                            }
                        }
                    });
                } else {
                    // 🔄🔑 Cambio PIN esistente
                    const oldEl = document.getElementById('pa-pin-old');
                    const oldVal = oldEl ? oldEl.value : '';

                    if (!oldVal || oldVal.length < 16 || oldVal.length > 32) {
                        setModalFeedback(themeMessages.oldPinLengthRange, themeColors.warning);
                        if (oldEl) oldEl.focus();
                        return;
                    }

                    if (oldVal === p1Val) {
                        setModalFeedback(themeMessages.newPinSameAsOld, themeColors.warning);
                        if (pin1Input) pin1Input.focus();
                        return;
                    }

                    oldEl.value = '';
                    btn.disabled = true;
                    const origChangeText = btn.textContent;
                    btn.textContent = themeBusy.updatingPin;

                    sdk.vaultManager.changePin(oldVal, p1Val, (res) => {
                        btn.disabled = false;
                        btn.textContent = origChangeText;
                        if (res && res.success) {
                            scrubGeneratedPinBox();
                            closeModalCleanly();
                            logToTerminal('success', `🔑✅ [ PIN ] PIN modificato con successo\n` +
            `   └─ Credenziali del caveau aggiornate`)
                        } else {
                            const errMsg = res?.error || themeMessages.changePinErrorFallback;
                            logToTerminal('error', `❌🔑 [ PIN ] Errore durante il cambio PIN\n` +
            `   └─ Dettaglio: ${errMsg}`)
                            setModalFeedback(`❌🔑 ${errMsg}`, themeColors.error);
                            if (oldEl) oldEl.focus();
                        }
                    });
                }
            } else if (mode === 'register-prf') {
                // 🧬 Associazione Passkey PRF su caveau già configurato
                const pinVal = pin1Input.value;
                if (pinVal.length < 16 || pinVal.length > 32) {
                    setModalFeedback(themeMessages.currentPinLengthRange, themeColors.warning);
                    if (pin1Input) pin1Input.focus();
                    return;
                }
                pin1Input.value = '';

                btn.disabled = true;
                if (cancelBtn) cancelBtn.disabled = true;
                const origBtnText = btn.textContent;
                btn.textContent = themeBusy.registeringPrf;

                sdk.vaultManager.registerPrfCredential(pinVal).then((res) => {
                    btn.disabled = false;
                    if (cancelBtn) cancelBtn.disabled = false;
                    btn.textContent = origBtnText;
                    if (res && res.success) {
                        closeModalCleanly();
                        logToTerminal('success', `🔐🧬 [ PASSKEY ] Passkey PRF associata correttamente al caveau\n` +
            `   └─ Sblocco biometrico/passkey disponibile`)
                    } else {
                        const errMsg = res?.error || themeMessages.registerPrfErrorFallback;
                        logToTerminal('warn', `⚠️🧬 [ PASSKEY ] Associazione Passkey PRF non riuscita\n` +
            `   ├─ Dettaglio: ${errMsg}\n` +
            `   └─ Fallback all'autenticazione tramite PIN`)
                        setModalFeedback(themeWarnings.passkeyRetryOrPin, themeColors.warning);

                        const cardEl = pinModal.querySelector('div');
                        if (cardEl && !document.getElementById('pa-prf-to-pin-btn')) {
                            const toPinBtn = document.createElement('button');
                            toPinBtn.type = 'button';
                            toPinBtn.id = 'pa-prf-to-pin-btn';
                            toPinBtn.className = 'pa-btn pa-btn-outline';
                            toPinBtn.style.marginTop = '10px';
                            toPinBtn.textContent = themeButtons.continueWithPin;
                            toPinBtn.addEventListener('click', () => {
                                if (sdk && sdk.vaultManager && typeof sdk.vaultManager.checkStatus === 'function') {
                                    sdk.vaultManager.checkStatus((st) => {
                                        if (st && st.configured && !st.unlocked) {
                                            showPinModal('unlock', '🔒 Inserisci il PIN per sbloccare il caveau:');
                                        } else {
                                            closeModalCleanly();
                                        }
                                    });
                                } else {
                                    closeModalCleanly();
                                }
                            });
                            btn.insertAdjacentElement('afterend', toPinBtn);
                        }

                        if (pin1Input) pin1Input.focus();
                    }
                });
            } else {
                // 🔓 Sblocco caveau tramite PIN
                const pinVal = pin1Input.value;
                if (pinVal.length < 16 || pinVal.length > 32) {
                    setModalFeedback(themeMessages.unlockPinLengthRange, themeColors.warning);
                    if (pin1Input) pin1Input.focus();
                    return;
                }
                pin1Input.value = '';

                btn.disabled = true;
                const origUnlockText = btn.textContent;
                btn.textContent = themeBusy.verifyingPin;

                sdk.vaultManager.submitPin(pinVal, 'unlock', async (res) => {
                    btn.disabled = false;
                    btn.textContent = origUnlockText;
                    if (res && res.success) {
                        wipeClipboardBestEffort();
                        closeModalCleanly();
                        logToTerminal('success', `🔓✅ [ CAVEAU ] Caveau sbloccato correttamente\n` +
            `   └─ Sessione operativa attiva`)
                        // 🔓 Commit unico: flag, dashboard, chip, eventuale documento 403 in coda + auto-sync
                        commitUiAfterUnlock({ resumePending: true, fromUnlock: true });
                    } else {
                        if (res && res.wiped) {
                            setModalFeedback(themeMessages.vaultWiped, themeColors.error);
                            clearPanzerSessionFlags();
                            setTimeout(() => window.location.reload(), 1200);
                        } else {
                            setModalFeedback(`❌🔒 ${res?.error || themeMessages.wrongPinFallback}`, themeColors.error);
                            if (pin1Input) pin1Input.focus();
                        }
                    }
                });
            }
        };

        // =========================================================================
        // ⌨️ 7. ATTIVAZIONE SUBMIT SU CLICK E INVIO
        // =========================================================================
        if (btn) {
            btn.addEventListener('click', handleAction);
        }
        // ⏎ Invio valido da qualunque campo PIN (prima solo il primo), senza doppio invio sui bottoni
        pinModal.querySelectorAll('.pa-pin-input').forEach((inputEl) => {
            inputEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.isComposing) {
                    e.preventDefault();
                    if (!btn || !btn.disabled) handleAction();
                }
            });
        });

        // ♿ Focus intrappolato nel dialog (Tab/Shift+Tab) ed Esc solo dove il modale è chiudibile.
        // Il listener sta sul contenitore persistente: si registra una volta sola.
        if (!pinModal.dataset.keysBound) {
            pinModal.dataset.keysBound = '1';
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState !== 'hidden') return;
                pinModal.querySelectorAll('.pa-pin-input').forEach((el) => {
                    if (typeof el._paSetVisible === 'function') el._paSetVisible(false);
                });
            });
            pinModal.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    const xBtn = document.getElementById('pa-pin-close-x');
                    if (xBtn) { e.preventDefault(); xBtn.click(); }
                    return;
                }
                if (e.key !== 'Tab') return;
                const focusables = Array.from(pinModal.querySelectorAll('button, input, textarea, [tabindex]:not([tabindex="-1"])'))
                    .filter((el) => !el.disabled && !el.readOnly && el.offsetParent !== null && el.tabIndex >= 0);
                if (focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && (document.activeElement === first || !pinModal.contains(document.activeElement))) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && (document.activeElement === last || !pinModal.contains(document.activeElement))) {
                    e.preventDefault();
                    first.focus();
                }
            });
        }
    };

    // 🔍❄️ Helper per MIME Type
    const CoreUtils = Object.freeze({
        /**
         * 🔎 Determina il MIME type più affidabile a partire dall'header HTTP o dall'estensione dell'URL.
         *
         * @param {string} url - URL o percorso della risorsa.
         * @param {string} headerType - Content-Type ricevuto dalla risposta.
         * @returns {string} MIME type risolto.
         */
        detectMimeType(url, headerType) {
            if (headerType && headerType !== 'application/octet-stream' && headerType !== 'text/plain') {
                return headerType;
            }
            const ext = (url || '').split('.').pop().toLowerCase();
            const mimeMap = Object.freeze({
                'png': 'image/png',
                'jpg': 'image/jpeg',
                'jpeg': 'image/jpeg',
                'webp': 'image/webp',
                'gif': 'image/gif',
                'svg': 'image/svg+xml',
                'pdf': 'application/pdf'
            });
            return mimeMap[ext] || headerType || 'application/octet-stream';
        }
    });

    // 🔌 Chiude e rilascia l'eventuale porta MessageChannel attiva verso il visore.
    /**
     * 🔌 Chiude e rilascia la porta MessageChannel attiva verso il frame sandboxato.
     *
     * @returns {void}
     */
    const closeSandboxPort = () => {
        if (activeSandboxPort) {
            try {
                activeSandboxPort.close();
            } catch (_) {}
            activeSandboxPort = null;
        }
    };

    // 🔭 Invio comandi al visore tramite porta MessageChannel dedicata (con fallback su window.postMessage).
    /**
     * 📡 Invia un messaggio autenticato tramite nonce al visore sandboxato.
     *
     * @param {Object} payload - Oggetto comando da recapitare al visore.
     * @returns {boolean} True se l'invio è stato effettuato.
     */
    const postToSandboxFrame = (payload) => {
        if (!sandboxFrame || !sandboxFrame.contentWindow || !activeSandboxNonce) return false;
        const msg = {
            ...payload,
            nonce: activeSandboxNonce
        };
        try {
            if (activeSandboxPort) {
                activeSandboxPort.postMessage(msg);
                return true;
            }
            sandboxFrame.contentWindow.postMessage(msg, '*');
            return true;
        } catch (_) {
            return false;
        }
    };

    /**
     * 🔍 Applica il livello di zoom corrente al documento montato nel visore sandboxato.
     *
     * @returns {void}
     */
    const applyZoom = () => {
        if (!activeMimeType) return;
        const posted = postToSandboxFrame({
            type: 'PANZER_ZOOM_VIEWER',
            nonce: activeSandboxNonce,
            zoom: currentZoom
        });
        if (!posted) {
            renderAndMountSandbox();
        }
    };

    // 🔼 Incremento controllato dello zoom fino al tetto massimo consentito (300% / 3.0).
    if (btnZoomIn) {
        btnZoomIn.addEventListener('click', () => {
            if (currentZoom < 3.0) {
                currentZoom = Math.min(3.0, Math.round((currentZoom + 0.25) * 100) / 100);
                applyZoom();
            }
        });
    }

    // 🔽 Riduzione controllata dello zoom fino al limite base del campo visivo (100% / 1.0), senza accumuli sotto-soglia.
    if (btnZoomOut) {
        btnZoomOut.addEventListener('click', () => {
            if (currentZoom > 1.0) {
                currentZoom = Math.max(1.0, Math.round((currentZoom - 0.25) * 100) / 100);
                applyZoom();
            }
        });
    }

    // 📥 Lettura di un file del visore dal contesto principale (passa dal Service Worker).
    /**
     * 📥 Scarica dal contesto principale un asset necessario al visore sandboxato.
     *
     * @param {string} path - Percorso relativo dell'asset.
     * @returns {Promise<Response>} Risposta HTTP valida.
     */
    const fetchViewerAsset = async (path) => {
        const res = await fetch(path);
        if (!res.ok) throw new Error(`${path} non disponibile (HTTP ${res.status})`);
        return res;
    };

    // 🖼️📄 Generatore del visore protetto.
/**
 * 🖼️ Costruisce, aggancia e alimenta il documento isolato dentro il frame sandbox.
 *
 * @returns {Promise<boolean|undefined>} Esito del riscontro del visore o undefined in caso di interruzione.
 */
const renderAndMountSandbox = async () => {
    let targetWin = sandboxFrame ? sandboxFrame.contentWindow : null;
    if (!sandboxFrame || !targetWin) {
        logToTerminal('warn', `⚠️📦 [ SANDBOX ] Contesto sandbox non disponibile\n` +
            `   └─ Impossibile montare il visore isolato`)
        return;
    }

    closeSandboxPort();

    // 🔑 Generazione del nonce crittografico di sessione per autenticare il canale parent <-> iframe.
    activeSandboxNonce = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2)}`;

    const requestedNonce = activeSandboxNonce;
    const safeNonceAttr = JSON.stringify(activeSandboxNonce).replace(/"/g, '&quot;');

    // 🆕 📥 Lettura dello script del visore dal contesto principale (passa dal SW: funziona anche offline).
    // L'iframe sandbox con origine opaca non è controllato dal SW e non potrebbe scaricarlo da solo.
    const viewerRes = await fetch('js/sandbox_viewer.js');
    if (!viewerRes.ok) throw new Error('sandbox_viewer.js non disponibile');
    const viewerSrc = await viewerRes.text();
    if (activeSandboxNonce !== requestedNonce) return false; // Visore chiuso durante la lettura
    // 🆕 Incorporato come data: URL (già ammesso da 'script-src' nella CSP, indipendente dall'origine).
    const viewerDataUrl = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(viewerSrc);

    // 🛡️ Documento ospite minimale in srcdoc privo di script inline (script caricato come data: URL).
    const viewerHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src data: blob:; worker-src blob:; style-src 'unsafe-inline'; img-src blob: data:; font-src blob: data:; object-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
* { margin:0; padding:0; box-sizing:border-box; user-select:none; -webkit-user-select:none; }
html { width:100%; height:100%; background:#0f172a; overflow:auto; overflow-anchor:none; -webkit-overflow-scrolling:touch; }
body { width:100%; min-height:100%; font-family:system-ui,sans-serif; color:#e2e8f0; }
.img-stage { background:#000; width:100%; height:100%; overflow:auto; }
.img-container { display:inline-flex; min-width:100%; min-height:100%; justify-content:center; align-items:center; padding:12px; }
.img-container.zoomed { justify-content:flex-start; align-items:flex-start; }
.img-container img { width:100%; max-width:none; height:auto; object-fit:contain; pointer-events:none; -webkit-user-drag:none; display:block; transition:width 0.15s ease; }
#pdf-wrapper { display:flex; flex-direction:column; align-items:center; width:100%; min-width:100%; padding:8px; gap:6px; }
#pdf-wrapper.zoomed { align-items:flex-start; width:max-content; }
.pdf-page { width:100%; max-width:none; height:auto; background:#fff; pointer-events:none; -webkit-user-drag:none; display:block; transition:width 0.15s ease; }
.generic-stage { width:100%; height:100%; background:#111; display:flex; justify-content:center; align-items:center; overflow:auto; }
.generic-stage object { width:100%; height:100%; transition:width 0.15s ease, height 0.15s ease; }
</style>
</head>
<body>
<div id="panzer-viewer-root"></div>
<script src="${viewerDataUrl}" data-panzer-nonce="${safeNonceAttr}"></script>
</body>
</html>`;

    const currentNonce = activeSandboxNonce;

    // 📡🤝 Attesa della segnalazione PANZER_VIEWER_READY dal contesto isolato (con fallback su load e timeout di sicurezza).
    await new Promise((resolve) => {
        let settled = false;
        let timer = null;

        const finish = () => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            window.removeEventListener('message', onReadyMsg);
            sandboxFrame.removeEventListener('load', onFrameLoad);
            resolve();
        };

        const onReadyMsg = (event) => {
            if (event.source !== targetWin) return;
            const d = event.data;
            if (!d || typeof d !== 'object') return;
            if (d.type === 'PANZER_VIEWER_READY' && d.nonce === currentNonce) {
                finish();
            }
        };

        const onFrameLoad = () => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(finish, 120);
        };

        timer = setTimeout(finish, 1500);
        window.addEventListener('message', onReadyMsg);

        replaceSandboxFrame(viewerHtml);
        targetWin = sandboxFrame.contentWindow;
        sandboxFrame.addEventListener('load', onFrameLoad, { once: true });
    });
    if (activeSandboxNonce !== currentNonce) return false; // Visore chiuso o riaperto nel frattempo

    // 🔌 Apertura e trasferimento della MessageChannel dedicata verso il frame isolato.
    const channel = new MessageChannel();
    activeSandboxPort = channel.port1;
    if (typeof activeSandboxPort.start === 'function') {
        activeSandboxPort.start();
    }
    
    // 🧬 Recupero del DEV-ID forense deterministico (4 byte / 8 char hex) calcolato al setup
    const deviceSalt = await getOrCreateBrowserProfileSalt();
    if (activeSandboxNonce !== currentNonce) return false;

    // 📦 Preparazione del payload binario (copia e trasferimento ArrayBuffer) in base al tipo MIME validato.
    let payload = null;
    const transferList = [];

    if (activeMimeType && activeMimeType.startsWith('image/') && activeRawBuffer) {
        const copyBuf = activeRawBuffer.slice(0);
        transferList.push(copyBuf);
        payload = {
            type: 'PANZER_RENDER_VIEWER',
            mimeType: activeMimeType,
            buffer: copyBuf,
            zoom: currentZoom,
            deviceSalt
        };
    } else if (activeMimeType && activeMimeType.includes('pdf') && activeRawBuffer) {
        // 📦 L'iframe a origine opaca non può scaricare nulla: libreria e documento gli vengono consegnati.
        const [libSource, workerSource, jbig2Source, jpxSource] = await Promise.all([
            'js/pdf_min.js',
            'js/pdf_worker_min.js',
            'js/pdfjs/wasm/jbig2_nowasm_fallback.js',
            'js/pdfjs/wasm/openjpeg_nowasm_fallback.js'
        ].map(async (path) => (await fetchViewerAsset(path)).text()));
        if (activeSandboxNonce !== currentNonce || !activeRawBuffer) return false;
        const copyBuf = activeRawBuffer.slice(0);
        transferList.push(copyBuf);
        payload = {
            type: 'PANZER_RENDER_PDF',
            mimeType: activeMimeType,
            buffer: copyBuf,
            libSource,
            workerSource,
            decoders: { 'jbig2_nowasm_fallback.js': jbig2Source, 'openjpeg_nowasm_fallback.js': jpxSource },
            scale: window.devicePixelRatio > 1 ? 1.5 : 1.2,
            zoom: currentZoom,
            deviceSalt
        };
    } else if (activeRawBuffer) {
        const copyBuf = activeRawBuffer.slice(0);
        transferList.push(copyBuf);
        payload = {
            type: 'PANZER_RENDER_VIEWER',
            mimeType: activeMimeType || 'application/octet-stream',
            buffer: copyBuf,
            zoom: currentZoom,
            deviceSalt
        };
    }

    if (!payload || !targetWin) {
        logToTerminal('warn', `⚠️📦 [ SANDBOX ] Invio payload al visore non riuscito\n` +
            `   └─ Canale o finestra di destinazione non pronti`)
        closeSandboxPort();
        return;
    }

    // 📩 Attesa del riscontro di montaggio; per i PDF il timeout riparte a ogni segnale di avanzamento.
    const isPdfJob = payload.type === 'PANZER_RENDER_PDF';
    const ackPort = activeSandboxPort;
    const ackPromise = new Promise((resolve, reject) => {
        let done = false;
        let timeoutTimer = null;
        let closeWatcher = null;
        const finish = (settle, value) => {
            if (done) return;
            done = true;
            clearTimeout(timeoutTimer);
            clearInterval(closeWatcher);
            ackPort.removeEventListener('message', onDiagMsg);
            settle(value);
        };
        const armTimeout = () => {
            clearTimeout(timeoutTimer);
            timeoutTimer = setTimeout(() => {
                if (isPdfJob) {
                    finish(reject, new Error('Il visore isolato non risponde.'));
                } else {
                    logToTerminal('warn', `⚠️📦 [ SANDBOX ] Nessun ACK dal visore entro il timeout\n` +
            `   └─ Riscontro di montaggio non ricevuto nei tempi previsti`)
                    finish(resolve, true);
                }
            }, isPdfJob ? 60000 : 1800);
        };

        /**
         * 📡📩 Gestisce i messaggi diagnostici e telemetrici provenienti dal visore isolato sulla MessageChannel.
         *
         * @param {MessageEvent} event - Evento messaggio autenticato tramite nonce.
         * @returns {void}
         */
        const onDiagMsg = (event) => {
            const d = event.data;
            // 🛡️ Verifica validità payload e nonce di sessione
            if (!d || typeof d !== 'object' || d.nonce !== currentNonce) return;

            if (d.type === 'PANZER_PDF_PROGRESS') {
                // ⏳ Riavvia il timeout durante il rendering progressivo PDF
                armTimeout();
            } else if (d.type === 'PANZER_DEV_ID' && 1 === 0) { // Disable.
                // 👤🫆 Sanitizza e registra il DEV-ID del dispositivo in telemetria
                const safeDevId = String(d.devId || '').replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 8);
                if (safeDevId) {
                    logToTerminal('vault', `👤🫆 [ PROFILO ] ID profilo del browser: ${safeDevId}\n` +
            `   └─ Identificativo telemetrico sanitizzato`)
                }
            } else if (d.type === 'PANZER_RENDER_ACK') {
                // 📩 Conferma montaggio elementi nel DOM sandboxato
                logToTerminal('vault', `📩📦 [ SANDBOX ] Riscontro ACK ricevuto dal visore\n` +
            `   └─ Elementi montati nel DOM isolato: ${d.count ?? 0}`)
                finish(resolve, true);
            } else if (d.type === 'PANZER_PDF_INFO') {
                // ✅🔎 Telemetria pagine totali e motore di elaborazione PDF
                logToTerminal('vault', `✅🔎 [ PDF ] Informazioni documento PDF elaborate\n` +
            `   ├─ Pagine totali: ${Number(d.pages) || 0}\n` +
            `   └─ Motore: ${d.engine === 'worker' ? 'worker isolato' : 'thread del frame'}`)
            } else if (d.type === 'PANZER_VIEWER_ERR') {
                // ❌ Segnalazione errore dal contesto isolato
                const message = `Sandbox: ${String(d.msg || 'errore interno').slice(0, 300)}`;
                if (isPdfJob) {
                    finish(reject, new Error(message));
                } else {
                    logToTerminal('error', `❌📦 [ SANDBOX ] Errore segnalato dal visore isolato\n` +
            `   └─ Dettaglio: ${message}`)
                    finish(resolve, true);
                }
            }
        };

        armTimeout();
        closeWatcher = setInterval(() => {
            if (activeSandboxNonce !== currentNonce) finish(resolve, false);
        }, 250);
        ackPort.addEventListener('message', onDiagMsg);
    });

    // 💓 Attività dentro il visore: dopo l'aggancio del canale il frame scrive solo sulla porta dedicata,
    // quindi il listener su window non la riceve mai. Qui la porta riarma timer visore e blocco interfaccia.
    activeSandboxPort.addEventListener('message', (event) => {
        const d = event.data;
        if (!d || typeof d !== 'object' || d.type !== 'PANZER_ACTIVITY') return;
        if (d.nonce !== currentNonce || activeSandboxNonce !== currentNonce) return;
        armViewerTimer(true);
        if (sdk && sdk.vaultManager) sdk.vaultManager.resetInactivityTimer();
    });

    try {
        targetWin.postMessage({
            type: 'PANZER_ATTACH_CHANNEL',
            nonce: currentNonce
        }, '*', [channel.port2]);

        activeSandboxPort.postMessage({
            ...payload,
            nonce: currentNonce
        }, transferList);
    } catch (postErr) {
        logToTerminal('error', `❌📦 [ SANDBOX ] Errore invio postMessage al visore\n` +
            `   └─ Dettaglio: ${postErr.message}`)
        closeSandboxPort();
        return;
    }

    return ackPromise;
};

    // 🔒 Visore Sandbox Protetto per la consultazione in sola lettura di atti, immagini e documenti PA.
    /**
     * 🔒 Recupera una risorsa protetta e la apre nel visore sandboxato in sola lettura.
     *
     * @param {string} url - URL o percorso della risorsa da aprire.
     * @param {string} fileName - Nome leggibile visualizzato nella barra del visore.
     * @returns {Promise<void>}
     */
    const openInSandbox = async (url, fileName) => {
        // 🔐 Caveau chiuso: qualsiasi risorsa richiede PIN (mai "Caveau Chiuso" su questo percorso).
        // sessionStatusKnown evita falsi PIN all'avvio prima del primo CHECK_VAULT_STATUS.
        if ((sessionStatusKnown && !sessionUnlocked) || blockCaveauChiusoAfterBackground) {
            pendingOpen = { url, fileName };
            dismissVaultClosedCard();
            logToTerminal('warn', `🔒🔑 [ SESSIONE ] Caveau chiuso: richiesto sblocco per aprire la risorsa\n` +
            `   └─ ${fileName || url}`);
            if (typeof showPinModal === 'function') {
                showPinModal('unlock', '🔒 Il caveau è chiuso. Inserisci il PIN o usa Passkey per sbloccarlo e aprire la risorsa:');
            }
            return;
        }

        const openGeneration = fullLockGeneration;
        const openId = ++openSequence;
        const superseded = () => openId !== openSequence; // chiuso dall'utente o sostituito da un'altra apertura
        // 🛡️ Se nel frattempo è scattato un blocco totale, nulla di quanto caricato deve restare in memoria o a video.
        const abortedByLock = () => {
            if (openGeneration === fullLockGeneration) return false;
            if (sandboxModal) sandboxModal.classList.add('active');
            closeSandbox();
            return true;
        };
        try {
            // 🔭 Ripristino fattore di zoom iniziale (100%) e registrazione dell'evento nella telemetria PA.
            currentZoom = 1.0;
            logToTerminal('vault', `🫙🔒 [ VISORE ] Apertura visore protetto\n` +
            `   ├─ Risorsa: ${fileName || url}\n` +
            `   └─ Zoom iniziale: ${Math.round(currentZoom * 100)}%`)

            if (sandboxTitle) {
                sandboxTitle.textContent = `🔎🔒 ${fileName || url}`;
            }

            // 🛑 Inibizione temporanea dei controlli di zoom durante il caricamento e la rasterizzazione del documento.
            if (btnZoomIn && btnZoomOut) {
                btnZoomIn.disabled = true;
                btnZoomOut.disabled = true;
                btnZoomIn.style.opacity = '0.5';
                btnZoomIn.style.cursor = 'not-allowed';
                btnZoomOut.style.opacity = '0.5';
                btnZoomOut.style.cursor = 'not-allowed';
            }

            // 🧹 Bonifica preventiva di eventuali risorse Object URL o buffer residui da sessioni precedenti.
            closeSandboxPort();
            if (activeObjectUrl) { URL.revokeObjectURL(activeObjectUrl); activeObjectUrl = null; }
            if (activeFallbackObjectUrl) { URL.revokeObjectURL(activeFallbackObjectUrl); activeFallbackObjectUrl = null; }
            if (Array.isArray(activePageObjectUrls) && activePageObjectUrls.length > 0) {
                for (const u of activePageObjectUrls) {
                    try { URL.revokeObjectURL(u); } catch (_) {}
                }
                activePageObjectUrls = [];
            }
            activePageBlobs = [];
            activeSandboxNonce = null;

            // ⏳ Schermata di caricamento isolata in srcdoc senza script inline per evitare blocchi CSP.
            const loadingHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
body { background: #0f172a; color: #38bdf8; font-family: system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; margin: 0; user-select: none; }
.spinner { width: 44px; height: 44px; border: 4px solid rgba(56, 189, 248, 0.2); border-top-color: #38bdf8; border-radius: 50%; animation: spin 0.8s linear infinite; margin-bottom: 16px; }
@keyframes spin { to { transform: rotate(360deg); } }
p { font-size: 14px; letter-spacing: 0.5px; font-weight: 500; }
</style>
</head>
<body>
<div class="spinner"></div>
<p>⏳📄 Loading...</p>
</body>
</html>`;

            replaceSandboxFrame(loadingHtml);
            if (sandboxModal) {
                sandboxModal.classList.add('active');
                pushSandboxHistoryState();
            }

            // 📥 Acquisizione della risorsa dalla cache/stiva locale e identificazione del tipo MIME.
            const response = await fetch(url);
            if (abortedByLock() || superseded()) return;
            // 🔐 Chiave scaduta nel SW: nessun documento senza PIN/Passkey. Si chiede ora e si riprova dopo lo sblocco.
            if (response && response.status === 403) {
                pendingOpen = { url, fileName };
                closeSandbox(); // chiude, bonifica e rimuove anche la voce di cronologia
                sessionUnlocked = false; // altrimenti showPinModal ritiene il caveau ancora aperto
                sessionStatusKnown = true;
                logToTerminal('warn', `🔒⏳ [ SESSIONE ] Sessione scaduta (HTTP 403)\n` +
            `   └─ Nuovo sblocco richiesto per aprire il documento`)
                showPinModal('unlock', '🔒 Sessione scaduta. Inserisci il PIN o usa Passkey per aprire il documento:');
                return;
            }
            
            if (!response || !response.ok) throw new Error(`HTTP ${response?.status || 'Risorsa irreperibile'}`);

            const buffer = await response.arrayBuffer();
            if (openGeneration !== fullLockGeneration) {
                new Uint8Array(buffer).fill(0);
                abortedByLock();
                return;
            }
            if (superseded()) {
                new Uint8Array(buffer).fill(0);
                return;
            }
            activeRawBuffer = buffer;
            const rawMime = response.headers.get('Content-Type') || 'application/octet-stream';
            activeMimeType = CoreUtils.detectMimeType(url, rawMime);

            activePageObjectUrls = [];
            activeFallbackObjectUrl = null;
            activePageBlobs = [];

            // 🖼️📄 Decodifica e preparazione del contenuto in base alla tipologia documentale.
            if (activeMimeType.startsWith('image/')) {
                const imgBlob = new Blob([activeRawBuffer], { type: activeMimeType });
                activeFallbackObjectUrl = URL.createObjectURL(imgBlob);
            } else if (activeMimeType.includes('pdf')) {
                // 🛡️ Nessun parsing qui: i byte vengono elaborati da pdf.js solo dentro l'iframe isolato.
            } else {
                const genericBlob = new Blob([activeRawBuffer], { type: activeMimeType });
                activeFallbackObjectUrl = URL.createObjectURL(genericBlob);
            }

            // 🚀 Montaggio del visore isolato e trasmissione sicura del payload.
            if (abortedByLock()) return;
            const mounted = await renderAndMountSandbox();
            if (abortedByLock() || superseded()) return;
            if (mounted === false) return; // Visore chiuso dall'utente durante l'elaborazione.
            startViewerMaxSession(); // ⏳🛑 Il tetto assoluto parte solo qui, all'apertura del documento.
            armViewerTimer(true);

            if (sandboxTitle) {
                sandboxTitle.textContent = `🔎🔒 ${fileName || url}`;
            }

            // 🔓 Riattivazione dei comandi di zoom a caricamento completato.
            if (btnZoomIn && btnZoomOut) {
                btnZoomIn.disabled = false;
                btnZoomOut.disabled = false;
                btnZoomIn.style.opacity = '1';
                btnZoomIn.style.cursor = 'pointer';
                btnZoomOut.style.opacity = '1';
                btnZoomOut.style.cursor = 'pointer';
            }

            logToTerminal('success', `🛡️📦 [ VISORE ] Documento aperto nel visore protetto\n` +
            `   └─ Consultazione attiva in sola lettura`)
        } catch (err) {
            if (abortedByLock() || superseded()) return;
            closeSandbox();
            logToTerminal('error', `❌👁️‍🗨️ [ VISORE ] Errore durante l'apertura del visore\n` +
            `   └─ Dettaglio: ${err.message}`)
        }
    };

    // 🔎🔒 Chiusura Visore, sigillatura canale, revoca risorse e bonifica volatile della RAM.
    /**
     * 🧹 Chiude il visore sandboxato, revoca gli Object URL e bonifica i buffer in RAM.
     *
     * @returns {void}
     */
    const closeSandbox = () => {
        openSequence++;
        clearTimeout(viewerIdleTimer);
        viewerIdleTimer = null;
        viewerSessionDeadline = 0;
        dismissViewerExpiryWarning();
        clearViewerMaxSession(); // 🧹🛑 Tetto massimo, scadenza e relativo avviso sempre azzerati alla chiusura.
        if (!sandboxModal.classList.contains('active') && !activeRawBuffer) return;
        
        // 🔒 Invio del comando di bonifica e sigillatura al contesto sandboxato prima della disattivazione.
        postToSandboxFrame({ type: 'PANZER_CLEAR_VIEWER', nonce: activeSandboxNonce });
        closeSandboxPort();
        sandboxModal.classList.remove('active');
        const shouldPopHistory = sandboxHistoryPushed && !closingFromPopstate;
        sandboxHistoryPushed = false;
        // Prima si scarta il frame (con le sue eventuali voci di cronologia), poi si torna indietro.
        replaceSandboxFrame(null);
        if (shouldPopHistory) {
            try {
                if (window.history.state && window.history.state.panzerViewer) {
                    ignoreNextPopstate = true;
                    window.history.back();
                }
            } catch (_) { ignoreNextPopstate = false; }
        }

        // 🧹 Revoca di tutti gli Object URL attivi e reset dei riferimenti di sessione.
        if (activeObjectUrl) {
            URL.revokeObjectURL(activeObjectUrl);
            activeObjectUrl = null;
        }
        if (activeFallbackObjectUrl) {
            URL.revokeObjectURL(activeFallbackObjectUrl);
            activeFallbackObjectUrl = null;
        }
        if (Array.isArray(activePageObjectUrls) && activePageObjectUrls.length > 0) {
            for (const url of activePageObjectUrls) {
                try { URL.revokeObjectURL(url); } catch (_) {}
            }
            activePageObjectUrls = [];
        }
        activePageBlobs = [];
        activeSandboxNonce = null;

        // 🧹 Sovrascrittura a zero del buffer binario in memoria volatile ove ancora allocato.
        if (activeRawBuffer) {
            try {
                if (!activeRawBuffer.detached && activeRawBuffer.byteLength > 0) {
                    const secureView = new Uint8Array(activeRawBuffer);
                    secureView.fill(0);
                    logToTerminal('vault', `🧹📄 [ RAM ] Buffer binario bonificato dalla RAM\n` +
            `   └─ Sovrascrittura a zero completata`)
                } else {
                    logToTerminal('vault', `🧹📄 [ RAM ] Buffer RAM già rilasciato\n` +
            `   └─ Rilascio effettuato da pdf_worker_min.js`)
                }
            } catch (err) {
                logToTerminal('error', `❌🧹 [ RAM ] Errore durante la bonifica della RAM\n` +
            `   └─ Dettaglio: ${err.message}`)
            }
            activeRawBuffer = null;
        }

        activeMimeType = null;
        currentZoom = 1.0;

        logToTerminal('info', `🔎🔒 [ VISORE ] Visore protetto chiuso\n` +
            `   └─ Risorse e canali di sessione rilasciati`)
    };

    /**
     * ❌ Simula la pressione del tasto X del visore (stesso percorso di chiusura,
     * riallineamento history e bonifica RAM per click, Esc e Indietro).
     *
     * @param {{fromPopstate?: boolean}} [options]
     * @returns {void}
     */
    const triggerCloseSandboxFromX = (options = {}) => {
        const fromPopstate = Boolean(options && options.fromPopstate);
        if (!sandboxModal || !sandboxModal.classList.contains('active')) {
            sandboxHistoryPushed = false;
            return;
        }
        const prevFlag = closingFromPopstate;
        if (fromPopstate) {
            closingFromPopstate = true;
            sandboxHistoryPushed = false;
        }
        try {
            closeSandbox();
        } finally {
            closingFromPopstate = prevFlag;
        }
    };

    btnCloseSandbox.addEventListener('click', closeSandbox);

    // ⌨️ Esc (desktop/tastiere esterne) e Indietro (Android / popstate): simula X del visore
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || e.isComposing) return;
        if (!sandboxModal || !sandboxModal.classList.contains('active')) return;
        const pinModal = document.getElementById('PA-pin-manager-modal');
        if (pinModal && pinModal.style.display && pinModal.style.display !== 'none') return;
        e.preventDefault();
        e.stopPropagation();
        triggerCloseSandboxFromX();
    }, true);

    window.addEventListener('popstate', () => {
        if (ignoreNextPopstate) {
            ignoreNextPopstate = false;
            // Se nel frattempo è stato riaperto un documento, ripristina la sua voce "Indietro".
            if (sandboxModal && sandboxModal.classList.contains('active')) {
                sandboxHistoryPushed = false;
                pushSandboxHistoryState();
            }
            return;
        }
        if (!sandboxModal || !sandboxModal.classList.contains('active')) {
            sandboxHistoryPushed = false;
            return;
        }
        triggerCloseSandboxFromX({ fromPopstate: true });
    });
    
    // 🧹 Chiusura/ricarica scheda: il visore e i buffer vengono bonificati.
    window.addEventListener('pagehide', () => {
        clearViewerMaxSession();
        sandboxHistoryPushed = false; // in uscita dalla pagina non si tocca la cronologia
        closeSandbox();
    });
    
    // 👁️🛑📡 Rientro in primo piano unificato: verifica tetto massimo visore e riallineamento Caveau.
    const handleForegroundResume = () => {
        if (document.visibilityState !== 'visible') return;
        checkViewerMaxOnResume();
        handleForegroundVaultResume();
    };
    document.addEventListener('visibilitychange', handleForegroundResume);
    window.addEventListener('pageshow', checkViewerMaxOnResume);

    // 👆 Attività nella cornice del visore (zoom, chiudi): riarma il timer di pulizia.
    sandboxModal.addEventListener('pointerdown', () => armViewerTimer(true), { passive: true });

    // 💓 Fallback su window solo se la porta MessageChannel dedicata non è attiva.
    window.addEventListener('message', (event) => {
        if (activeSandboxPort) return;
        if (!sandboxFrame || event.source !== sandboxFrame.contentWindow) return;
        const d = event.data;
        if (!d || typeof d !== 'object' || d.type !== 'PANZER_ACTIVITY') return;
        if (!activeSandboxNonce || d.nonce !== activeSandboxNonce) return;
        armViewerTimer(true);
        if (sdk && sdk.vaultManager) sdk.vaultManager.resetInactivityTimer();
    });

    // 🚀 Inizializzazione SDK con configurazione personalizzata dei blocker e trigger pulito su onOnline
    const sdk = new PanzerSDK(Object.freeze({
        swPath: getDefined_swPath,
        scope: getDefined_scope,
        coreAssets: getDefinedCoreAssets(),
        cacheNamePrefix: getDefined_CacheNamePrefix,
        checkTimeout: 6660,
        lockIdleMs: getDefined_LockIdleMs,
        backgroundLockMs: getDefined_BackgroundLockMs,

        // 🎨 Temi unlock/error + placeholder (app → SDK → SW)
        uiTheme: buildUiThemePayload(),
        defPlaceHolderLogo: DEF_PLACEHOLDER_LOGO,
        
        // 🔏 Hook per l'apertura del modale PIN gestito dall'App
        onPromptPin: (mode, msg) => {
            showPinModal(mode, msg);
        },

        incognitoBlocker: {
            ...INCOGNITO_MODAL_THEME,
            buttonAction: () => {
                localStorage.removeItem('pwa_check_point');
                window.location.reload();
            }
        },
        cacheWipeBlocker: {
            ...CACHE_WIPE_MODAL_THEME,
            buttonAction: async () => {
                clearPanzerSessionFlags();
                window.location.reload();
            }
        },
        purgeSuccessBlocker: {
            ...PURGE_SUCCESS_MODAL_THEME,
            buttonAction: () => {
                window.location.reload();
            }
        },
        onLogMessage: (level, msg) => logToTerminal(level, msg),
        
        onOnline: () => {
            setStatusBadge('🌐 Rete Online - Sincronizzazione...', 'badge-sync');
            logToTerminal('sync', `🌐🔄 [ RETE ] Connessione online ripristinata\n` +
            `   └─ Avvio automatico della sincronizzazione stiva`)
            // Manifesto mancante (avvio offline): lo recupera, poi parte il sync in coda.
            if (!manifestCache) loadProtectedManifestSafe();
            queueSync();
        },

        onOffline: () => {
            setStatusBadge('📴 Off-line - Modalità Cache 🗄️', 'badge-warn');
            logToTerminal('warn', `📴🗄️ [ RETE ] Dispositivo offline\n` +
            `   └─ Operatività mantenuta in modalità cache protetta`)
        },

        onSyncStart: () => {
            setStatusBadge('📡📥⚡ Sincronizzazione...', 'badge-sync');
            const includeCore = toggleCoreAssets ? toggleCoreAssets.checked : true;
            const coreCount = includeCore ? getDefinedCoreAssets().length : 0;
            const totalFiles = includeCore ? totalCombinedCount : (manifestCache?.assets?.length || 0);
            
            metricTotal.textContent = totalFiles;
            metricCompleted.textContent = '0';
            progressBar.value = 0;
            progressText.textContent = `0% ( 0 / ${totalFiles} )`;
        },
        onProgress: (details) => {
            if (details) {
                const includeCore = toggleCoreAssets ? toggleCoreAssets.checked : true;
                const coreCount = includeCore ? getDefinedCoreAssets().length : 0;
                const grandTotal = includeCore ? (totalCombinedCount > 0 ? totalCombinedCount : (coreCount + (details.total || 0))) : (manifestCache?.assets?.length || details.total || 0);
                const completedTotal = (includeCore ? coreCount : 0) + (details.current || 0);
                const pct = grandTotal > 0 ? Math.min(100, Math.round((completedTotal / grandTotal) * 100)) : (details.percent ? Math.round(details.percent) : 0);

                progressBar.value = pct;
                progressText.textContent = `${pct}% ( ${completedTotal} / ${grandTotal} )`;

                metricCompleted.textContent = completedTotal;
                metricTotal.textContent = grandTotal;
                metricFailed.textContent = details.request_failed || 0;
                metricRetries.textContent = details.retries || 0;
            }
        },
        onSyncRetry: (details) => {
            if (details?.error === 'VAULT_LOCKED') setStatusBadge('🔒 Caveau chiuso: sblocca e ripeti', 'badge-warn');
            else if (details?.error === 'BAD_REQUEST') setStatusBadge('⚠️ Richiesta sync non valida', 'badge-error');
            else setStatusBadge('📡📥🔄 Retry Rete...', 'badge-warn');
            if (details) {
                if (details.retries !== undefined) metricRetries.textContent = details.retries;
                if (details.request_failed !== undefined) metricFailed.textContent = details.request_failed;
            }
        },
        onComplete: (data) => {
            cancelPendingSync(); // il sync appena concluso copre anche la richiesta in coda
            try {
                localStorage.setItem('panzer_vault_synced', 'true');
                localStorage.setItem('panzer_has_ever_synced', 'true');
            } catch (_) {}

            progressBar.value = 100;
            progressText.textContent = '100% ( Completato )';
            setStatusBadge('🛡️🗄️ Stiva Pronta', 'badge-ready');
            const includeCore = toggleCoreAssets ? toggleCoreAssets.checked : true;
            const grandTotal = includeCore ? totalCombinedCount : (manifestCache?.assets?.length || 0);
            metricCompleted.textContent = grandTotal;
            metricTotal.textContent = grandTotal;
            if (data) {
                metricFailed.textContent = data.request_failed || 0;
                metricRetries.textContent = data.retries || 0;
            }
            renderStorageTable();
        },
        onPurgeComplete: () => {
            // 🧹 Azzera lo stato volatile legato alla stiva appena distrutta.
            cancelPendingSync();
            clearTimeout(syncDebounceTimer);
            syncDebounceTimer = null;
            pendingOpen = null;
            pendingServiceUrl = null;
            pendingManifestLoad = false;
            progressBar.value = 0;
            progressText.textContent = '0% ( 0 / 0 )';
            metricCompleted.textContent = '0';
            metricFailed.textContent = '0';
            metricRetries.textContent = '0';
            setStatusBadge('🗑️⚡ Purgato', 'badge-init');
            renderStorageTable();
        },
        onVaultLocked: (reason) => {
            // 🛡️ Eco LOCK arrivato dopo uno sblocco appena completato: non far regredire l'UI.
            try {
                const vmGrace = sdk && sdk.vaultManager;
                if (vmGrace && vmGrace._isWithinUnlockGrace && vmGrace._isWithinUnlockGrace()) {
                    return;
                }
            } catch (_) {}
            sessionUnlocked = false;
            sessionStatusKnown = true;
            dismissSessionActivityPrompt();

            // 🧹🛡️ Se è attiva una purga o un wipe confermato, chiude solo il visore e non apre "Caveau Chiuso"
            const sdkInst = getSdkInstance();
            if (sdkInst && (sdkInst._isPurging || sdkInst._wipeConfirmed)) {
                fullLockGeneration++;
                pendingOpen = null;
                dismissVaultClosedCard();
                dismissViewerExpiryWarning();
                clearViewerMaxSession();
                viewerSessionDeadline = 0;
                closeSandbox();
                return;
            }

            const vm = sdkInst && sdkInst.vaultManager;
            const isSilentOrBackground =
                reason === 'background_timeout' ||
                reason === 'inactivity_hidden' ||
                !!(vm && (vm._silentLock || vm._lockedWhileHidden));

            // 🙈 Background / scheda nascosta (≥60s): MAI "Caveau Chiuso".
            // Chiude visore; al rientro (o subito se già visibile) SOLO PIN/Passkey.
            if (isSilentOrBackground) {
                blockCaveauChiusoAfterBackground = true;
                fullLockGeneration++;
                pendingOpen = null;
                dismissVaultClosedCard();
                clearAllUserNotices();
                dismissViewerExpiryWarning();
                clearViewerMaxSession();
                viewerSessionDeadline = 0;
                closeSandbox();
                return;
            }

            // 🔔 Scadenza sessione IN PRIMO PIANO (TTL / session_expired):
            // solo avviso INFORMATIVO "Caveau Chiuso" (continua a leggere / sblocca).
            // Visore resta aperto. PIN solo se sceglie "Sblocca" o apre una risorsa.
            if (reason === 'ttl' || reason === 'sw_locked' || reason === 'session_expired') {
                if (!blockCaveauChiusoAfterBackground) {
                    showLockedVaultAlert();
                }
                return;
            }

            // 🧹 Blocco totale (manuale, inattività visore, tetto max): chiusura + PIN da lockAll.
            fullLockGeneration++;
            pendingOpen = null;
            dismissVaultClosedCard();
            dismissViewerExpiryWarning();
            clearViewerMaxSession();
            viewerSessionDeadline = 0;
            closeSandbox();
        },
        onError: (err) => {
            setStatusBadge('🚨📡📥 Errore Sync', 'badge-error');
        }
    }));

    // 🚪 Tasto esplicito Termina Sessione (Lock Session) nella UI
    const btnLockSession = document.getElementById('PA-btn-lock-session');
    if (btnLockSession) {
        btnLockSession.addEventListener('click', () => {
            if (sdk && sdk.vaultManager) {
                sdk.vaultManager.lockAll('manual', 'Sessione terminata manualmente. Inserisci il PIN per rientrare:');
            }
        });
    }
    // 🧰 Tasto Break: richiede sempre di nuovo il PIN prima di aprire la pagina di servizio.
    const btnBreak = document.getElementById('PA-btn-break');
    if (btnBreak) {
        btnBreak.addEventListener('click', (e) => {
            e.preventDefault();
            const vm = sdk && sdk.vaultManager;
            if (!vm) return;

            // 🌐 Solo online: senza rete non si blocca nulla e non si apre nulla.
            if (!navigator.onLine) {
                renderUniversalNotice({
                    kind: 'break_offline',
                    priority: 'warning',
                    detailText: '🧰📴 La pagina di servizio è disponibile solo online.'
                });
                logToTerminal('warn', '🧰📴 [ SERVIZIO ] Accesso negato: dispositivo offline');
                return;
            }

            pendingServiceUrl = btnBreak.href;
            pendingOpen = null;
            closeSandbox();
            const msg = '🧰🔒 Inserisci il PIN per accedere alla pagina di servizio:';
            vm._lastFullLockAt = 0; // il blocco non deve essere saltato dal throttle
            vm.lockAll('manual', msg);
            // Stato chiuso anche entro i 3 s di tolleranza dopo uno sblocco precedente.
            sessionUnlocked = false;
            sessionStatusKnown = true;
            blockCaveauChiusoAfterBackground = true;
            showPinModal('unlock', msg);
        });
    }

    // 🔬🧬 Forense (Magazzino): link pubblico in chiaro — nessun PIN, nessun preventDefault.
    // Resta fuori dal Bunker e dai Core Assets cifrati; navigazione nativa del browser.
    const btnForensic = document.getElementById('PA-btn-forensic');
    if (btnForensic) {
        btnForensic.addEventListener('click', () => {
            logToTerminal('vault', `🔬🧬 [ FORENSE ] Apertura Analisi Forense da Magazzino (cache pubblica)\n` +
                `   └─ Nessun sblocco PIN richiesto — risorsa in chiaro`);
        });
    }

    // 🔄🔑 Tasto esplicito cambia PIN.
    const btnChangePin = document.getElementById('PA-btn-change-pin');
    if (btnChangePin) {
        btnChangePin.addEventListener('click', () => {
            if (typeof showPinModal === 'function') {
                showPinModal('change', '🔑 Modifica il PIN di sicurezza del Caveau:');
            }
        });
    }
    
    // 🔐🧬 Tasto esplicito Associa Passkey PRF.
    const btnRegisterPrf = document.getElementById('PA-btn-register-prf');
    if (btnRegisterPrf && sdk && sdk.vaultManager && typeof sdk.vaultManager.registerPrfCredential === 'function') {
        if (typeof sdk.vaultManager.canUsePrf === 'function') {
            sdk.vaultManager.canUsePrf().then((supported) => {
                if (supported) {
                    btnRegisterPrf.style.display = 'inline-block';
                }
            });
        }

        btnRegisterPrf.addEventListener('click', () => {
            showPinModal('register-prf', '🔐🧬 Inserisci il PIN corrente per associare Passkey / Biometria:');
        });
    }
    
    // 🧰 URL della pagina di servizio in attesa del PIN.
    let pendingServiceUrl = null;

    // 🚦 Flag di coordinamento per evitare richieste premature mentre la riapertura blocca il caveau
    let vaultLockingInProgress = false;
    let pendingManifestLoad = false;
    let runProtectedManifestLoader = null;

    // 📦 Esegue il caricamento di Res-PA-manifest.json solo quando il caveau non è bloccato in fase di riapertura
    /**
     * 📦 Coordina il caricamento del manifest protetto evitando richieste premature durante il blocco.
     *
     * @param {Function} [loaderFn] - Funzione asincrona che scarica ed elabora il manifest.
     * @returns {void}
     */
    const loadProtectedManifestSafe = (loaderFn) => {
        if (typeof loaderFn === 'function') {
            runProtectedManifestLoader = loaderFn;
        }

        // ⏳ Se il blocco all'avvio è in corso, accoda il caricamento ed evita il 403 iniziale
        if (vaultLockingInProgress) {
            pendingManifestLoad = true;
            return;
        }

        if (!sdk || !sdk.vaultManager || typeof sdk.vaultManager.checkStatus !== 'function') {
            if (typeof runProtectedManifestLoader === 'function') {
                pendingManifestLoad = false;
                runProtectedManifestLoader();
            }
            return;
        }

        sdk.vaultManager.checkStatus((status) => {
            if (!status || status.timedOut || (status.configured && !status.unlocked)) {
                // 🔒 Caveau bloccato (o stato ancora ignoto dopo un refresh): rimanda il caricamento.
                // Viene eseguito da flushPendingManifestLoad() appena initVaultCheck/PIN confermano lo sblocco.
                pendingManifestLoad = true;
                return;
            }
            pendingManifestLoad = false;
            if (typeof runProtectedManifestLoader === 'function') {
                runProtectedManifestLoader();
            }
        });
    };

    /**
     * 📊 Dopo uno sblocco (PIN, Passkey, setup, sessione ripristinata) garantisce che manifesto
     * e tabella risorse siano presenti, anche se il primo caricamento è fallito o è stato rimandato.
     *
     * @returns {void}
     */
    const restoreDashboardAfterUnlock = () => {
        pendingManifestLoad = false;
        if (manifestCache) {
            renderStorageTable();
        } else if (typeof runProtectedManifestLoader === 'function') {
            runProtectedManifestLoader();
        }
    };

    // 🔓 Richiama questo helper appena il caveau viene sbloccato con PIN o Passkey
    /**
     * 🔓 Esegue l'eventuale caricamento del manifest accodato dopo lo sblocco del caveau.
     *
     * @returns {void}
     */
    const flushPendingManifestLoad = () => {
        if (pendingManifestLoad && typeof runProtectedManifestLoader === 'function') {
            pendingManifestLoad = false;
            runProtectedManifestLoader();
        }
    };
    
    /**
     * 🙈 Chiude il modale PIN di sblocco se è aperto perché è risultato inutile
     * (sessione ripristinata dal Service Worker dopo l'apertura). Non tocca setup/cambio PIN/Passkey.
     *
     * @returns {boolean} True se un modale di sblocco era aperto ed è stato chiuso.
     */
    const dismissUnlockModalIfOpen = () => {
        const modal = document.getElementById('PA-pin-manager-modal');
        if (!modal || modal.style.display === 'none' || modal.dataset.mode !== 'unlock') return false;
        modal.querySelectorAll('input').forEach((el) => { el.value = ''; });
        modal.style.display = 'none';
        modal.replaceChildren();
        delete modal.dataset.mode;
        pendingServiceUrl = null; // modale chiuso senza PIN: niente apertura a sorpresa più tardi
        return true;
    };

    /**
     * ✅ Il caveau è confermato sbloccato (refresh con sessione ancora valida): allinea UI e SDK
     * senza mai chiedere il PIN.
     *
     * @param {boolean} everSynced - True se la stiva è già stata sincronizzata almeno una volta.
     * @returns {void}
     */
    const onVaultConfirmedUnlocked = (everSynced) => {
        if (dismissUnlockModalIfOpen()) {
            logToTerminal('success', `🔓♻️ [ CAVEAU ] Sessione ripristinata dopo l'avvio\n` +
            `   └─ Modale PIN chiuso automaticamente: nessun nuovo sblocco necessario`);
        }
        if (!everSynced) {
            logToTerminal('warn', `⚠️🗄️ [ STIVA ] Stiva non sincronizzata\n` +
            `   └─ Caveau sbloccato ma sincronizzazione iniziale mancante`);
        } else {
            logToTerminal('success', `🟢🛡️ [ CAVEAU ] Caveau sbloccato e operativo\n` +
            `   └─ Stiva pronta per la consultazione`);
        }
        // resumePending false: all'avvio non c'è ancora un open 403 in coda da questa sessione UI
        commitUiAfterUnlock({ resumePending: false });
    };

    /**
     * 🛟 Rete di sicurezza: se il modale di sblocco viene aperto all'avvio mentre il Service Worker
     * sta ancora ripristinando la sessione (Android/PWA a freddo), per pochi secondi ricontrolla lo
     * stato e lo chiude da solo appena il caveau risulta sbloccato.
     * Si ferma subito se l'utente ha iniziato a digitare o se il modale è stato chiuso.
     *
     * @returns {void}
     */
    let startupRestoreWatch = null;
    const watchStartupRestore = () => {
        if (startupRestoreWatch) clearInterval(startupRestoreWatch);
        const startedAt = Date.now();
        const WATCH_MS = 8000;
        const stop = () => { clearInterval(startupRestoreWatch); startupRestoreWatch = null; };
        startupRestoreWatch = setInterval(() => {
            const modal = document.getElementById('PA-pin-manager-modal');
            const field = document.getElementById('pa-pin-1');
            const typing = !!(field && field.value.length > 0);
            if (!modal || modal.style.display === 'none' || modal.dataset.mode !== 'unlock' || typing || Date.now() - startedAt > WATCH_MS) {
                stop();
                return;
            }
            try {
                sdk.vaultManager.checkStatus((status) => {
                    if (status && status.unlocked && !status.timedOut) {
                        stop();
                        let everSynced = false;
                        try { everSynced = localStorage.getItem('panzer_vault_synced') === 'true'; } catch (_) {}
                        onVaultConfirmedUnlocked(everSynced);
                        resumePendingOpen();
                    }
                }, 1500);
            } catch (_) {}
        }, 900);
    };

    /**
     * 🔎🛡️ Controllo iniziale dello stato del Caveau all'avvio.
     * Non chiude la sessione né forza il PIN durante un refresh: verifica lo stato
     * reale del Caveau e apre il modale solo se configurato e bloccato (o in setup iniziale).
     *
     * Regole:
     *  - sbloccato                      → mai modale;
     *  - risposta ignota (timeout / SW non ancora controller) → NON è "caveau assente":
     *    si ritenta con backoff, e non si apre mai il modale di setup;
     *  - configurato ma bloccato        → poche riprove rapide (il SW risponde solo a restore concluso),
     *    poi modale di sblocco con auto-chiusura se la sessione rientra.
     */
    let vaultCheckRunning = false;
    let startupRecheckCycles = 0;
    const initVaultCheck = () => {
        if (vaultCheckRunning || !sdk || !sdk.vaultManager || typeof sdk.vaultManager.checkStatus !== 'function') {
            return;
        }
        vaultCheckRunning = true;
        // 🛡️🚫 Non aprire il modale PIN se è già presente un blocker critico (Wipe o Purga)
        const hasCriticalBlocker = Boolean(
            document.getElementById('PA_popup_CacheWipe') ||
            document.getElementById('PA_popup_PurgeSuccess') ||
            document.getElementById(INCOGNITO_MODAL_THEME.blockerID) ||
            sdk._wipeConfirmed ||
            sdk._isPurging
        );
        if (hasCriticalBlocker) {
            vaultCheckRunning = false;
            return;
        }

        const UNKNOWN_BACKOFF_MS = [0, 200, 400, 700, 1100, 1600]; // pausa prima del tentativo successivo a uno ignoto
        const MAX_UNKNOWN_ATTEMPTS = UNKNOWN_BACKOFF_MS.length + 1;
        const MAX_LOCKED_ATTEMPTS = 5;                              // attende il restore IDB prima di aprire il modale PIN
        const STATUS_TIMEOUT_MS = 5000;                             // cold start SW / restore offline su mobile
        let unknownAttempts = 0;
        let lockedAttempts = 0;

        let everSynced = false;
        try {
            everSynced = localStorage.getItem('panzer_vault_synced') === 'true';
        } catch (_) {
            everSynced = false;
        }

        const openUnlockModal = (msg) => {
            const existingModal = document.getElementById('PA-pin-manager-modal');
            if (existingModal && existingModal.style.display !== 'none') return;
            showPinModal('unlock', msg);
            watchStartupRestore();
        };

        const runStatusAttempt = () => {
            try {
                sdk.vaultManager.checkStatus((status) => {
                    const unknown = !status || status.timedOut === true;
                    const configured = Boolean(status && status.configured);
                    const unlocked = Boolean(status && status.unlocked) && !unknown;

                    logToTerminal('vault', `🛡️🔒 [ CAVEAU ] Stato del caveau all'avvio (tentativo ${unknownAttempts + lockedAttempts + 1})\n` +
            `   ├─ Risposta SW: ${unknown ? 'nessuna / in ritardo' : 'ricevuta'}\n` +
            `   ├─ Configurato: ${unknown ? 'n/d' : configured}\n` +
            `   └─ Sbloccato: ${unknown ? 'n/d' : unlocked}`);

                    // 🟢 Già sbloccato → non aprire mai il modale
                    if (unlocked) {
                        vaultCheckRunning = false;
                        onVaultConfirmedUnlocked(everSynced);
                        return;
                    }

                    // ❔ Stato ignoto: SW ancora a freddo o non ancora controller. Ritenta con backoff.
                    if (unknown) {
                        unknownAttempts += 1;
                        if (unknownAttempts < MAX_UNKNOWN_ATTEMPTS) {
                            setTimeout(runStatusAttempt, UNKNOWN_BACKOFF_MS[unknownAttempts - 1]);
                            return;
                        }
                        vaultCheckRunning = false;
                        if (everSynced) {
                            // La stiva esiste di sicuro: meglio chiedere il PIN che restare senza accesso.
                            logToTerminal('warn', `⏳🔒 [ CAVEAU ] Service Worker non risponde all'avvio\n` +
            `   └─ Stiva già sincronizzata: richiesto sblocco, si chiuderà da solo se la sessione rientra`);
                            openUnlockModal('🔒🔑 Inserisci il PIN per sbloccare il caveau:');
                        } else if (startupRecheckCycles < 3) {
                            // Primo avvio senza risposta: mai mostrare il setup "alla cieca". Riprova più tardi.
                            startupRecheckCycles += 1;
                            logToTerminal('info', `⏳ [ CAVEAU ] Stato non ancora disponibile: nuovo controllo tra 3 s (${startupRecheckCycles}/3)`);
                            setTimeout(initVaultCheck, 3000);
                        }
                        return;
                    }

                    // 🔄 Configurato ma bloccato: riprove rapide (restore IDB in corso, specie al refresh offline)
                    if (configured) {
                        lockedAttempts += 1;
                        if (lockedAttempts < MAX_LOCKED_ATTEMPTS) {
                            setTimeout(runStatusAttempt, 90 * lockedAttempts);
                            return;
                        }
                    }

                    vaultCheckRunning = false;

                    // 🔒 Configurato ma realmente bloccato
                    if (configured) {
                        logToTerminal('warn', `🔒🔑 [ CAVEAU ] Caveau bloccato all'avvio\n` +
            `   └─ Richiesto sblocco tramite PIN o Passkey`);
                        openUnlockModal('🔒🔑 Inserisci il PIN per sbloccare il caveau:');
                    } else if (everSynced) {
                        openUnlockModal('🔒 Caveau protetto. Inserisci il PIN per sbloccare:');
                    } else {
                        showPinModal('setup', '🆕🔐 Prima installazione: Crea un PIN di sicurezza:');
                    }
                }, STATUS_TIMEOUT_MS);
            } catch (_) {
                vaultCheckRunning = false;
            }
        };

        runStatusAttempt();
    };

    // Avvia il controllo...
    initVaultCheck();
    
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            initVaultCheck();
        }
    });

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            const modal = document.getElementById('PA-pin-manager-modal');
            if (!modal || modal.style.display === 'none') {
                initVaultCheck();
            }
        });
    }


    // 📊🔎🗄️ Rendering Tabella Ispezione Stiva.
    /**
     * 🏷️ MIME di fallback dal percorso quando il manifesto non lo dichiara.
     * @param {string} url
     * @returns {string}
     */
    const guessMimeFromUrl = (url) => {
        const path = String(url || '').split('?')[0].toLowerCase();
        if (path.endsWith('.js') || path.endsWith('.mjs')) return 'application/javascript';
        if (path.endsWith('.html') || path.endsWith('.htm') || path === '/' || path.endsWith('/')) return 'text/html';
        if (path.endsWith('.json') || path.endsWith('.webmanifest')) return 'application/json';
        if (path.endsWith('.svg')) return 'image/svg+xml';
        if (path.endsWith('.png')) return 'image/png';
        if (path.endsWith('.jpg') || path.endsWith('.jpeg')) return 'image/jpeg';
        if (path.endsWith('.webp')) return 'image/webp';
        if (path.endsWith('.gif')) return 'image/gif';
        if (path.endsWith('.ico')) return 'image/x-icon';
        if (path.endsWith('.pdf')) return 'application/pdf';
        if (path.endsWith('.woff2')) return 'font/woff2';
        if (path.endsWith('.woff')) return 'font/woff';
        if (path.endsWith('.css')) return 'text/css';
        return 'text/plain';
    };

    /**
     * 🧭 Varianti di chiave URL da provare in Cache Storage (./ vs /, index alias).
     * @param {string} rawUrl
     * @returns {string[]}
     */
    const buildCacheKeyVariants = (rawUrl) => {
        const out = [];
        const push = (u) => {
            if (u && !out.includes(u)) out.push(u);
        };
        const raw = String(rawUrl || '').trim();
        if (!raw) return out;

        push(raw);
        try {
            const abs = new URL(raw, window.location.href);
            push(abs.href);
            push(abs.pathname);
            if (abs.pathname.endsWith('/') && abs.pathname.length > 1) {
                push(abs.pathname.slice(0, -1));
            } else if (!abs.pathname.endsWith('/')) {
                push(abs.pathname + '/');
            }
            // alias classico / ↔ /index.html
            if (abs.pathname === '/' || abs.pathname === baseDir || abs.pathname === baseDir.slice(0, -1)) {
                push(new URL('./index.html', window.location.href).href);
                push(new URL('./index.html', window.location.href).pathname);
                push('./index.html');
                push('index.html');
            }
            if (/\/index\.html$/i.test(abs.pathname)) {
                const rootPath = abs.pathname.replace(/\/index\.html$/i, '/') || '/';
                push(rootPath);
                push(new URL(rootPath, window.location.origin).href);
                push('./');
                push('/');
            }
            if (raw.startsWith('./')) {
                push(raw.slice(2));
                push('/' + raw.slice(2));
            }
        } catch (_) {
            /* ignore bad URL */
        }
        return out;
    };

    /**
     * 🔎 Individua una risorsa nel Bunker cifrato e/o nel Magazzino in chiaro.
     * @param {string} assetUrl
     * @returns {Promise<{inBunker:boolean,inUser:boolean,foundKey:string|null,mime:string|null,encryptedHeader:string|null,sizeBytes:number|null,note:string}>}
     */
    const locateAssetInCaches = async (assetUrl) => {
        const result = {
            inBunker: false,
            inUser: false,
            foundKey: null,
            mime: null,
            encryptedHeader: null,
            sizeBytes: null,
            note: ''
        };
        if (!('caches' in window)) {
            result.note = 'Cache API non disponibile';
            return result;
        }

        const variants = buildCacheKeyVariants(assetUrl);
        let cacheNames = [];
        try {
            cacheNames = await caches.keys();
        } catch (_) {
            result.note = 'Impossibile elencare le cache';
            return result;
        }

        const prefix = getDefined_CacheNamePrefix; // es. PA_PANZER_ENGINE_v
        const bunkerNames = cacheNames.filter((n) => n.startsWith(prefix) && !n.startsWith('user_'))
            .sort((a, b) => b.localeCompare(a, undefined, { numeric: true })); // prima la versione più recente
        const userNames = cacheNames.filter(
            (n) => n.startsWith('user_') && n.includes('PA_PANZER')
        );

        /**
         * @param {string[]} names
         * @returns {Promise<{key:string,response:Response}|null>}
         */
        const matchInNames = async (names) => {
            for (const name of names) {
                let cache;
                try {
                    cache = await caches.open(name);
                } catch (_) {
                    continue;
                }
                for (const key of variants) {
                    try {
                        const res = await cache.match(key, { ignoreSearch: true, ignoreVary: true });
                        if (res) return { key, response: res };
                    } catch (_) {
                        /* try next */
                    }
                }
            }
            return null;
        };

        const bunkerHit = await matchInNames(bunkerNames);
        const userHit = await matchInNames(userNames);

        if (bunkerHit) {
            result.inBunker = true;
            result.foundKey = bunkerHit.key;
            result.mime = bunkerHit.response.headers.get('Content-Type');
            result.encryptedHeader = bunkerHit.response.headers.get('X-PWA-Encrypted');
            try {
                const clone = bunkerHit.response.clone();
                const buf = await clone.arrayBuffer();
                result.sizeBytes = buf.byteLength;
            } catch (_) {}
        }
        if (userHit) {
            result.inUser = true;
            if (!result.foundKey) result.foundKey = userHit.key;
            if (!result.mime) result.mime = userHit.response.headers.get('Content-Type');
            if (result.sizeBytes == null) {
                try {
                    const clone = userHit.response.clone();
                    const buf = await clone.arrayBuffer();
                    result.sizeBytes = buf.byteLength;
                } catch (_) {}
            }
        }

        if (!result.inBunker && !result.inUser) {
            const isRootish = /^(?:\.\/|\/)?$|^(?:\.\/)?index\.html$/i.test(String(assetUrl || '').trim());
            if (isRootish) {
                result.note = 'Prova anche index.html (alias di navigazione)';
            }
        } else if (result.foundKey && result.foundKey !== assetUrl) {
            result.note = `Chiave cache: ${result.foundKey}`;
        }

        return result;
    };

    /**
     * 🏷️ Etichetta UI per lo stato storage (Bunker / Magazzino / Assente).
     * @param {{inBunker:boolean,inUser:boolean,encryptedHeader:string|null,note:string}} loc
     * @returns {{label:string,color:string,title:string}}
     */
    const formatStorageStatus = (loc) => {
        if (loc.inBunker && loc.inUser) {
            return {
                label: '🟣🗄📦️ Bunker + Magazzino',
                color: 'var(--accent-purple)',
                title: 'Presente sia nel Bunker cifrato sia nel Magazzino in chiaro'
            };
        }
        if (loc.inBunker) {
            const enc = loc.encryptedHeader === 'true' || loc.encryptedHeader === '1';
            return {
                label: enc || loc.encryptedHeader == null ? '🟢🗄️ Bunker' : '🟢 Bunker',
                color: 'var(--accent-green)',
                title: 'Presente nella cache principale cifrata (Bunker)'
            };
        }
        if (loc.inUser) {
            return {
                label: '🔵📦 Magazzino',
                color: 'var(--accent-blue)',
                title: 'Presente solo nella cache utente in chiaro (Magazzino)'
            };
        }
        return {
            label: '🔴 Assente',
            color: 'var(--accent-red)',
            title: loc.note || 'Non trovato né nel Bunker né nel Magazzino'
        };
    };

    /**
     * 🔵📦 Elenca le risorse realmente presenti nel Magazzino in chiaro,
     * anche se non dichiarate nel manifesto né tra i Core Assets.
     *
     * @returns {Promise<Array<{url:string,type:string,category:string,size:number}>>}
     */
    const listPublicCacheAssets = async () => {
        const found = [];
        if (!('caches' in window)) return found;
        try {
            const names = (await caches.keys()).filter(
                (n) => n.startsWith('user_') && n.includes('PA_PANZER')
            );
            const rootUrl = new URL('./', window.location.href).href;
            for (const name of names) {
                const cache = await caches.open(name);
                for (const request of await cache.keys()) {
                    const full = request.url.split(/[?#]/)[0];
                    const url = full.startsWith(rootUrl) ? `./${full.slice(rootUrl.length)}` : full;
                    found.push({ url, type: guessMimeFromUrl(url), category: 'Magazzino (pubblico)', size: 0 });
                }
            }
        } catch (err) {
            logToTerminal('warn', `⚠️📦 [ MAGAZZINO ] Lettura della cache pubblica non riuscita\n` +
            `   └─ Dettaglio: ${err.message}`);
        }
        return found;
    };

    /**
     * 📥 Scarica una risorsa presente solo nel Magazzino in chiaro (cache pubblica).
     * Legge direttamente dalle cache user_: funziona offline e non tocca il Bunker.
     *
     * @param {string} assetUrl - URL o percorso della risorsa.
     * @returns {Promise<void>}
     */
    const downloadFromPublicCache = async (assetUrl) => {
        try {
            const names = (await caches.keys()).filter(
                (n) => n.startsWith('user_') && n.includes('PA_PANZER')
            );
            for (const name of names) {
                const cache = await caches.open(name);
                for (const key of buildCacheKeyVariants(assetUrl)) {
                    const res = await cache.match(key, { ignoreSearch: true, ignoreVary: true });
                    if (!res) continue;

                    const href = URL.createObjectURL(await res.blob());
                    const last = String(assetUrl).split(/[?#]/)[0].split('/').pop();
                    let fileName = last || 'index.html';
                    try { fileName = decodeURIComponent(fileName); } catch (_) {}

                    const link = document.createElement('a');
                    link.href = href;
                    link.download = fileName;
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(href), 60 * 1000);
                    logToTerminal('info', `📥📦 [ MAGAZZINO ] Download avviato\n` +
                        `   └─ File: ${fileName}`);
                    return;
                }
            }
            logToTerminal('warn', `⚠️📥 [ MAGAZZINO ] Risorsa non trovata nella cache pubblica\n` +
                `   └─ ${assetUrl}`);
        } catch (err) {
            logToTerminal('error', `❌📥 [ MAGAZZINO ] Download non riuscito\n` +
                `   └─ Dettaglio: ${err.message}`);
        }
    };

    /**
     * 📊 Aggiorna e renderizza la tabella di ispezione delle risorse in cache e nel manifest.
     * Distingue Bunker cifrato vs Magazzino in chiaro vs Assente (con alias URL).
     *
     * @returns {Promise<void>}
     */
    let storageRenderSequence = 0;
    const renderStorageTable = async () => {
        const renderId = ++storageRenderSequence;
        const showCore = toggleCoreAssets ? toggleCoreAssets.checked : true;

        const coreAssetObjects = showCore ? getDefinedCoreAssets().map((url) => ({
            url,
            type: guessMimeFromUrl(url),
            category: 'System Core',
            size: 0
        })) : [];

        const manifestAssets = (manifestCache && manifestCache.assets) ? manifestCache.assets : [];

        const assetMap = new Map();
        [...coreAssetObjects, ...manifestAssets].forEach((item) => {
            if (!assetMap.has(item.url)) {
                assetMap.set(item.url, item);
            }
        });

        // 🔵 Aggiunge ciò che sta nel Magazzino ma non è ancora in elenco (confronto sul percorso assoluto)
        const pathOf = (u) => new URL(u, window.location.href).href.split(/[?#]/)[0];
        const listed = new Set([...assetMap.keys()].map(pathOf));
        // Con "Mostra File Core" spento, i Core restano nascosti anche se presenti nel Magazzino
        if (!showCore) getDefinedCoreAssets().forEach((u) => listed.add(pathOf(u)));

        const publicAssets = await listPublicCacheAssets();
        if (renderId !== storageRenderSequence) return; // superato da un aggiornamento più recente

        for (const item of publicAssets) {
            const path = pathOf(item.url);
            if (!listed.has(path)) {
                listed.add(path);
                assetMap.set(item.url, item);
            }
        }

        const allAssets = Array.from(assetMap.values());

        const rawQuery = storageSearch.value || '';
        const filterQuery = rawQuery.toLowerCase().replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();

        const filteredAssets = allAssets.filter((asset) => {
            const url = (asset.url || '').toLowerCase();
            const type = (asset.type || '').toLowerCase();
            const category = (asset.category || '').toLowerCase();
            return url.includes(filterQuery) || type.includes(filterQuery) || category.includes(filterQuery);
        });

        const assetsWithCacheState = await Promise.all(
            filteredAssets.map(async (asset) => {
                const location = await locateAssetInCaches(asset.url);
                return { asset, location };
            })
        );

        if (renderId !== storageRenderSequence) return; // superato da un aggiornamento più recente

        const matchesCache = {
            all: () => true,
            bunker: (l) => l.inBunker,
            user: (l) => l.inUser,
            both: (l) => l.inBunker && l.inUser,
            absent: (l) => !l.inBunker && !l.inUser
        }[cacheFilter.value] || (() => true);
        const visibleAssets = assetsWithCacheState.filter(({ location }) => matchesCache(location));

        if (visibleAssets.length === 0) {
            const emptyTr = document.createElement('tr');
            const emptyTd = document.createElement('td');
            emptyTd.colSpan = 5;
            emptyTd.style.cssText = 'text-align: center; color: var(--text-muted);';
            emptyTd.textContent = 'Nessuna risorsa trovata per il filtro applicato.';
            emptyTr.appendChild(emptyTd);
            storageTbody.replaceChildren(emptyTr);
            return;
        }

        const fragment = document.createDocumentFragment();
        let countBunker = 0;
        let countUser = 0;
        let countAbsent = 0;

        for (const { asset, location } of visibleAssets) {
            if (location.inBunker) countBunker += 1;
            if (location.inUser) countUser += 1;
            if (!location.inBunker && !location.inUser) countAbsent += 1;

            const tr = document.createElement('tr');
            const sizeBytes = location.sizeBytes != null
                ? location.sizeBytes
                : (asset.size || 0);
            const sizeFormatted = sizeBytes
                ? `${(sizeBytes / 1024).toFixed(1)} KB`
                : (asset.category === 'System Core' ? 'N/A ( Core ⚙️📄 )' : 'N/A');

            const tdInfo = document.createElement('td');
            const strongUrl = document.createElement('strong');
            strongUrl.textContent = asset.url || '';
            tdInfo.appendChild(strongUrl);
            tdInfo.appendChild(document.createElement('br'));
            const smallCat = document.createElement('small');
            smallCat.style.color = 'var(--text-muted)';
            smallCat.textContent = `Cat: ${asset.category || 'N/A'}`;
            tdInfo.appendChild(smallCat);
            if (location.note) {
                tdInfo.appendChild(document.createElement('br'));
                const smallNote = document.createElement('small');
                smallNote.style.color = 'var(--accent-orange)';
                smallNote.textContent = location.note;
                tdInfo.appendChild(smallNote);
            }

            const declaredMime = asset.type || guessMimeFromUrl(asset.url);
            const realMime = (location.mime || '').split(';')[0].trim();
            const tdType = document.createElement('td');
            const codeType = document.createElement('code');
            codeType.textContent = realMime || declaredMime || 'unknown';
            tdType.appendChild(codeType);
            if (realMime && declaredMime && realMime.toLowerCase() !== declaredMime.toLowerCase()) {
                tdType.appendChild(document.createElement('br'));
                const warn = document.createElement('small');
                warn.style.color = 'var(--accent-orange)';
                warn.textContent = `atteso: ${declaredMime}`;
                tdType.appendChild(warn);
            }

            const tdSize = document.createElement('td');
            tdSize.textContent = sizeFormatted;

            const status = formatStorageStatus(location);
            const tdCache = document.createElement('td');
            const cacheSpan = document.createElement('span');
            cacheSpan.style.fontWeight = 'bold';
            cacheSpan.style.color = status.color;
            cacheSpan.textContent = status.label;
            cacheSpan.title = status.title;
            tdCache.appendChild(cacheSpan);

            const tdAction = document.createElement('td');
            const actionDiv = document.createElement('div');
            actionDiv.style.cssText = 'display: flex; gap: 6px; flex-wrap: wrap;';

            const btnSandbox = document.createElement('button');
            btnSandbox.className = 'btn btn-sm btn-sandbox-trigger';
            btnSandbox.setAttribute('data-url', asset.url || '');
            btnSandbox.style.cssText = 'border-color: var(--accent-purple); color: var(--accent-purple); cursor: pointer;';
            btnSandbox.textContent = '🔒👁 Visore ❌💾';

            actionDiv.appendChild(btnSandbox);

            // 📥 Download solo per ciò che è pubblico: mai per risorse presenti nel Bunker.
            if (location.inUser && !location.inBunker) {
                const btnDownload = document.createElement('button');
                btnDownload.type = 'button';
                btnDownload.className = 'btn btn-sm btn-download-trigger';
                btnDownload.style.cssText = 'flex-direction: column; gap: 0; line-height: 1.2;';
                btnDownload.title = 'Scarica dal Magazzino';
                btnDownload.setAttribute('aria-label', `Scarica ${asset.url || ''}`);
                const dlIcon = document.createElement('span');
                dlIcon.textContent = '📥';
                const dlLabel = document.createElement('small');
                dlLabel.textContent = 'Download';
                btnDownload.append(dlIcon, dlLabel);
                btnDownload.addEventListener('click', () => downloadFromPublicCache(asset.url));
                actionDiv.appendChild(btnDownload);
            }
            tdAction.appendChild(actionDiv);

            tr.appendChild(tdInfo);
            tr.appendChild(tdType);
            tr.appendChild(tdSize);
            tr.appendChild(tdCache);
            tr.appendChild(tdAction);

            const attachedBtn = tr.querySelector('.btn-sandbox-trigger');
            if (attachedBtn) {
                attachedBtn.addEventListener('click', (e) => {
                    const targetUrl = e.currentTarget.getAttribute('data-url');
                    openInSandbox(targetUrl, targetUrl.split('/').pop());
                });
            }
            fragment.appendChild(tr);
        }

        storageTbody.replaceChildren(fragment);
        logToTerminal('vault', `🔎🗄️ [ STIVA ] Ispezione aggiornata (Bunker + Magazzino)\n` +
            `   ├─ Visualizzate: ${visibleAssets.length}\n` +
            `   ├─ 🟢 Bunker: ${countBunker}\n` +
            `   ├─ 🔵 Magazzino: ${countUser}\n` +
            `   └─ 🔴 Assenti: ${countAbsent}`);
    };

    // 📦 Carica il manifesto protetto solo quando il caveau non è bloccato in fase di riapertura
    let manifestLoadInFlight = false;
    let manifestReloadRequested = false;
    loadProtectedManifestSafe(() => {
        if (manifestLoadInFlight) {
            // Es. fetch partito a caveau chiuso (403) e sblocco arrivato nel frattempo: si ritenta dopo.
            manifestReloadRequested = true;
            return;
        }
        manifestLoadInFlight = true;
        // 🔄 Esegue una funzione asincrona interna per mantenere intatto l'await sul fetch del manifesto
        (async () => {
            try {
                logToTerminal('info', `📥📜🛒 [ MANIFESTO ] Recupero del file manifesto\n` +
            `   └─ Percorso: ${getDefined_Manifest_Assets}`)
                const res = await fetch(getDefined_Manifest_Assets);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);

                const freezeManifest = (obj) => {
                    Object.getOwnPropertyNames(obj).forEach(name => {
                        const prop = obj[name];
                        if (prop && typeof prop === 'object') freezeManifest(prop);
                    });
                    return Object.freeze(obj);
                };
                manifestCache = freezeManifest(await res.json());

                logToTerminal('success', `✅📜🛒 [ MANIFESTO ] Manifesto caricato correttamente\n` +
            `   ├─ Ente: ${manifestCache.ente}\n` +
            `   └─ Versione: v${manifestCache.version}`)

                totalCombinedCount = new Set([...getDefinedCoreAssets(), ...manifestCache.assets.map(a => a.url)]).size;
                const includeCore = toggleCoreAssets ? toggleCoreAssets.checked : true;
                const grandTotal = includeCore ? totalCombinedCount : (manifestCache?.assets?.length || 0);
                metricTotal.textContent = grandTotal;
                setStatusBadge('⚡🪫 Inattivo', 'badge-init');
                renderStorageTable();

            } catch (err) {
                logToTerminal('error', `❌📜🛒 [ MANIFESTO ] Errore durante il caricamento del manifesto\n` +
            `   ├─ File: ${getDefined_Manifest_Assets}\n` +
            `   └─ Dettaglio: ${err.message}`)
                setStatusBadge('🚨📜🛒 Errore Manifesto', 'badge-error');
            } finally {
                manifestLoadInFlight = false;
                const retry = manifestReloadRequested && !manifestCache;
                manifestReloadRequested = false;
                if (retry) runProtectedManifestLoader();
                else flushPendingSync();
            }
        })();
    });

    btnSync.addEventListener('click', () => {
        if (syncDebounceTimer) {
            clearTimeout(syncDebounceTimer);
            syncDebounceTimer = null;
        }

        syncDebounceTimer = setTimeout(() => {
            syncDebounceTimer = null;
            if (!manifestCache) {
                logToTerminal('error', `❌📜🛒 [ MANIFESTO ] Manifesto risorse non disponibile\n` +
            `   └─ Impossibile avviare la sincronizzazione`)
                return;
            }

            logToTerminal('sync', `🚀📡 [ SYNC ] Avvio sincronizzazione stiva\n` +
            `   └─ Perimetro: Core-File e risorse del manifesto`)
            sdk.initDB(manifestCache?.version, manifestCache, getDefinedCoreAssets());
        }, 666);
    });

    // 🔄 Toggle auto-sync allo sblocco: preferenza in localStorage (panzer_autosync_on_unlock_v1).
    // Markup in index.html (#PA-autosync-on-unlock); qui solo allineamento flag + change handler.
    (() => {
        const input = document.getElementById('PA-autosync-on-unlock');
        if (!input) return;
        input.checked = getAutosyncOnUnlock();
        input.addEventListener('change', () => {
            setAutosyncOnUnlock(input.checked);
            logToTerminal('info', input.checked
                ? `🔄✅ [ PREF ] Auto-sync allo sblocco: ATTIVO`
                : `🔄⏹️ [ PREF ] Auto-sync allo sblocco: DISATTIVO`);
        });
    })();

if (btnPurge) {
    btnPurge.addEventListener('click', async () => {
        if (!confirm('🚨🗑🗄 Confermi la purga totale della stiva e della cache locale?️')) {
            return;
        }

        btnPurge.disabled = true;
        try {
            closeSandbox();
            clearPanzerSessionFlags();
            if (await sdk.purgeVault() === false) btnPurge.disabled = false;
        } catch (err) {
            logToTerminal('error', `❌🗑️ [ PURGA ] Errore durante la purga della stiva\n` +
            `   └─ Dettaglio: ${err.message}`)
            btnPurge.disabled = false;
        }
    });
}

    btnClearLog.addEventListener('click', () => {
        terminalOutput.replaceChildren();

        logToTerminal('info', `🧹🖥️ [ CONSOLE ] Console diagnostica pulita\n` +
            `   └─ Registro a schermo azzerato`)
    });

    btnRefreshStorage.addEventListener('click', () => {
        renderStorageTable();
    });

    cacheFilter.addEventListener('change', () => {
        renderStorageTable();
    });

    storageSearch.addEventListener('input', () => {
        renderStorageTable();
    });

    if (toggleCoreAssets) {
        toggleCoreAssets.addEventListener('change', () => {
            renderStorageTable();
            if (manifestCache) {
                const includeCore = toggleCoreAssets.checked;
                const grandTotal = includeCore ? totalCombinedCount : (manifestCache.assets ? manifestCache.assets.length : 0);
                metricTotal.textContent = grandTotal;
                if (parseInt(metricCompleted.textContent) > grandTotal) {
                    metricCompleted.textContent = grandTotal;
                }
            }
        });
    }

    if (btnRefreshCoreTable) {
        btnRefreshCoreTable.addEventListener('click', () => {
            renderStorageTable();
        });
    }
});

/**
 * 📲 PWA: pulsante di installazione e richiesta di storage persistente.
 * Registrato a livello di modulo per non perdere `beforeinstallprompt`.
 * Nessun effetto sui browser che non supportano queste API.
 */
(() => {
    const btnInstall = document.getElementById('PA-btn-install');
    let installEvent = null;

    const toggle = (show) => {
        if (btnInstall) btnInstall.style.display = show ? '' : 'none';
    };

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        installEvent = event;
        toggle(true);
    });

    btnInstall?.addEventListener('click', async () => {
        if (!installEvent) return;
        const promptEvent = installEvent;
        installEvent = null; // prompt() è utilizzabile una sola volta per evento
        toggle(false);
        try {
            await promptEvent.prompt();
        } catch (err) {
            console.warn('PWA: installazione non avviata', err);
        }
    });

    window.addEventListener('appinstalled', () => {
        installEvent = null;
        toggle(false);
        // Chiave già letta dal controllo Incognito dell'SDK
        try { localStorage.setItem('pwa_app_Isinstall', 'true'); } catch (_) {}
    });

    // 🗄️ Chiede al browser di non sfrattare caveau e cache se lo spazio scarseggia
    document.getElementById('PA-btn-sync')?.addEventListener('click', async () => {
        try {
            if (!navigator.storage?.persist) return;
            if (await navigator.storage.persisted()) return;
            const granted = await navigator.storage.persist();
            console.info(`PWA: storage persistente ${granted ? 'concesso' : 'non concesso'}`);
        } catch (_) {}
    });
})();
