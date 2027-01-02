/**
 * ⚙️🪖🛡️ PanzerSDK - v2.5.0.0
 * 
 * * 👤 Autore: Valentino Aglianó
 * Perito Informatico / Idoneo ASMEL 2025
 * 
 * * 📜 License: EUPL-1.2
 * 🔗 Parity: index_2.html (data-panzer-sdk="SDK_2.js")
 *
 * 📡 v2.5.0.0 — Observability integrata (code download/upload, eventi UI, health report).
 *    Retrocompatibile con v2.4.x: stesse API vault/sync/blocker + layer osservabilità.
 */

/**
 * 🧱 @typedef {Object} BlockerConfig
 * @property {string} [Icons] - 🎨 Icona emoji del modale
 * @property {string} [blockerID] - 🆔 Identificativo DOM del blocker
 * @property {string} [title] - 🏷️ Titolo descrittivo dell'avviso
 * @property {string} [message] - 📄 Messaggio informativo dettagliato
 * @property {string} [buttonText] - 🔘 Testo del pulsante di azione
 * @property {Function} [buttonAction] - ⚡ Callback associata al click del pulsante
 * @property {string} [overlayBg] - 🌑 Colore di sfondo dell'overlay
 * @property {string} [cardBg] - 📦 Colore di sfondo della card modale
 * @property {string} [borderColor] - 🔲 Colore del bordo della card
 * @property {string} [titleColor] - 🎨 Colore del testo del titolo
 * @property {string} [textColor] - ✍️ Colore del testo descrittivo
 * @property {string} [buttonBg] - 🎨 Colore di sfondo del pulsante
 * @property {string} [buttonTextCol] - 🔤 Colore del testo del pulsante
 */

/**
 * ⚙️ @typedef {Object} PanzerSDKOptions
 * @property {string} [swPath] - 🪖 Percorso del Service Worker
 * @property {string} [scope] - 🌐 Scope di registrazione PWA
 * @property {string} [cacheNamePrefix] - 📌 Prefisso parametrico della stiva
 * @property {string[]} [coreAssets] - 📦 Asset critici di base
 * @property {number} [checkTimeout] - ⏱️ Timeout per i controlli ambientali
 * @property {boolean} [autoInit=true] - ⚡ Avvio automatico all'istanziazione
 * @property {BlockerConfig} [incognitoBlocker] - 🕵️ Configurazione avviso incognito
 * @property {BlockerConfig} [cacheWipeBlocker] - 🚨 Configurazione avviso wipe cache
 * @property {BlockerConfig} [purgeSuccessBlocker] - ✅ Configurazione avviso purga volontaria
 * @property {Function} [onProgress] - 📊 Callback di progresso sincronizzazione
 * @property {Function} [onComplete] - 🎉 Callback di completamento sincronizzazione
 * @property {Function} [onError] - ❌ Callback di gestione errori
 * @property {Function} [onSyncStart] - 🚀 Callback avvio sincronizzazione
 * @property {Function} [onSyncRetry] - 🔄 Callback tentativi di risincronizzazione
 * @property {Function} [onPurgeComplete] - 🗑️ Callback completamento purga
 * @property {Function} [onLogMessage] - 🪵 Callback di telemetria e log
 * @property {Function} [onOnline] - 🌐 Callback ripristino rete
 * @property {Function} [onOffline] - 📴 Callback assenza rete
 * @property {Function} [onPromptPin] - 🔏 Callback richiesta PIN per sblocco o setup
 * @property {number} [lockIdleMs] - ⏱️ Inattività prima del blocco del caveau, in ms (default 10 min, clamp 1-10 min)
 * @property {number} [backgroundLockMs] - ⏱️ Permanenza in background prima del blocco, in ms (default 60 s, clamp 1-60 s)
 * @property {Function} [onVaultLocked] - 🔒 Callback a caveau bloccato (manuale, inattività o scadenza chiave nel SW)
 * @property {boolean} [enableObservability=true] - 📡 Attiva il layer di osservabilità (code download/upload, eventi, health)
 * @property {number} [obsStatusTimeoutMs=2500] - ⏱️ Timeout richieste status al SW (osservabilità)
 * @property {number} [obsProgressThrottleMs=120] - 🎚️ Throttle eventi sync:progress verso la UI
 */
 
/**
 * 🪖 PANZER SDK - SECURE VAULT & SESSION MANAGER ( v1.2.3 )
 * Gestisce la sicurezza di livello government-grade della stiva:
 * - Timer di inattività dell'interfaccia (default 10 min, configurabile 1-10 min) con blocco del caveau.
 * - La durata della chiave di sessione è decisa solo dal Service Worker (fissa, non rinnovabile).
 * - Key Wrapping tramite IPC e bonifica attiva della memoria.
 * - Bridge di comunicazione asincrono con il Service Worker.
 */
/**
 * 🛡️ Verifica lato client/SDK la non banalità di un nuovo PIN / passphrase (16-32 caratteri)
 * senza trattenere riferimenti non necessari.
 * @param {string} pinStr
 * @returns {string|null} Messaggio di errore se banale/non valido, oppure null se valido.
 */
const validateNonTrivialPinString = (pinStr) => {
    if (typeof pinStr !== 'string' || pinStr.length < 16 || pinStr.length > 32) {
        return 'PIN non valido: deve essere compreso tra 16 e 32 caratteri.';
    }

    const chars = Array.from(pinStr);
    const lower = pinStr.toLowerCase();

    const uniqueChars = new Set(chars);
    if (uniqueChars.size < 6) {
        return 'PIN troppo banale: usa almeno 6 caratteri differenti.';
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
        return 'PIN troppo prevedibile: aumenta la varietà dei caratteri.';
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
        return 'PIN troppo banale: evita sequenze continue o invertite.';
    }

    for (let patLen = 1; patLen <= Math.floor(chars.length / 2); patLen++) {
        const unit = chars.slice(0, patLen).join("");
        const repeated = unit.repeat(Math.ceil(chars.length / patLen)).slice(0, chars.length);
        if (repeated === pinStr) {
            return 'PIN troppo banale: evita blocchi o sequenze ripetute.';
        }
    }
    for (let blockLen = 3; blockLen <= 8; blockLen++) {
        for (let i = 0; i <= chars.length - (blockLen * 2); i++) {
            const b1 = chars.slice(i, i + blockLen).join("");
            const b2 = chars.slice(i + blockLen, i + (blockLen * 2)).join("");
            if (b1 === b2) {
                return 'PIN troppo banale: evita ripetizioni di blocchi.';
            }
        }
    }

    const weakTokens = [
        "password", "passphrase", "admin", "administrator", "root", "qwerty",
        "azerty", "qwertz", "letmein", "welcome", "changeme", "default",
        "secret", "vault", "caveau", "panzer", "bunker", "1234567890",
        "0987654321", "abcdefgh", "zyxwvuts", "iloveyou", "monkey", "dragon"
    ];
    const compact = lower.replace(/[^a-z0-9]/g, "");
    for (let i = 0; i < weakTokens.length; i++) {
        const token = weakTokens[i];
        if (lower.includes(token) || compact.includes(token)) {
            return 'PIN troppo banale: evita parole o sequenze comuni.';
        }
    }

    return null;
};

export class PanzerVaultManager {
    /**
     * 🏗️ Inizializza il gestore della sessione e dei timer di sicurezza del Vault.
     * @param {Function} [onLockCallback] - 🔒 Callback eseguita quando il caveau viene bloccato (es. svuotamento RAM/sandbox).
     * @param {Function} [onPromptPinCallback] - 🔏 Callback eseguita per richiedere l'apertura del modale PIN (es. blocco per inattività).
     * @param {Object} [options] - ⚙️ Opzioni del gestore.
     * @param {number} [options.lockIdleMs] - ⏱️ Inattività prima del blocco, in ms (default e massimo 10 min, minimo 1 min).
     */
    constructor(onLockCallback, onPromptPinCallback, options = {}) {
        /** @private @type {number|null} */
        this.inactivityTimer = null;

        // ⏱️ Inattività prima del blocco: min 1 min, max dinamico dal Caveau (fallback 10 min).
        this.MIN_IDLE_MS = 1 * 60 * 1000;
        this.MAX_IDLE_MS = 10 * 60 * 1000;
        this._requestedIdleMs = Number(options && options.lockIdleMs);

        /** @private @type {number} Limite di inattività (ms) */
        this.INACTIVITY_LIMIT_MS = this._clampIdleToVaultMax(this._requestedIdleMs);

        // ⏱️ Blocco automatico in background (scheda/PWA non in primo piano): min 1 s, max e default 60 s.
        const bgRaw = options.backgroundLockMs;
        const bgMs = (typeof bgRaw === 'number' && Number.isFinite(bgRaw)) ? bgRaw : 60 * 1000;
        this.BACKGROUND_LOCK_MS = Math.min(Math.max(bgMs, 1000), 60 * 1000);
        /** @private @type {number} Scadenza assoluta della chiave nel SW (0 = ignota o caveau chiuso) */
        this._sessionDeadline = 0;
        this._backgroundTimer = null;
        this.sdk = options.sdk || null;
        this._hiddenAt = null;
        
        /** @private @type {number} Timestamp dell'ultimo rientro in primo piano gestito */
        this._lastResumeHandledAt = 0;
        
        // 🔒 Flag attivo quando la sessione viene chiusa/bloccata in background o su riapertura
        this._lockedWhileHidden = false;
        // 👁️ True solo dopo che questa istanza di pagina è realmente passata in background (visibilityState === 'hidden')
        this._wentHiddenInSession = false;
        // 🕒 Timestamp dell'ultima uscita in background, per distinguere uno sblocco già avvenuto al rientro
        this._lastHiddenAt = 0;
        // 🛡️ Guardia anti-concorrenza e single-flight per evitare doppi modali PIN/Passkey simultanei
        this._isUnlockPromptActive = false;
        this._lastUnlockCompletedAt = 0;
        // 🤫 True dopo un blocco avvenuto in background: al rientro si mostra solo la richiesta PIN
        this._silentLock = false;
        /** @private Generazione dei blocchi: invalida le risposte di stato arrivate in ritardo */
        this._lockEpoch = 0;
        /** @private Generazione degli sblocchi: scarta eco VAULT_LOCKED / resume arrivati dopo un unlock riuscito */
        this._unlockEpoch = 0;
        /** @private Finestra di grazia (ms) in cui un VAULT_LOCKED o resume non può ribloccare dopo unlock */
        this._UNLOCK_GRACE_MS = 3000;
        this._lastFullLockAt = 0;
        this._activeUnlockPromise = null;
        // 📝 Log accodato da mostrare solo alla riapertura della scheda
        this._pendingReopenLog = null;

        // 🗂️ Chiavi persistenti leggere (solo timestamp e flag di stato, mai chiavi o dati sensibili)
        this._storageKeys = {
            hiddenAt: 'panzer_hidden_at_v1',
            lockedState: 'panzer_vault_locked_v1',
            lastActivity: 'panzer_last_activity_v1'
        };

        /** @private @type {number} Timestamp dell'ultima attività utente */
        this._lastActivity = this._readStoredActivity() || Date.now();

        /** @private @type {Function|undefined} */
        this.onLockCallback = onLockCallback;

        /** @private @type {Function|undefined} */
        this.onPromptPinCallback = onPromptPinCallback;

        /** @private @type {boolean} Flag di sicurezza per mettere in pausa il watchdog durante il cambio PIN */
        this._isChangingPin = false;

        this._initListeners();
    }

    /**
     * 🎚️ Applica il clamp tra MIN_IDLE_MS (1 min) e il massimo esposto dal Caveau.
     * @param {number} reqMs
     * @returns {number}
     * @private
     */
    _clampIdleToVaultMax(reqMs) {
        const cap = (typeof this.MAX_IDLE_MS === 'number' && Number.isFinite(this.MAX_IDLE_MS) && this.MAX_IDLE_MS >= this.MIN_IDLE_MS)
            ? this.MAX_IDLE_MS
            : (10 * 60 * 1000);
        const num = Number(reqMs);
        if (!Number.isFinite(num) || num <= 0) {
            return cap;
        }
        return Math.min(Math.max(num, this.MIN_IDLE_MS), cap);
    }

    /**
     * ⏱️ Restituisce il limite massimo di inattività/TTL attualmente noto dal Caveau (ms).
     * @returns {number}
     */
    getMaxIdleMs() {
        return this._clampIdleToVaultMax(this.MAX_IDLE_MS);
    }

    /**
     * 🔄 Aggiorna il limite massimo consentito dal Caveau (es. da VAULT_STATUS_RESULT).
     * @param {number|null|undefined} vaultMaxMs
     * @returns {number} Nuovo limite effettivo applicato (ms)
     */
    syncMaxIdleFromVault(vaultMaxMs) {
        const num = Number(vaultMaxMs);
        if (Number.isFinite(num) && num >= this.MIN_IDLE_MS) {
            this.MAX_IDLE_MS = num;
        }
        const previous = this.INACTIVITY_LIMIT_MS;
        this.INACTIVITY_LIMIT_MS = this._clampIdleToVaultMax(this._requestedIdleMs);
        // 🔁 Se il limite cambia, riallinea subito il timer già in corso.
        if (this.inactivityTimer && previous !== this.INACTIVITY_LIMIT_MS) {
            clearTimeout(this.inactivityTimer);
            const left = Math.max(0, this._lastActivity + this.INACTIVITY_LIMIT_MS - Date.now());
            this.inactivityTimer = setTimeout(() => this._lockForInactivity(), left);
        }
        return this.INACTIVITY_LIMIT_MS;
    }

    /**
     * ⏳ Tempo residuo prima del blocco per inattività e prima della scadenza TTL della chiave.
     * @returns {{idleMs: number, ttlMs: number|null}} ttlMs è null se il TTL residuo non è noto.
     */
    getRemainingTimes() {
        const now = Date.now();
        const lastAct = Math.max(this._readStoredActivity() || 0, this._lastActivity);
        return {
            idleMs: Math.max(0, lastAct + this.INACTIVITY_LIMIT_MS - now),
            ttlMs: this._sessionDeadline ? Math.max(0, this._sessionDeadline - now) : null
        };
    }

    /** @private */
    _readStoredActivity() {
        try {
            const raw = localStorage.getItem(this._storageKeys.lastActivity);
            const num = Number(raw);
            return Number.isFinite(num) && num > 0 ? num : null;
        } catch (_) {
            return null;
        }
    }

    /** @private */
    _writeStoredActivity(ts) {
        try {
            localStorage.setItem(this._storageKeys.lastActivity, String(ts));
        } catch (_) {}
    }

    /** @private */
    _readHiddenAt() {
        try {
            const raw = localStorage.getItem(this._storageKeys.hiddenAt);
            const num = Number(raw);
            return Number.isFinite(num) && num > 0 ? num : null;
        } catch (_) {
            return null;
        }
    }

    /** @private */
    _writeHiddenAt(ts) {
        if (this._purged) return;
        try {
            if (ts && Number.isFinite(ts)) {
                localStorage.setItem(this._storageKeys.hiddenAt, String(ts));
            } else {
                localStorage.removeItem(this._storageKeys.hiddenAt);
            }
        } catch (_) {}
    }

    /** @private */
    _setPersistedLockFlag(locked) {
        if (this._purged) return;
        try {
            if (locked) {
                localStorage.setItem(this._storageKeys.lockedState, '1');
            } else {
                localStorage.removeItem(this._storageKeys.lockedState);
            }
        } catch (_) {}
    }

    /** @private */
    _hasPersistedLockFlag() {
        try {
            return localStorage.getItem(this._storageKeys.lockedState) === '1';
        } catch (_) {
            return false;
        }
    }

    /**
     * ⚙️👇 Centralizza il controllo al rientro in primo piano (desktop e mobile),
     * evitando esecuzioni duplicate quando più eventi scattano ravvicinati.
     * @param {string} [source='unknown']
     * @private
     */
    _handleForegroundResume(source = 'unknown') {
        if (this._isChangingPin) return;
        if (document.visibilityState && document.visibilityState !== 'visible') return;

        const now = Date.now();
        // 🪟 Debounce più ampio: su mobile visibility+pageshow+focus arrivano a cascata.
        // Evita doppio handleVisibilityResume → doppio modale PIN.
        if (typeof this._lastResumeHandledAt === 'number' && (now - this._lastResumeHandledAt < 800)) {
            return;
        }
        this._lastResumeHandledAt = now;

        clearTimeout(this._backgroundTimer);
        this._backgroundTimer = null;

        const hiddenStart = this._readHiddenAt() || this._hiddenAt;
        const elapsedHidden = hiddenStart ? (now - hiddenStart) : 0;
        if (hiddenStart && hiddenStart > this._lastHiddenAt) {
            this._lastHiddenAt = hiddenStart;
        }
        this._hiddenAt = null;
        this._writeHiddenAt(null);

        if (elapsedHidden >= this.BACKGROUND_LOCK_MS) {
            this._lockedWhileHidden = true;
            this._setPersistedLockFlag(true);
            this._pendingReopenLog = `🔒🛡🧹️ SDK: Caveau chiuso in background (>=${this.BACKGROUND_LOCK_MS / 1000}s), visore disattivato e RAM bonificata.`;
            this._lockForBackground();
            this.handleVisibilityResume();
            return;
        }

        if (this._wentHiddenInSession && (this._lockedWhileHidden || this._hasPersistedLockFlag())) {
            this._lockedWhileHidden = true;
            this.handleVisibilityResume();
            return;
        }

        const lastAct = this._readStoredActivity() || this._lastActivity;
        if (now - lastAct >= this.INACTIVITY_LIMIT_MS) {
            this._lockForInactivity();
        }
    }

    /**
     * ⚙️ Inizializza i listener globali per il rilevamento dell'attività utente,
     * la permanenza in background (1 minuto, anche con timer congelati su mobile)
     * e i messaggi del Service Worker.
     * @private
     */
    _initListeners() {
        // 🏷️ Segna la sessione attiva della scheda: resta durante il refresh, sparisce alla chiusura scheda/PWA
        try {
            sessionStorage.setItem('panzer_tab_session_v1', '1');
        } catch (_) {}

        // 🔎 Se era stato impostato un blocco persistente prima di chiudere/ricaricare la scheda,
        // verifica subito all'avvio se il tempo in background (>60s) era già scaduto e blocca il SW.
        const persistedHiddenAt = this._readHiddenAt();
        if (persistedHiddenAt && (Date.now() - persistedHiddenAt >= this.BACKGROUND_LOCK_MS)) {
            this._lastHiddenAt = persistedHiddenAt;
            this._setPersistedLockFlag(true);
            this._writeHiddenAt(null);
            this._silentLock = true;
            queueMicrotask(() => this.lockSession());
        }

        // 🖱️ Resetta il timer di inattività su interazioni dirette dell'utente
        ['mousemove', 'keydown', 'touchstart', 'click', 'scroll'].forEach(evt => {
            window.addEventListener(evt, () => this.resetInactivityTimer(), { passive: true });
        });
        this.resetInactivityTimer();

        // 👀 Gestisce uscita in background (timer 1 minuto + timestamp persistente per Chrome mobile)
        // e rientro in primo piano tramite visibilitychange, pageshow e focus
        document.addEventListener('visibilitychange', () => {
            if (this._isChangingPin) return;

            if (document.visibilityState === 'hidden') {
                this._wentHiddenInSession = true;
                const now = Date.now();
                this._hiddenAt = now;
                this._lastHiddenAt = now;
                this._writeHiddenAt(now);

                clearTimeout(this._backgroundTimer);
                this._backgroundTimer = setTimeout(() => {
                    this._lockForBackground();
                }, this.BACKGROUND_LOCK_MS);
            } else if (document.visibilityState === 'visible') {
                this._handleForegroundResume('visibilitychange');
            }
        });

        window.addEventListener('pageshow', (event) => {
            if (event.persisted || document.visibilityState === 'visible') {
                this._handleForegroundResume('pageshow');
            }
        });

        window.addEventListener('focus', () => {
            this._handleForegroundResume('focus');
        });

        // 📩 Ascolta gli eventi di blocco inviati dal Service Worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', (event) => {
                if (!event.data) return;
                if (event.data.type === 'VAULT_LOCKED') {
                    // 🛡️ Eco di un LOCK precedente allo sblocco appena completato: non ribloccare UI/sessione.
                    if (this._isWithinUnlockGrace && this._isWithinUnlockGrace()) {
                        return;
                    }
                    this._lockEpoch++;
                    this._sessionDeadline = 0;
                    this._isUnlockPromptActive = false;
                    // 🧹🛡️ Durante purga volontaria o wipe confermato non notificare come blocco standard del caveau
                    if (this.sdk && (this.sdk._isPurging || this.sdk._wipeConfirmed)) return;
                    // 🤫 Blocco già gestito in background/nascosto: l'eco SW non deve riaprire "Caveau Chiuso".
                    // Al rientro resta solo la richiesta PIN/Passkey, senza il modale informativo.
                    if (this._silentLock || this._lockedWhileHidden) {
                        return;
                    }
                    // 🙈 Se la scheda è nascosta quando arriva VAULT_LOCKED (TTL/SW), tratta come blocco
                    // in background: niente "Caveau Chiuso", al rientro solo PIN/Passkey.
                    const isHidden = !!document.visibilityState && document.visibilityState !== 'visible';
                    if (isHidden) {
                        this._silentLock = true;
                        this._lockedWhileHidden = true;
                        this._wentHiddenInSession = true;
                        this._setPersistedLockFlag(true);
                        if (this.onLockCallback) this.onLockCallback('background_timeout');
                        return;
                    }
                    if (this.onLockCallback) this.onLockCallback(event.data.reason || 'sw_locked');
                }
            });
        }
    }

    /**
     * ⏱️ Azzera e riavvia il timer di inattività (durata scelta dall'ente, 1-10 min).
     * Metodo pubblico: l'app lo richiama anche per l'attività rilevata nel visore isolato.
     */
    resetInactivityTimer() {
        if (this._purged) return;
        const now = Date.now();
        if (this.inactivityTimer && now - this._lastActivity < 1000) return; // throttle 1 s
        // 🧊 Timer congelati (sospensione del dispositivo): un tocco tardivo non può resuscitare una sessione scaduta.
        if (this.inactivityTimer && now - Math.max(this._readStoredActivity() || 0, this._lastActivity) >= this.INACTIVITY_LIMIT_MS) {
            this._lockForInactivity();
            return;
        }
        this._lastActivity = now;
        this._writeStoredActivity(now);
        clearTimeout(this.inactivityTimer);
        this.inactivityTimer = setTimeout(() => this._lockForInactivity(), this.INACTIVITY_LIMIT_MS);
    }

    /**
     * 🔒📱💻 Blocca il caveau quando l'app resta in background (cambio scheda o browser in background).
     * Accoda il log da mostrare alla riapertura e azzera la chiave di sessione nel Service Worker.
     * @private
     */
    async _lockForBackground() {
        clearTimeout(this._backgroundTimer);
        this._backgroundTimer = null;
        clearTimeout(this.inactivityTimer);
        this.inactivityTimer = null;
        // ⚠️ NON azzerare hiddenAt qui: serve al rientro per misurare i ≥60s.
        // Viene azzerato in _handleForegroundResume / handleVisibilityResume.

        if (this._isChangingPin) return;

        // 📝 Accoda il log per la riapertura e marca la sessione se è stata chiusa a scheda nascosta.
        this._silentLock = true;
        this._lockedWhileHidden = true;
        this._wentHiddenInSession = true;
        this._setPersistedLockFlag(true);
        if (!this._pendingReopenLog) {
            this._pendingReopenLog = '🔒🛡🧹️ SDK: Caveau chiuso in background, visore disattivato e RAM bonificata.';
        }
        if (typeof this.onLogMessage === 'function') {
            this.onLogMessage('warn', `🔒🛡️ SDK: Caveau chiuso per permanenza in background (${this.BACKGROUND_LOCK_MS / 1000}s).`);
        }

        // 🛑 Blocca la sessione nel Service Worker e notifica l'interfaccia.
        this._lockEpoch++;
        this._lastUnlockCompletedAt = 0;
        this._sessionDeadline = 0;
        this.lockSession();
        if (this.onLockCallback) {
            this.onLockCallback('background_timeout');
        }
    }

    /**
     * 🔍 Verifica presso il Service Worker se il caveau è già sbloccato prima di aprire il modale PIN.
     * Ricicla `checkStatus()` per evitare richieste duplicate offline o al rientro.
     * @param {string} mode - Modalità ('unlock' o 'setup')
     * @param {string} message - Messaggio da mostrare se il caveau risulta effettivamente bloccato
     * @param {Function|null} [customPromptFn=null] - Callback opzionale alternativa a `this.onPromptPinCallback`
     * @returns {Promise<boolean>} True se il caveau era già sbloccato (modale saltato), false altrimenti.
     * @private
     */
    async _promptUnlockIfLocked(mode, message, customPromptFn = null) {
        if (mode === 'unlock') {
            // 🛡️ Se un prompt di sblocco è già attivo, evita una seconda apertura concorrente
            if (this._isUnlockPromptActive) {
                return true;
            }

            const status = await new Promise((resolve) => {
                if (!('serviceWorker' in navigator)) {
                    resolve({ configured: false, unlocked: false });
                    return;
                }
                this.checkStatus((res) => resolve(res || { configured: false, unlocked: false }));
            });

            if (status && status.unlocked) {
                this._lockedWhileHidden = false;
                this._setPersistedLockFlag(false);
                this._writeHiddenAt(null);
                this.resetInactivityTimer();
                return true;
            }
        }

        const promptFn = typeof customPromptFn === 'function' ? customPromptFn : this.onPromptPinCallback;
        if (typeof promptFn === 'function') {
            this._isUnlockPromptActive = true;
            try {
                await promptFn(mode, message);
            } finally {
                this._isUnlockPromptActive = false;
            }
        }
        return false;
    }

    /**
     * 🔓✅ Commit atomico lato client dopo sblocco riuscito (PIN / PRF / changePin / restore).
     * Azzerare i flag di silent/background lock evita race con resume e VAULT_LOCKED in ritardo.
     * @private
     */
    _commitClientUnlockSuccess() {
        this._unlockEpoch++;
        this._lockedWhileHidden = false;
        this._silentLock = false;
        this._isUnlockPromptActive = false;
        this._setPersistedLockFlag(false);
        this._writeHiddenAt(null);
        this._hiddenAt = null;
        this._pendingReopenLog = null;
        this._lastFullLockAt = 0;
        this._lastUnlockCompletedAt = Date.now();
        clearTimeout(this.inactivityTimer);
        this.inactivityTimer = null;
        this.resetInactivityTimer();
    }

    /**
     * 🔓 API pubblica: riallinea i flag client dopo conferma SW unlocked (app bootstrap / restore).
     * Idempotente e sicuro da chiamare più volte.
     */
    acknowledgeUnlocked() {
        this._commitClientUnlockSuccess();
    }

    /**
     * ⏱️ True se lo sblocco è appena avvenuto (grace window anti-eco).
     * @returns {boolean}
     * @private
     */
    _isWithinUnlockGrace() {
        const last = Number(this._lastUnlockCompletedAt) || 0;
        if (!last) return false;
        return (Date.now() - last) < (this._UNLOCK_GRACE_MS || 3000);
    }

    /**
     * 👁️🔓 Gestisce il rientro in primo piano dopo una chiusura avvenuta a scheda nascosta
     * o su riapertura con stato di blocco persistente (>60s in background).
     * @returns {boolean} True se era stata chiusa mentre era nascosta o bloccata.
     */
    handleVisibilityResume() {
        const wasLocked = this._lockedWhileHidden || this._hasPersistedLockFlag() || this._silentLock;
        if (!wasLocked) {
            return false;
        }
        const logMsg = this._pendingReopenLog || '🛡🧹️ SDK: Sessione terminata e RAM bonificata.';
        // 🤫 Resta in silent fino allo sblocco riuscito: niente "Caveau Chiuso" informativo.
        this._silentLock = true;
        this._lockedWhileHidden = true;
        this._pendingReopenLog = null;
        this._writeHiddenAt(null);
        this._hiddenAt = null;
        // 🪵🔇 Anti-duplicato log: visibilitychange, pageshow e focus possono invocare il rientro in rapida sequenza.
        const nowTs = Date.now();
        const logAlreadyEmitted = (nowTs - (this._lastResumeLogAt || 0)) < 2000;
        if (!logAlreadyEmitted) this._lastResumeLogAt = nowTs;

        // 🛡️ Se lo sblocco è già avvenuto DOPO l'ultima messa in background (es. da altro handler),
        // non ribloccare il caveau ed evita il doppio modale PIN/Passkey.
        // Inclusa grace window: evita race in cui un resume in coda arriva subito dopo PIN/PRF ok.
        if (
            this._isWithinUnlockGrace() ||
            (this._lastUnlockCompletedAt > 0 && this._lastUnlockCompletedAt >= this._lastHiddenAt)
        ) {
            this._lockedWhileHidden = false;
            this._silentLock = false;
            this._setPersistedLockFlag(false);
            this._writeHiddenAt(null);
            this._hiddenAt = null;
            this.resetInactivityTimer();
            return false;
        }

        // 🔏 PIN già in corso o appena mostrato: NON richiamare lockSession (evita race che
        // riscrive LOCK_VAULT dopo uno sblocco riuscito → secondo PIN).
        if (this._isUnlockPromptActive) {
            return true;
        }
        const pinCooldownMs = 2500;
        if (this._lastBgPinPromptAt && (nowTs - this._lastBgPinPromptAt) < pinCooldownMs) {
            return true;
        }

        // 🔒 Prima (e unica) chiusura forzata al rientro da background.
        this.lockSession();

        if (!logAlreadyEmitted && this.sdk && typeof this.sdk.onLogMessage === 'function') {
            this.sdk.onLogMessage('warn', logMsg);
        }

        this._lastBgPinPromptAt = nowTs;
        // ⚠️ NON impostare qui _isUnlockPromptActive: lo gestisce _promptUnlockIfLocked(),
        // che altrimenti si crede già attivo ed esce senza mostrare il PIN.
        if (typeof this.onPromptPinCallback === 'function') {
            this.onPromptPinCallback('unlock', '🔒 Sessione terminata in background. Inserisci il PIN o usa Passkey:');
        }
        return true;
    }

    /**
     * 🔒 Blocca il caveau per inattività.
     * - Scheda visibile: solo chiusura chiave + avviso informativo "Caveau Chiuso" (continua a leggere / sblocca).
     * - Scheda nascosta: blocco silenzioso; al rientro solo PIN/Passkey.
     * @private
     */
    _lockForInactivity() {
        // 🪟 L'attività in un'altra scheda della stessa app mantiene viva la sessione condivisa.
        const lastAct = Math.max(this._readStoredActivity() || 0, this._lastActivity);
        const left = lastAct + this.INACTIVITY_LIMIT_MS - Date.now();
        if (left > 500) {
            clearTimeout(this.inactivityTimer);
            this.inactivityTimer = setTimeout(() => this._lockForInactivity(), left);
            return;
        }
        const mins = Math.round(this.INACTIVITY_LIMIT_MS / 60000);
        const hidden = !!document.visibilityState && document.visibilityState !== 'visible';
        if (hidden) {
            this.lockAll(
                'inactivity_hidden',
                `🔒 Caveau chiuso per inattività (${mins} min). Sessione e visore terminati: inserisci il PIN o usa Passkey:`
            );
            return;
        }
        // 🔔 In primo piano: scadenza sessione informativa (niente PIN forzato, niente silent-lock).
        this._lockForSessionExpiry(
            'session_expired',
            `🔒 Caveau chiuso per inattività (${mins} min). Puoi continuare a leggere o sbloccare la sessione.`
        );
    }

    /**
     * 🔔 Scadenza sessione a scheda visibile (inattività/TTL): rimuove la chiave dal SW e notifica l'UI
     * per l'avviso informativo "Caveau Chiuso". Non forza il modale PIN e non marca silent-lock.
     * @param {string} [reason='session_expired']
     * @param {string} [message]
     * @private
     */
    _lockForSessionExpiry(reason = 'session_expired', message = '🔒 Sessione scaduta. Puoi continuare a leggere o sbloccare il caveau.') {
        const now = Date.now();
        if (now - this._lastFullLockAt < 1500) return;
        this._lastFullLockAt = now;
        this._lockEpoch++;
        this._lastUnlockCompletedAt = 0; // un blocco reale annulla la grazia post-sblocco
        this._sessionDeadline = 0;
        // 🔕 Non silent: l'app può mostrare "Caveau Chiuso" (informativo).
        this._silentLock = false;
        this._lockedWhileHidden = false;
        clearTimeout(this.inactivityTimer);
        this.inactivityTimer = null;
        this._setPersistedLockFlag(true);
        this.lockSession();
        if (this.sdk && typeof this.sdk.onLogMessage === 'function') {
            this.sdk.onLogMessage('warn', `🔒 SDK: Sessione scaduta in primo piano (${reason}).`);
        }
        if (this.onLockCallback) this.onLockCallback(reason, message);
        // 🔏 Nessun prompt PIN automatico: l'utente sceglie da "Caveau Chiuso" o alla prossima risorsa protetta.
    }

    /**
     * 🔒🧹 Blocco totale: chiave rimossa dal SW, visore e RAM bonificati dall'app, nuova richiesta PIN/Passkey.
     * A scheda nascosta la richiesta viene rimandata al rientro.
     * @param {string} [reason='manual'] - 'manual' | 'inactivity' | 'inactivity_hidden' | 'background_timeout'
     * @param {string} [message] - Testo mostrato nel modale PIN
     */
    lockAll(reason = 'manual', message = '🔒 Sessione terminata. Inserisci il PIN o usa Passkey:') {
        const now = Date.now();
        if (now - this._lastFullLockAt < 1500) return; // evita doppi blocchi ravvicinati
        this._lastFullLockAt = now;
        this._lockEpoch++;
        this._lastUnlockCompletedAt = 0; // un blocco reale annulla la grazia post-sblocco
        this._sessionDeadline = 0;
        this._silentLock = true;
        clearTimeout(this.inactivityTimer);
        this.inactivityTimer = null;
        this._setPersistedLockFlag(true);
        this.lockSession();

        const hidden = !!document.visibilityState && document.visibilityState !== 'visible';
        if (hidden) {
            this._wentHiddenInSession = true;
            this._lockedWhileHidden = true;
            this._pendingReopenLog = this._pendingReopenLog || '🔒⏱️🧹 SDK: Caveau chiuso a scheda nascosta, visore e RAM bonificati.';
        } else if (this.sdk && typeof this.sdk.onLogMessage === 'function') {
            this.sdk.onLogMessage('warn', `🔒🧹 SDK: Caveau chiuso (${reason}) — visore e RAM bonificati.`);
        }
        if (this.onLockCallback) this.onLockCallback(reason);
        // 🔏 PIN automatico a scheda visibile (manuale, inattività visore, tetto max, ecc.).
        // Background / scheda nascosta: PIN solo al rientro (handleVisibilityResume).
        // Nota: la scadenza sessione in primo piano usa _lockForSessionExpiry (niente PIN forzato).
        if (!hidden && typeof this.onPromptPinCallback === 'function') {
            this.onPromptPinCallback('unlock', message);
        }
    }

    /**
     * 🔒 Invia il comando di blocco al Service Worker per rimuovere la Master Key dalla RAM.
     * @private
     */
    lockSession() {
        const container = navigator.serviceWorker;
        if (!container) return;
        if (container.controller) {
            container.controller.postMessage({ type: 'LOCK_VAULT' });
        } else if (container.ready) {
            // 🛡️ Pagina non ancora controllata (es. ricarica forzata): il blocco raggiunge comunque il SW attivo.
            container.ready.then(reg => reg.active && reg.active.postMessage({ type: 'LOCK_VAULT' })).catch(() => {});
        }
    }

    /**
     * 🔎 Verifica lo stato di configurazione e sblocco del caveau presso il Service Worker.
     * Attende attivamente che il controller sia attivo (fondamentale al 1° avvio).
     * @param {Function} callback - 📞 Callback di risposta che riceve lo stato ({ configured: boolean, unlocked: boolean }).
     */
    async checkStatus(callback, timeoutMs = 2000) {
        if (!('serviceWorker' in navigator)) return;

        await navigator.serviceWorker.ready;

        if (!navigator.serviceWorker.controller) {
            await new Promise((resolve) => {
                const onCtrlChange = () => {
                    navigator.serviceWorker.removeEventListener('controllerchange', onCtrlChange);
                    resolve();
                };
                navigator.serviceWorker.addEventListener('controllerchange', onCtrlChange);
                setTimeout(resolve, 1500); // Fallback di sicurezza
            });
        }

        if (!navigator.serviceWorker.controller) {
            callback({ configured: false, unlocked: false });
            return;
        }

        const epoch = this._lockEpoch;
        const unlockEpoch = this._unlockEpoch;
        const requestId = crypto.randomUUID();
const effectiveTimeout = (typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0) ? timeoutMs : 2000;

        let resolved = false;
        const timeoutId = setTimeout(() => {
            if (!resolved) {
                resolved = true;
                navigator.serviceWorker.removeEventListener('message', listener);
                callback({ configured: false, unlocked: false, timedOut: true });
            }
        }, effectiveTimeout);

        const listener = (e) => {
            if (e.data?.type === 'VAULT_STATUS_RESULT' && e.data.requestId === requestId) {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    navigator.serviceWorker.removeEventListener('message', listener);
                    const reportedMax = e.data.maxVaultIdleMs ?? e.data.sessionTtlMs;
                    if (typeof reportedMax === 'number' && Number.isFinite(reportedMax) && reportedMax >= this.MIN_IDLE_MS) {
                        this.syncMaxIdleFromVault(reportedMax);
                    }
                    // 🛡️ "Chiuso" richiesto prima di uno sblocco riuscito: dato superato, stato ignoto.
                    if (unlockEpoch !== this._unlockEpoch && epoch === this._lockEpoch && !e.data.unlocked) {
                        callback({ configured: false, unlocked: false, timedOut: true });
                        return;
                    }
                    // 🛡️ Una risposta richiesta prima di un blocco non può più dichiarare il caveau aperto.
                    const stale = epoch !== this._lockEpoch;
                    const data = stale ? { ...e.data, unlocked: false, remainingMs: null } : e.data;
                    this._sessionDeadline = (data.unlocked && typeof data.remainingMs === 'number')
                        ? Date.now() + data.remainingMs
                        : 0;
                    if (data.unlocked) this._silentLock = false;
                    callback(data);
                }
            }
        };

        navigator.serviceWorker.addEventListener('message', listener);
        navigator.serviceWorker.controller.postMessage({ type: 'CHECK_VAULT_STATUS', requestId });
        
    }

    /**
     * 🛡️ @private Metodo centralizzato di Sanity Check e bonifica IndexedDB/Cache.
     * @returns {Promise<boolean>} - True se la stiva è integra, false se è stata pialata.
     */
    async _verifyVaultIntegrity() {
        const dbExists = await new Promise((res) => {
            const req = indexedDB.open("PWA_Vault", 1);
            req.onupgradeneeded = () => req.transaction.abort();
            req.onsuccess = () => {
                const db = req.result;
                let hasStore = db.objectStoreNames.contains("keys");
                db.close();
                res(hasStore);
            };
            req.onerror = () => res(false);
        });

        if (!dbExists) {
            sessionStorage.removeItem('panzer_active_session');
            localStorage.removeItem('panzer_has_ever_synced');
            localStorage.removeItem('panzer_vault_synced');
            this._setPersistedLockFlag(false);
            this._writeHiddenAt(null);
            try {
                const keys = await caches.keys();
                await Promise.all(keys.map(key => caches.delete(key)));
            } catch (e) {}
            return false;
        }
        return true;
    }

    /**
     * 🔏 Invia il PIN inserito dall'utente convertendolo in buffer binario protetto (zero-copy transfer).
     * Attende attivamente che il controller sia pronto prima di inviare il postMessage.
     * @param {string} pinString - 🔑 Stringa in chiaro del PIN digitato dall'operatore.
     * @param {string} [mode='setup'] - ⚙️ Modalità operativa ('setup' o 'unlock').
     * @param {Function} callback - 📞 Callback di risposta con il risultato dell'operazione.
     */
    async submitPin(pinString, mode = 'setup', callback) {
        const safeCallback = typeof callback === 'function' ? callback : () => {};
        const normalizedMode = mode === 'unlock' ? 'unlock' : 'setup';

        if (typeof pinString !== 'string' || pinString.length < 16 || pinString.length > 32) {
            safeCallback({ success: false, error: 'PIN non valido: deve essere compreso tra 16 e 32 caratteri.' });
            return;
        }
        if (normalizedMode === 'setup') {
            const strengthErr = validateNonTrivialPinString(pinString);
            if (strengthErr) {
                safeCallback({ success: false, error: strengthErr });
                return;
            }
        }

        if (normalizedMode === 'unlock') {
            const isIntact = await this._verifyVaultIntegrity();
            if (!isIntact) {
                safeCallback({ success: false, error: 'Stiva compromessa o eliminata. Ricaricamento in corso...' });
                setTimeout(() => window.location.reload(), 1500);
                return;
            }
        }

        const enc = new TextEncoder();
        const pinBytes = enc.encode(pinString);
        let pinBuffer = pinBytes.buffer.slice(0);
        pinBytes.fill(0);

        if (!('serviceWorker' in navigator)) {
            try { new Uint8Array(pinBuffer).fill(0); } catch (_) {}
            safeCallback({ success: false, error: 'Service Worker non supportato dal browser.' });
            return;
        }

        await navigator.serviceWorker.ready;

        if (!navigator.serviceWorker.controller) {
            try { new Uint8Array(pinBuffer).fill(0); } catch (_) {}
            safeCallback({ success: false, error: 'Controller Service Worker non ancora attivo. Ricarica la pagina.' });
            return;
        }

        let resolved = false;
        const timeoutId = setTimeout(() => {
            if (!resolved) {
                resolved = true;
                navigator.serviceWorker.removeEventListener('message', listener);
                safeCallback({ success: false, error: 'Timeout risposta dal Service-Worker.' });
            }
        }, 10000);

        const listener = (e) => {
            if (e.origin && e.origin !== window.location.origin) return;
            if (e.data && e.data.type === 'PIN_RESULT') {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    navigator.serviceWorker.removeEventListener('message', listener);
                    if (e.data.success) {
                        this._commitClientUnlockSuccess();
                    }
                    safeCallback(e.data);
                }
            }
        };

        navigator.serviceWorker.addEventListener('message', listener);
        navigator.serviceWorker.controller.postMessage(
            { type: 'SUBMIT_PIN', pinBuffer, mode: normalizedMode },
            [pinBuffer]
        );
        pinBuffer = null;
    }

    /**
     * 🔑🔄 Esegue il cambio del PIN cifrato preservando la Master Key (zero impatto sulla stiva).
     * @param {string} oldPinStr - 🔑 Vecchio PIN in chiaro.
     * @param {string} newPinStr - 🔑 Nuovo PIN desiderato.
     * @param {Function} callback - 📞 Callback di risposta con l'esito del cambio.
     */
    async changePin(oldPinStr, newPinStr, callback) {
        const safeCallback = typeof callback === 'function' ? callback : () => {};

        if (
            typeof oldPinStr !== 'string' || oldPinStr.length < 16 || oldPinStr.length > 32 ||
            typeof newPinStr !== 'string' || newPinStr.length < 16 || newPinStr.length > 32
        ) {
            safeCallback({ success: false, error: 'PIN non valido: vecchio e nuovo PIN devono essere tra 16 e 32 caratteri.' });
            return;
        }
        const newPinStrengthErr = validateNonTrivialPinString(newPinStr);
        if (newPinStrengthErr) {
            safeCallback({ success: false, error: newPinStrengthErr });
            return;
        }
        if (oldPinStr === newPinStr) {
            safeCallback({ success: false, error: 'Il nuovo PIN deve essere diverso da quello attuale.' });
            return;
        }

        const isIntact = await this._verifyVaultIntegrity();
        if (!isIntact) {
            this._isChangingPin = false;
            safeCallback({ success: false, error: 'Stiva non trovata o compromessa. Ricaricamento in corso...' });
            setTimeout(() => window.location.reload(), 1500);
            return;
        }
        this._isChangingPin = true;

        const enc = new TextEncoder();
        const oldBytes = enc.encode(oldPinStr);
        const newBytes = enc.encode(newPinStr);
        const oldBuffer = oldBytes.buffer.slice(0);
        const newBuffer = newBytes.buffer.slice(0);
        oldBytes.fill(0);
        newBytes.fill(0);

        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
            let resolved = false;
            const timeoutId = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    this._isChangingPin = false;
                    navigator.serviceWorker.removeEventListener('message', listener);
                    safeCallback({ success: false, error: 'Timeout risposta cambio PIN dal Service-Worker.' });
                }
            }, 10000);

            const listener = (e) => {
                if (e.origin && e.origin !== window.location.origin) return;
                if (e.data && e.data.type === 'CHANGE_PIN_RESULT') {
                    if (!resolved) {
                        resolved = true;
                        clearTimeout(timeoutId);
                        this._isChangingPin = false;
                        navigator.serviceWorker.removeEventListener('message', listener);
                        if (e.data.success) {
                            this._commitClientUnlockSuccess();
                        }
                        safeCallback(e.data);
                    }
                }
            };
            navigator.serviceWorker.addEventListener('message', listener);

            navigator.serviceWorker.controller.postMessage({
                type: 'CHANGE_PIN',
                oldPinBuffer: oldBuffer,
                newPinBuffer: newBuffer
            }, [oldBuffer, newBuffer]);
        } else {
            this._isChangingPin = false;
            try { new Uint8Array(oldBuffer).fill(0); } catch (_) {}
            try { new Uint8Array(newBuffer).fill(0); } catch (_) {}
            safeCallback({ success: false, error: 'Service Worker controller non attivo.' });
        }
    }

    /**
     * 🧬🛡️ Verifica se il contesto corrente supporta WebAuthn con estensione PRF.
     * Esegue un controllo sicuro senza eccezioni per consentire il fallback al PIN.
     * @returns {Promise<boolean>}
     */
    async canUsePrf() {
        try {
            if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator?.credentials?.get) {
                return false;
            }
            if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
                return false;
            }
            if (typeof PublicKeyCredential.getClientCapabilities === 'function') {
                const caps = await PublicKeyCredential.getClientCapabilities();
                if (caps && typeof caps.prf === 'boolean') {
                    return caps.prf;
                }
            }
            return true;
        } catch (_) {
            return false;
        }
    }

    /**
     * 🔑🧬 Richiede al Service Worker la configurazione PRF (credentialId, salt, prfLocked).
     * Allineato a GET_PRF_CONFIG / PRF_CONFIG_RESULT del SW (MAX_PRF_ATTEMPTS).
     * @returns {Promise<{enabled: boolean, prfLocked: boolean, credentialId: ArrayBuffer|Uint8Array|null, salt: ArrayBuffer|Uint8Array|null}>}
     * @private
     */
    async _getPrfConfigFromSW() {
        const sw = navigator.serviceWorker?.controller;
        if (!sw) {
            return { enabled: false, prfLocked: false, credentialId: null, salt: null };
        }

        return await new Promise((resolve) => {
            const timeoutId = setTimeout(() => {
                navigator.serviceWorker.removeEventListener('message', onMsg);
                resolve({ enabled: false, prfLocked: false, credentialId: null, salt: null });
            }, 2500);

            const onMsg = (event) => {
                if (event.origin && event.origin !== window.location.origin) return;
                if (event.data?.type === 'PRF_CONFIG_RESULT') {
                    clearTimeout(timeoutId);
                    navigator.serviceWorker.removeEventListener('message', onMsg);
                    resolve({
                        enabled: Boolean(event.data.enabled),
                        prfLocked: Boolean(event.data.prfLocked),
                        credentialId: event.data.credentialId || null,
                        salt: event.data.salt || null
                    });
                }
            };
            navigator.serviceWorker.addEventListener('message', onMsg);
            sw.postMessage({ type: 'GET_PRF_CONFIG' });
        });
    }

    /**
     * 🔑🧬 API pubblica: stato PRF del caveau (per UI / app.js).
     * @returns {Promise<{enabled: boolean, prfLocked: boolean, credentialId: ArrayBuffer|Uint8Array|null, salt: ArrayBuffer|Uint8Array|null}>}
     */
    async getPrfConfig() {
        return await this._getPrfConfigFromSW();
    }

    /**
     * 🧬⚠️ Segnala al SW un fallimento Passkey lato browser (cancel / sensore / errore).
     * Non distruttivo: incrementa failed_prf_attempts fino a MAX_PRF_ATTEMPTS.
     * @returns {Promise<{prfLocked: boolean, remaining: number, rateLimited?: boolean, waitMs?: number}>}
     * @private
     */
    async _reportPrfFailureToSW() {
        const sw = navigator.serviceWorker?.controller;
        if (!sw) {
            return { prfLocked: false, remaining: 9 };
        }
        return await new Promise((resolve) => {
            const timeoutId = setTimeout(() => {
                navigator.serviceWorker.removeEventListener('message', onMsg);
                resolve({ prfLocked: false, remaining: 9 });
            }, 2500);
            const onMsg = (event) => {
                if (event.origin && event.origin !== window.location.origin) return;
                if (event.data?.type === 'PRF_FAILURE_COUNTED') {
                    clearTimeout(timeoutId);
                    navigator.serviceWorker.removeEventListener('message', onMsg);
                    resolve({
                        prfLocked: Boolean(event.data.prfLocked),
                        remaining: Number.isFinite(event.data.remaining) ? event.data.remaining : 0,
                        rateLimited: Boolean(event.data.rateLimited),
                        waitMs: Math.max(0, Number(event.data.waitMs) || 0)
                    });
                }
            };
            navigator.serviceWorker.addEventListener('message', onMsg);
            try {
                sw.postMessage({ type: 'REPORT_PRF_FAILURE' });
            } catch (_) {
                clearTimeout(timeoutId);
                navigator.serviceWorker.removeEventListener('message', onMsg);
                resolve({ prfLocked: false, remaining: 9 });
            }
        });
    }

    /**
     * 📥🧬 Invia al SW il buffer PRF e propaga l'esito completo (lock / rate-limit).
     * @param {ArrayBuffer} prfBuffer
     * @returns {Promise<{success: boolean, fallbackToPin: boolean, prfLocked?: boolean, rateLimited?: boolean, waitMs?: number, prfAttemptsLeft?: number, error?: string|null}>}
     * @private
     */
    async _sendPrfUnlockToSW(prfBuffer) {
        const sw = navigator.serviceWorker?.controller;
        if (!sw || !(prfBuffer instanceof ArrayBuffer)) {
            try { if (prfBuffer instanceof ArrayBuffer) new Uint8Array(prfBuffer).fill(0); } catch (_) {}
            return { success: false, fallbackToPin: true, error: 'SW non disponibile' };
        }

        return await new Promise((resolve) => {
            const timeoutId = setTimeout(() => {
                navigator.serviceWorker.removeEventListener('message', onMsg);
                resolve({ success: false, fallbackToPin: true, error: 'Timeout sblocco PRF' });
            }, 5000);

            const onMsg = (event) => {
                if (event.origin && event.origin !== window.location.origin) return;
                if (event.data?.type === 'PRF_UNLOCK_RESULT') {
                    clearTimeout(timeoutId);
                    navigator.serviceWorker.removeEventListener('message', onMsg);
                    resolve({
                        success: Boolean(event.data.success),
                        fallbackToPin: event.data.fallbackToPin !== false,
                        prfLocked: Boolean(event.data.prfLocked),
                        rateLimited: Boolean(event.data.rateLimited),
                        waitMs: Math.max(0, Number(event.data.waitMs) || 0),
                        prfAttemptsLeft: Number.isFinite(event.data.prfAttemptsLeft)
                            ? event.data.prfAttemptsLeft
                            : undefined,
                        error: event.data.error || null
                    });
                }
            };

            navigator.serviceWorker.addEventListener('message', onMsg);
            sw.postMessage({ type: 'UNLOCK_PRF', prfBuffer }, [prfBuffer]);
        });
    }

    /**
     * 🔓🧬🛡️ Sblocco caveau via WebAuthn PRF con fallback PIN.
     * Restituisce boolean (legacy) oppure oggetto allineato al SW/app.js:
     * `{ success, unlocked, prfLocked, rateLimited, waitMs, error, fallbackToPin }`.
     * @param {Function|null} [onPinFallback=null] - Callback UI PIN (se null usa onPromptPinCallback).
     * @returns {Promise<boolean|{success: boolean, unlocked?: boolean, prfLocked?: boolean, rateLimited?: boolean, waitMs?: number, error?: string|null, fallbackToPin?: boolean}>}
     */
    async unlockVaultWithFallback(onPinFallback = null) {
        if (this._activeUnlockPromise) {
            return await this._activeUnlockPromise;
        }
        if (this._isUnlockPromptActive || (Date.now() - this._lastUnlockCompletedAt < 2000)) {
            return { success: true, unlocked: true };
        }

        this._activeUnlockPromise = (async () => {
            this._isUnlockPromptActive = true;
            let prfOutputCopy = null;
            /**
             * 🧬📦 Esito negativo PRF strutturato (UI: prfLocked / rateLimited).
             * @param {Object} [extra]
             * @returns {Object}
             */
            const failPrf = (extra = {}) => ({
                success: false,
                unlocked: false,
                fallbackToPin: true,
                prfLocked: Boolean(extra.prfLocked),
                rateLimited: Boolean(extra.rateLimited),
                waitMs: Math.max(0, Number(extra.waitMs) || 0),
                prfAttemptsLeft: extra.prfAttemptsLeft,
                error: extra.error || null
            });

            try {
                const supported = await this.canUsePrf();
                if (supported) {
                    const prfCfg = await this._getPrfConfigFromSW();

                    // 🔒🧬 Biometria sospesa dal SW: non aprire WebAuthn, solo PIN
                    if (prfCfg.prfLocked) {
                        this._isUnlockPromptActive = false;
                        return failPrf({
                            prfLocked: true,
                            error: '⚠️🧬 Troppi tentativi con Passkey/Biometria: inserisci il PIN'
                        });
                    }

                    if (prfCfg.enabled && prfCfg.credentialId && prfCfg.salt) {
                        const credIdBytes = prfCfg.credentialId instanceof ArrayBuffer
                            ? new Uint8Array(prfCfg.credentialId)
                            : new Uint8Array(prfCfg.credentialId);
                        const saltBytes = prfCfg.salt instanceof ArrayBuffer
                            ? new Uint8Array(prfCfg.salt)
                            : new Uint8Array(prfCfg.salt);

                        const challenge = crypto.getRandomValues(new Uint8Array(32));
                        try {
                            let assertion = null;
                            try {
                                assertion = await navigator.credentials.get({
                                    publicKey: {
                                        challenge,
                                        rpId: window.location.hostname,
                                        userVerification: 'required',
                                        allowCredentials: [{
                                            type: 'public-key',
                                            id: credIdBytes
                                        }],
                                        extensions: {
                                            prf: {
                                                eval: {
                                                    first: saltBytes
                                                }
                                            }
                                        }
                                    }
                                });
                            } catch (webAuthnErr) {
                                // 🧬⚠️ Cancel / sensore: conta fallimento non distruttivo sul SW
                                const counted = await this._reportPrfFailureToSW();
                                this._isUnlockPromptActive = false;
                                return failPrf({
                                    prfLocked: counted.prfLocked,
                                    rateLimited: counted.rateLimited,
                                    waitMs: counted.waitMs,
                                    error: counted.prfLocked
                                        ? '⚠️🧬 Troppi tentativi con Passkey/Biometria: inserisci il PIN'
                                        : '⚠️ Passkey annullata o non disponibile: inserisci il PIN'
                                });
                            }

                            challenge.fill(0);

                            const extResults = assertion?.getClientExtensionResults?.();
                            const firstPrf = extResults?.prf?.results?.first;

                            if (firstPrf instanceof ArrayBuffer && firstPrf.byteLength > 0) {
                                prfOutputCopy = firstPrf.slice(0);
                                const swRes = await this._sendPrfUnlockToSW(prfOutputCopy);
                                prfOutputCopy = null;

                                if (swRes.success) {
                                    this._commitClientUnlockSuccess();
                                    return { success: true, unlocked: true };
                                }

                                // 🛡️ Esito SW negativo: non aprire un secondo modale se la UI PIN è già aperta
                                this._isUnlockPromptActive = false;
                                return failPrf({
                                    prfLocked: swRes.prfLocked,
                                    rateLimited: swRes.rateLimited,
                                    waitMs: swRes.waitMs,
                                    prfAttemptsLeft: swRes.prfAttemptsLeft,
                                    error: swRes.error
                                });
                            }

                            // PRF extension senza output: conta come fallimento soft
                            const countedEmpty = await this._reportPrfFailureToSW();
                            this._isUnlockPromptActive = false;
                            return failPrf({
                                prfLocked: countedEmpty.prfLocked,
                                rateLimited: countedEmpty.rateLimited,
                                waitMs: countedEmpty.waitMs,
                                error: 'Authenticator senza risultato PRF: inserisci il PIN'
                            });
                        } finally {
                            try { challenge.fill(0); } catch (_) {}
                        }
                    }
                }
            } catch (_) {
                // 🔁 Errore tecnico: non brucia PIN; fallback strutturato
            } finally {
                if (prfOutputCopy instanceof ArrayBuffer) {
                    try { new Uint8Array(prfOutputCopy).fill(0); } catch (_) {}
                    prfOutputCopy = null;
                }
            }

            this._isUnlockPromptActive = false;

            // Fallback PIN solo se il chiamante ha una UI dedicata (non no-op) o callback globale
            const hasRealPinUi = typeof onPinFallback === 'function'
                ? onPinFallback !== null && onPinFallback.toString().replace(/\s/g, '') !== '()=>{}'
                : true;
            if (hasRealPinUi) {
                const pinOk = await this._promptUnlockIfLocked(
                    'unlock',
                    '🔐 Inserisci il PIN per sbloccare il caveau:',
                    onPinFallback
                );
                return pinOk
                    ? { success: true, unlocked: true }
                    : failPrf({ error: 'Sblocco PIN non completato' });
            }
            return failPrf({ error: 'Passkey non disponibile o annullata: inserisci il PIN' });
        })();

        try {
            return await this._activeUnlockPromise;
        } finally {
            this._activeUnlockPromise = null;
        }
    }

    /**
     * 🔐📝 Registra e associa una credenziale WebAuthn PRF al caveau esistente
     * (richiede il PIN corrente per derivare e ri-avvolgere la Master Key in sicurezza).
     * Bonifica tutti i buffer sensibili in RAM al termine.
     * @param {string} pinString - 🔑 PIN corrente del caveau per confermare l'associazione.
     * @param {Object} [options={}] - ⚙️ Opzioni opzionali per WebAuthn (`userName`, `userDisplayName`, `rpName`).
     * @returns {Promise<{success: boolean, error?: string}>}
     */
    async registerPrfCredential(pinString, options = {}) {
        let pinBytes = null;
        let prfSalt = null;
        let challenge = null;
        let userId = null;
        let credIdCopy = null;
        let saltCopy = null;
        let prfCopy = null;

        try {
            if (!pinString || typeof pinString !== 'string') {
                return { success: false, error: 'PIN obbligatorio per associare la credenziale PRF.' };
            }

            const supported = await this.canUsePrf();
            if (!supported) {
                return { success: false, error: 'WebAuthn PRF non supportato in questo contesto o dispositivo.' };
            }

            const sw = navigator.serviceWorker?.controller;
            if (!sw) {
                return { success: false, error: 'Service Worker controller non attivo.' };
            }

            this._isChangingPin = true;
            const enc = new TextEncoder();
            pinBytes = enc.encode(pinString);
            const pinBuffer = pinBytes.buffer.slice(0);
            pinBytes.fill(0);

            prfSalt = crypto.getRandomValues(new Uint8Array(32));
            challenge = crypto.getRandomValues(new Uint8Array(32));
            userId = crypto.getRandomValues(new Uint8Array(16));

            const platformUvpa = typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
                ? await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
                : null;
            if (typeof logToTerminal === 'function') {
                logToTerminal('info', `🔎 PRF Check -> origin: ${window.location.origin} | host: ${window.location.hostname} | platformUVPA: ${platformUvpa}`);
            }

            const buildCreateOptions = (attachmentMode, includePrf) => {
                const authSel = {
                    requireResidentKey: false,
                    residentKey: 'preferred',
                    userVerification: 'required'
                };
                if (attachmentMode) {
                    authSel.authenticatorAttachment = attachmentMode;
                }

                const publicKey = {
                    rp: {
                        name: options.rpName || 'PANZER Vault',
                        id: window.location.hostname
                    },
                    user: {
                        id: userId,
                        name: options.userName || 'operator@panzer.local',
                        displayName: options.userDisplayName || 'Operatore Caveau'
                    },
                    challenge,
                    pubKeyCredParams: [
                        { type: 'public-key', alg: -7 },
                        { type: 'public-key', alg: -257 }
                    ],
                    authenticatorSelection: authSel
                };

                if (includePrf) {
                    publicKey.extensions = {
                        prf: {
                            eval: {
                                first: prfSalt
                            }
                        }
                    };
                }

                return { publicKey };
            };

            let credential = null;
            let createdWithoutPrfExtension = false;
            let getChallenge = null;

            const attempts = [
                { mode: 'platform', prf: true, label: 'Passkey interna + PRF' },
                { mode: null, prf: true, label: 'Authenticator esterno (USB/NFC/QR) + PRF' },
                { mode: null, prf: false, label: 'Authenticator esterno (USB/NFC/QR) senza PRF in create' }
            ];

            let lastErr = null;
            for (const step of attempts) {
                if (step.mode === 'platform' && platformUvpa === false) {
                    continue;
                }
                try {
                    credential = await navigator.credentials.create(buildCreateOptions(step.mode, step.prf));
                    if (credential?.rawId) {
                        createdWithoutPrfExtension = !step.prf;
                        lastErr = null;
                        break;
                    }
                } catch (attemptErr) {
                    lastErr = attemptErr;
                    if (attemptErr?.name === 'NotAllowedError' || attemptErr?.name === 'AbortError') {
                        break;
                    }
                    if (typeof logToTerminal === 'function') {
                        logToTerminal('warn', `⚠️ ${step.label} non riuscito (${attemptErr?.name || 'Error'}). Passo al fallback successivo...`);
                    }
                }
            }
            challenge.fill(0);
            userId.fill(0);

            if (!credential?.rawId) {
                throw lastErr || new Error('Creazione credenziale WebAuthn non riuscita.');
            }

            const extResults = credential?.getClientExtensionResults?.();
            let firstPrf = extResults?.prf?.results?.first;

            if (!(firstPrf instanceof ArrayBuffer) || firstPrf.byteLength === 0) {
                if (createdWithoutPrfExtension) {
                    try {
                        getChallenge = crypto.getRandomValues(new Uint8Array(32));
                        const assertion = await navigator.credentials.get({
                            publicKey: {
                                challenge: getChallenge,
                                rpId: window.location.hostname,
                                userVerification: 'required',
                                allowCredentials: [{
                                    type: 'public-key',
                                    id: credential.rawId
                                }],
                                extensions: {
                                    prf: {
                                        eval: {
                                            first: prfSalt
                                        }
                                    }
                                }
                            }
                        });
                        getChallenge.fill(0);
                        getChallenge = null;

                        const getExtResults = assertion?.getClientExtensionResults?.();
                        firstPrf = getExtResults?.prf?.results?.first;
                    } catch (prfGetErr) {
                        if (typeof logToTerminal === 'function') {
                            logToTerminal('warn', `⚠️ Verifica PRF post-create (get) non riuscita (${prfGetErr?.name || 'Error'}).`);
                        }
                    } finally {
                        try { if (getChallenge) getChallenge.fill(0); } catch (_) {}
                    }
                }
            }

            if (!(firstPrf instanceof ArrayBuffer) || firstPrf.byteLength === 0) {
                return {
                    success: false,
                    error: 'Credenziale creata, ma l\'authenticator non ha restituito il risultato PRF.'
                };
            }

            credIdCopy = credential.rawId.slice(0);
            saltCopy = prfSalt.buffer.slice(0);
            prfCopy = firstPrf.slice(0);

            const result = await new Promise((resolve) => {
                const timeoutId = setTimeout(() => {
                    navigator.serviceWorker.removeEventListener('message', onMsg);
                    resolve({ success: false, error: 'Timeout registrazione PRF dal Service Worker.' });
                }, 8000);

                const onMsg = (event) => {
                    if (event.origin && event.origin !== window.location.origin) return;
                    if (event.data?.type === 'PRF_REGISTER_RESULT') {
                        clearTimeout(timeoutId);
                        navigator.serviceWorker.removeEventListener('message', onMsg);
                        resolve({
                            success: Boolean(event.data.success),
                            error: event.data.error || null
                        });
                    }
                };

                navigator.serviceWorker.addEventListener('message', onMsg);
                sw.postMessage(
                    {
                        type: 'REGISTER_PRF',
                        credentialIdBuffer: credIdCopy,
                        prfSaltBuffer: saltCopy,
                        prfBuffer: prfCopy,
                        pinBuffer
                    },
                    [credIdCopy, saltCopy, prfCopy, pinBuffer]
                );
            });

            credIdCopy = null;
            saltCopy = null;
            prfCopy = null;

            return result;
        } catch (err) {
            const errName = err?.name || 'Error';
            const errMsg = err?.message || 'Registrazione WebAuthn PRF annullata o non riuscita.';
            if (typeof logToTerminal === 'function') {
                logToTerminal('error', `❌ PRF Exception [${errName}]: ${errMsg} (host: ${window.location.hostname})`);
            }
            return {
                success: false,
                error: `[${errName}] ${errMsg} (host: ${window.location.hostname})`
            };
        } finally {
            this._isChangingPin = false;
            try { if (pinBytes) pinBytes.fill(0); } catch (_) {}
            try { if (prfSalt) prfSalt.fill(0); } catch (_) {}
            try { if (challenge) challenge.fill(0); } catch (_) {}
            try { if (userId) userId.fill(0); } catch (_) {}
            try { if (typeof getChallenge !== 'undefined' && getChallenge) getChallenge.fill(0); } catch (_) {}
            try { if (credIdCopy instanceof ArrayBuffer) new Uint8Array(credIdCopy).fill(0); } catch (_) {}
            try { if (saltCopy instanceof ArrayBuffer) new Uint8Array(saltCopy).fill(0); } catch (_) {}
            try { if (prfCopy instanceof ArrayBuffer) new Uint8Array(prfCopy).fill(0); } catch (_) {}
        }
    }

    /**
     * 🗑️ Disattiva timer e scritture persistenti durante la purga (fino al reload).
     */
    stopForPurge() {
        this._purged = true;
        this.destroy();
    }

    /**
     * 🛑 Rilascia tutte le risorse e i timer attivi del Vault Manager.
     */
    destroy() {
        clearTimeout(this._backgroundTimer);
        this._backgroundTimer = null;
        this._hiddenAt = null;

        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
            this.inactivityTimer = null;
        }
    }
}
Object.freeze(PanzerVaultManager);
Object.freeze(PanzerVaultManager.prototype);

export class PanzerSDK {
    /**
     * 🏗️ Inizializza un'istanza del motore PanzerSDK.
     * @param {PanzerSDKOptions} [options={}] - ⚙️ Opzioni di configurazione del SDK.
     */
    constructor(options = {}) {
        this._sessionSynced = false;
        this._isVaultArmed = localStorage.getItem('panzer_has_ever_synced') === 'true';
        this._isSyncing = false;
        this._syncRequestedAt = 0;  // INIT_DB inviato, SYNC_START non ancora ricevuto
        this._lastSyncMsgAt = 0;    // ultimo segnale di vita del sync
        this.lastUiUpdate = 0;
        this._watchdogInterval = null;
        
        // 🧹🛡️ Flag anti-sovrapposizione: per purga volontaria e wipe confermato dal Watchdog
        this._isPurging = false;
        this._wipeConfirmed = false;

        // 🔗 Riferimenti vincolati (bound) per una corretta rimozione in destroy()
        this._boundOnline = null;
        this._boundOffline = null;
        this._boundMessage = null;
        this._boundBeforeInstallPrompt = null;

        this.swPath = options.swPath || './ServiceWorker.js';
        this.scope = options.scope || '/';
        this.cacheNamePrefix = options.cacheNamePrefix || 'PA_PANZER_ENGINE_v';

        this.coreAssets = Object.freeze(options.coreAssets || [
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

        this.checkTimeout = Math.max(options.checkTimeout || 7000, 7000);
        // ⏱️ Inattività prima del blocco del caveau (il clamp 1-10 min è applicato dal VaultManager)
        this.lockIdleMs = options.lockIdleMs;
        // ⏱️ Blocco in background (clamp 1-60 s applicato dal VaultManager)
        this.backgroundLockMs = options.backgroundLockMs;
        this.autoInit = options.autoInit !== undefined ? options.autoInit : true;

        // 🛑 Configurazione blocker Anti-Incognito sigillata
        this.incognitoBlocker = Object.freeze(this._buildBlockerConfig(options.incognitoBlocker, {
            Icons: '🕵️⚠️',
            ID: 'panzer-incognito-blocker',
            title: "Modalità Incognito Rilevata",
            message: "Il motore di sicurezza e la stiva resiliente <strong>PANZER SDK</strong> non possono operare in ambienti di navigazione in incognito o sandbox restrittive su Chromium a causa delle limitazioni di persistenza dei dati.<br><br>Per utilizzare correttamente l'applicazione e garantire la continuità operativa, <strong>apri questa pagina in una finestra di navigazione normale</strong>.",
            buttonText: "Ho capito, ricarica...",
            buttonAction: () => window.location.reload(),
            overlayBg: "rgba(15, 23, 42, 0.95)",
            cardBg: "#1e293b",
            borderColor: "#334155",
            titleColor: "#f87171",
            textColor: "#94a3b8",
            buttonBg: "#3b82f6",
            buttonTextCol: "#ffffff"
        }));

        // 🛑 Config blocker Watchdog Cache Wipe sigillata
        this.cacheWipeBlocker = Object.freeze(this._buildBlockerConfig(options.cacheWipeBlocker, {
            Icons: '🚨🗄️',
            ID: 'panzer-cache-wipe-blocker',
            title: "Stiva Locale Cancellata o Compromessa",
            message: "Il watchdog di sicurezza <strong>PANZER SDK</strong> ha rilevato che la cache protetta o la stiva è stata eliminata o svuotata inaspettatamente.<br><br>Per ripristinare l'integrità dei dati della Pubblica Amministrazione, <strong>è necessario ricaricare e risincronizzare la stiva</strong>.",
            buttonText: "🔄 Ripristina e Ricarica Stiva",
            buttonAction: () => {
                sessionStorage.removeItem('panzer_active_session');
                localStorage.removeItem('panzer_has_ever_synced');
                this._isVaultArmed = false;
                window.location.reload();
            },
            overlayBg: "rgba(15, 23, 42, 0.98)",
            cardBg: "#1e293b",
            borderColor: "#334155",
            titleColor: "#f87171",
            textColor: "#94a3b8",
            buttonBg: "#2563eb",
            buttonTextCol: "#ffffff"
        }));
        
        // 🛑 Config blocker Purga Volontaria sigillata
        this.purgeSuccessBlocker = Object.freeze(this._buildBlockerConfig(options.purgeSuccessBlocker, {
            Icons: '✅🗑️',
            ID: 'panzer-purge-success-blocker',
            title: "Purga Volontaria Completata",
            message: "Hai eseguito con successo la pulizia volontaria della stiva e della cache protetta.<br><br>Il sistema è pronto per un nuovo avvio. <strong>Ricarica la pagina</strong> per rigenerare il Service Worker e ripartire da zero.",
            buttonText: "🔄 Ricarica e Riavvia Stiva",
            buttonAction: () => {
                this._isVaultArmed = false;
                window.location.reload();
            },
            overlayBg: "rgba(15, 23, 42, 0.98)",
            cardBg: "#1e293b",
            borderColor: "#334155",
            titleColor: "#38bdf8",
            textColor: "#cbd5e1",
            buttonBg: "#2563eb",
            buttonTextCol: "#ffffff"
        }));

        // ⚙️ Hook di callback UI e Telemetria (con guardia anti-doppio modale PIN)
        const rawOnPromptPin = typeof options.onPromptPin === 'function' ? options.onPromptPin : (() => {});
        this.onPromptPin = (mode, msg) => {
            if (mode === 'unlock' && this.vaultManager && typeof this.vaultManager._promptUnlockIfLocked === 'function') {
                return this.vaultManager._promptUnlockIfLocked(mode, msg, rawOnPromptPin);
            }
            return rawOnPromptPin(mode, msg);
        };
        this.onProgress = options.onProgress || (() => {});
        this.onComplete = options.onComplete || (() => {});
        this.onError = options.onError || (() => {});
        this.onSyncStart = options.onSyncStart || (() => {});
        this.onSyncRetry = options.onSyncRetry || (() => {});
        this.onPurgeComplete = options.onPurgeComplete || (() => {});
        this.onLogMessage = options.onLogMessage || (() => {});
        this.onOnline = options.onOnline || (() => {});
        this.onOffline = options.onOffline || (() => {});
        this.onVaultLocked = options.onVaultLocked || (() => {});
        this.uiTheme = (options.uiTheme && typeof options.uiTheme === 'object') ? options.uiTheme : null;
        this.defPlaceHolderLogo = (typeof options.defPlaceHolderLogo === 'string')
            ? options.defPlaceHolderLogo
            : (this.uiTheme && typeof this.uiTheme.defPlaceHolderLogo === 'string' ? this.uiTheme.defPlaceHolderLogo : '');

        // 📡🧭 Layer osservabilità (v2.5) — code download/upload, eventi, health; disattivabile con enableObservability:false
        this.enableObservability = options.enableObservability !== false;
        /** @type {PanzerObservabilitySDK|null} */
        this.observability = null;
        if (this.enableObservability) {
            this.observability = new PanzerObservabilitySDK({
                scope: this.scope,
                cacheNamePrefix: this.cacheNamePrefix,
                statusTimeoutMs: options.obsStatusTimeoutMs,
                progressThrottleMs: options.obsProgressThrottleMs,
                onLogMessage: (level, msg) => {
                    try { this.onLogMessage(level, msg); } catch (_) {}
                },
                hostSdk: this
            });
        }

        if (this.autoInit) {
            this.init();
        }
    }

    /**
     * 🚀 Inizializza i listener di rete, la registrazione del Service Worker, il bridge, il watchdog, il controllo ambiente PWA e il Vault Manager.
     */
    init() {
        this._registerSW();
        this._detectActiveCacheVersion().then(detected => {
            if (detected) this.cacheNamePrefix = detected;
        });
        this._setupMessageBridge();
        this._setupNetworkListeners();
        this._boundStorage = (e) => {
            if (e.key !== 'panzer_purge_at_v1' || !e.newValue || this._isPurging) return;
            this._isPurging = true;
            this._wipeConfirmed = true;
            this._sessionSynced = false;
            this._isVaultArmed = false;
            clearInterval(this._watchdogInterval);
            this._watchdogInterval = null;
            // un eventuale blocker "wipe" comparso nel frattempo lascia il posto a quello di purga
            document.getElementById(this.cacheWipeBlocker.ID)?.remove();
            this._dismissSubordinateModals();
            this.vaultManager?.stopForPurge();
            try { sessionStorage.removeItem('pa_caveau_chiuso_suppress_tab_v1'); } catch (_) {}
            this.onVaultLocked('purged');
            this._showPurgeSuccessBlocker();
            this.onPurgeComplete();
        };
        window.addEventListener('storage', this._boundStorage);
        this.initPwaEnvironmentCheck(this.checkTimeout); // legge prevAlive in modo sincrono prima dell'heartbeat
        this._startAliveHeartbeat();
        this._initCacheWatchdog();
        
        // 🛡️ Inizializzazione automatica del Vault & Session Manager all'interno del SDK
        this.vaultManager = new PanzerVaultManager(
            (reason) => {
                // 🪵🔇 Un solo log per blocco: callback diretta ed eco VAULT_LOCKED del SW arrivano in rapida sequenza.
                const lockLogNow = Date.now();
                if ((!this.vaultManager || !this.vaultManager._lockedWhileHidden) && (lockLogNow - (this._lastLockLogAt || 0)) >= 2000) {
                    this._lastLockLogAt = lockLogNow;
                    this.onLogMessage('warn', '🛡️🗄️ SDK: Sessione terminata e RAM bonificata.');
                }
                // 📡 Allinea stato vault nel layer osservabilità
                try {
                    this.observability?.patchVaultState({
                        unlocked: false,
                        lockReason: String(reason || 'locked')
                    });
                } catch (_) {}
                this.onVaultLocked(reason);
            },
            (mode, msg) => {
                if (typeof this.onPromptPin === 'function') {
                    this.onPromptPin(mode, msg);
                }
            },
            { lockIdleMs: this.lockIdleMs, backgroundLockMs: this.backgroundLockMs, sdk: this }
        );

        // 📡 Collega observer dopo vaultManager (hostSdk.vaultManager disponibile)
        if (this.observability && typeof this.observability.attach === 'function') {
            this.observability.attach();
            this.onLogMessage('info', '📡 SDK: Layer osservabilità attivo (code download/upload + eventi UI).');
        }

    }

    /**
     * 🛑 Rilascia tutte le risorse attive (timer, event listener, blocker UI, vault manager).
     */
    destroy() {
        if (this._syncTimeoutTimer) {
            clearTimeout(this._syncTimeoutTimer);
            this._syncTimeoutTimer = null;
        }
        if (this._watchdogInterval) {
            clearInterval(this._watchdogInterval);
            this._watchdogInterval = null;
        }
        if (this._aliveInterval) {
            clearInterval(this._aliveInterval);
            this._aliveInterval = null;
        }
        if (this._boundPageHide) {
            window.removeEventListener('pagehide', this._boundPageHide);
            this._boundPageHide = null;
        }

        if (this.vaultManager && typeof this.vaultManager.destroy === 'function') {
            this.vaultManager.destroy();
            this.vaultManager = null;
        }

        if (this._boundStorage) {
            window.removeEventListener('storage', this._boundStorage);
            this._boundStorage = null;
        }
        if (this._boundOnline) {
            window.removeEventListener('online', this._boundOnline);
            this._boundOnline = null;
        }
        if (this._boundOffline) {
            window.removeEventListener('offline', this._boundOffline);
            this._boundOffline = null;
        }

        if ('serviceWorker' in navigator && this._boundMessage) {
            navigator.serviceWorker.removeEventListener('message', this._boundMessage);
            this._boundMessage = null;
        }

        if (this._boundBeforeInstallPrompt) {
            window.removeEventListener('beforeinstallprompt', this._boundBeforeInstallPrompt);
            this._boundBeforeInstallPrompt = null;
        }

        [this.incognitoBlocker.ID, this.cacheWipeBlocker.ID, this.purgeSuccessBlocker.ID].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.remove();
        });
        document.body.style.overflow = '';
        if (document.documentElement) document.documentElement.style.overflow = '';

        // 📡 Rilascia layer osservabilità
        if (this.observability && typeof this.observability.destroy === 'function') {
            try { this.observability.destroy(); } catch (_) {}
            this.observability = null;
        }

        this.onLogMessage('info', '🛑 SDK: Istanza distrutta e risorse rilasciate correttamente.');
    }
    
    /**
     * 🧹🛡️ Chiude eventuali modali subordinati (PIN o Caveau Chiuso) prima di mostrare un blocker critico.
     * @private
     */
    _dismissSubordinateModals() {
        try {
            // 🔏 Nasconde l'eventuale modale PIN per evitare sovrapposizioni con il blocker critico
            const pinModal = document.getElementById('PA-pin-manager-modal');
            if (pinModal) {
                pinModal.style.display = 'none';
            }
            document.getElementById('PA-session-activity-blocker')?.remove();
            // 🔒 Rimuove l'eventuale card "Caveau Chiuso" e ripristina lo scroll
            const caveauCard = document.getElementById('PA-caveau-chiuso-blocker');
            if (caveauCard) {
                caveauCard.remove();
                document.body.style.overflow = '';
                if (document.documentElement) document.documentElement.style.overflow = '';
            }
        } catch (_) {}
    }

    /**
     * 🧱 Unifica le configurazioni personalizzate con quelle predefinite per i blocker (DRY) e le sigilla.
     * @private
     * @param {BlockerConfig} [userCfg={}] - 👤 Config utente
     * @param {BlockerConfig} defaultCfg - ⚙️ Config di default
     * @returns {Readonly<BlockerConfig>} - 📦 Configurazione unificata e immutabile
     */
    _buildBlockerConfig(userCfg = {}, defaultCfg) {
        return Object.freeze({
            Icons: userCfg.Icons || defaultCfg.Icons,
            ID: userCfg.blockerID || defaultCfg.ID,
            title: userCfg.title || defaultCfg.title,
            message: userCfg.message || defaultCfg.message,
            buttonText: userCfg.buttonText || defaultCfg.buttonText,
            buttonAction: userCfg.buttonAction || defaultCfg.buttonAction,
            overlayBg: userCfg.overlayBg || defaultCfg.overlayBg,
            cardBg: userCfg.cardBg || defaultCfg.cardBg,
            borderColor: userCfg.borderColor || defaultCfg.borderColor,
            titleColor: userCfg.titleColor || defaultCfg.titleColor,
            textColor: userCfg.textColor || defaultCfg.textColor,
            buttonBg: userCfg.buttonBg || defaultCfg.buttonBg,
            buttonTextCol: userCfg.buttonTextCol || defaultCfg.buttonTextCol
        });
    }

    /** v2.1
     * 🖼️ Motore grafico centralizzato per il rendering dei modal blocker (DOM Nativo / Sanitizzazione Allowlist).
     * Costruisce il blocker in DOM nativo e filtra `cfg.message` tramite allowlist (`<strong>`, `<b>`, `<em>`, `<i>`, `<br>`)
     * neutralizzando qualsiasi tag o attributo non autorizzato.
     * @private
     * @param {BlockerConfig} cfg - ⚙️ Configurazione del blocker da renderizzare
     */
    _renderModalBlocker(cfg) {
        const targetId = cfg.blockerID || cfg.ID;
        if (!targetId || document.getElementById(targetId)) return;

        // 🛡️ Evita sovrapposizione di blocker critici (purga volontaria vs wipe forzato vs incognito):
        // se ne esiste già uno, non aprirne un secondo con ID diverso.
        const criticalIds = [
            this.incognitoBlocker && this.incognitoBlocker.ID,
            this.cacheWipeBlocker && this.cacheWipeBlocker.ID,
            this.purgeSuccessBlocker && this.purgeSuccessBlocker.ID
        ].filter(Boolean);
        if (criticalIds.some((id) => id !== targetId && document.getElementById(id))) {
            return;
        }

        document.body.style.overflow = 'hidden';
        if (document.documentElement) document.documentElement.style.overflow = 'hidden';

        const blocker = document.createElement('div');
        blocker.id = targetId;
        blocker.style.cssText = `
            position: fixed !important;
            inset: 0 !important;
            z-index: 2147483647 !important;
            width: 100vw !important;
            height: 100vh !important;
            background: ${cfg.overlayBg} !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 16px !important;
            box-sizing: border-box !important;
        `;

        const card = document.createElement('div');
        card.style.cssText = `
            width: 100% !important;
            max-width: 480px !important;
            background: ${cfg.cardBg} !important;
            border: 1px solid ${cfg.borderColor} !important;
            border-radius: 12px !important;
            padding: 24px !important;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.9) !important;
            text-align: center !important;
            box-sizing: border-box !important;
        `;

        const iconDiv = document.createElement('div');
        iconDiv.style.cssText = 'font-size: 42px; margin-bottom: 12px;';
        iconDiv.textContent = cfg.Icons || '';
        card.appendChild(iconDiv);

        const titleEl = document.createElement('h2');
        titleEl.style.cssText = `color: ${cfg.titleColor}; margin-bottom: 12px; font-size: 20px;`;
        titleEl.textContent = cfg.title || '';
        card.appendChild(titleEl);

        const msgEl = document.createElement('p');
        msgEl.style.cssText = `color: ${cfg.textColor}; font-size: 14px; line-height: 1.5; margin-bottom: 20px;`;

        const rawMsg = typeof cfg.message === 'string' ? cfg.message : '';
        const allowedTags = new Set(['STRONG', 'B', 'EM', 'I', 'BR']);
        const template = document.createElement('template');
        template.innerHTML = rawMsg;

        const appendSanitizedNodes = (sourceParent, targetParent) => {
            Array.from(sourceParent.childNodes).forEach(node => {
                if (node.nodeType === Node.TEXT_NODE) {
                    targetParent.appendChild(document.createTextNode(node.textContent || ''));
                } else if (node.nodeType === Node.ELEMENT_NODE) {
                    const tagName = node.tagName.toUpperCase();
                    if (allowedTags.has(tagName)) {
                        const cleanEl = document.createElement(tagName.toLowerCase());
                        if (tagName !== 'BR') {
                            appendSanitizedNodes(node, cleanEl);
                        }
                        targetParent.appendChild(cleanEl);
                    } else {
                        targetParent.appendChild(document.createTextNode(node.textContent || ''));
                    }
                }
            });
        };

        appendSanitizedNodes(template.content, msgEl);
        card.appendChild(msgEl);

        const button = document.createElement('button');
        button.textContent = cfg.buttonText || 'OK';
        button.style.cssText = `
            width: 100% !important;
            background: ${cfg.buttonBg} !important;
            color: ${cfg.buttonTextCol} !important;
            border: none !important;
            padding: 12px 20px !important;
            border-radius: 6px !important;
            font-weight: 600 !important;
            font-size: 15px !important;
            cursor: pointer !important;
        `;
        button.onclick = () => {
            document.body.style.overflow = '';
            if (document.documentElement) document.documentElement.style.overflow = '';
            if (typeof cfg.buttonAction === 'function') {
                cfg.buttonAction();
            } else {
                window.location.reload();
            }
        };

        // ☑️ Supporto opzionale a checkbox multiple (es. fino a chiusura scheda/PWA o 7 giorni) e pulsanti multipli
        const suppressStore = (typeof window !== 'undefined' && (window.__panzerSuppressMem || (window.__panzerSuppressMem = new Map()))) || null;
        const readSuppress = (key, storageKind) => {
            if (!key) return false;
            try {
                if (storageKind === 'session') {
                    return sessionStorage.getItem(key) === '1';
                }
                if (storageKind === 'local7d') {
                    const raw = localStorage.getItem(key);
                    if (!raw) return false;
                    const until = Number(raw);
                    if (Number.isFinite(until) && Date.now() < until) return true;
                    localStorage.removeItem(key);
                    return false;
                }
            } catch (_) {
                if (suppressStore && suppressStore.has(key)) {
                    const v = suppressStore.get(key);
                    if (v === true) return true;
                    if (typeof v === 'number' && Date.now() < v) return true;
                    suppressStore.delete(key);
                }
            }
            return false;
        };

        const writeSuppress = (key, storageKind, checked) => {
            if (!key) return;
            try {
                if (storageKind === 'session') {
                    if (checked) sessionStorage.setItem(key, '1');
                    else sessionStorage.removeItem(key);
                    return;
                }
                if (storageKind === 'local7d') {
                    if (checked) localStorage.setItem(key, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
                    else localStorage.removeItem(key);
                    return;
                }
            } catch (_) {
                if (suppressStore) {
                    if (!checked) suppressStore.delete(key);
                    else suppressStore.set(key, storageKind === 'local7d' ? (Date.now() + 7 * 24 * 60 * 60 * 1000) : true);
                }
            }
        };

        const checkboxes = Array.isArray(cfg.checkboxes) ? cfg.checkboxes : (cfg.checkbox ? [cfg.checkbox] : []);
        const checkboxRefs = [];

        if (checkboxes.length > 0) {
            const cbBox = document.createElement('div');
            cbBox.style.cssText = `
                text-align: left !important;
                margin-bottom: 18px !important;
                display: flex !important;
                flex-direction: column !important;
                gap: 10px !important;
            `;
            checkboxes.forEach((cbCfg, idx) => {
                if (!cbCfg || !cbCfg.label) return;
                const row = document.createElement('label');
                row.style.cssText = `
                    display: flex !important;
                    align-items: center !important;
                    gap: 10px !important;
                    cursor: pointer !important;
                    color: ${cbCfg.color || cfg.textColor || '#cbd5e1'} !important;
                    font-size: 13px !important;
                    line-height: 1.4 !important;
                    user-select: none !important;
                `;
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.id = cbCfg.id || `${targetId}-cb-${idx}`;
                input.checked = Boolean(cbCfg.defaultChecked) || readSuppress(cbCfg.storageKey, cbCfg.storageKind);
                input.style.cssText = `
                    width: 17px !important;
                    height: 17px !important;
                    flex: 0 0 auto !important;
                    cursor: pointer !important;
                    accent-color: ${cfg.buttonBg || '#3b82f6'} !important;
                `;
                const span = document.createElement('span');
                span.textContent = cbCfg.label;
                row.appendChild(input);
                row.appendChild(span);
                cbBox.appendChild(row);
                checkboxRefs.push({ cfg: cbCfg, input });
            });
            if (checkboxRefs.length > 0) {
                card.appendChild(cbBox);
            }
        }

        const closeBlockerAndRestoreScroll = () => {
            document.body.style.overflow = '';
            if (document.documentElement) document.documentElement.style.overflow = '';
            const currentEl = document.getElementById(targetId);
            if (currentEl) currentEl.remove();
        };

        const applyCheckboxPreferences = () => {
            const states = {};
            checkboxRefs.forEach(({ cfg: cbCfg, input }, idx) => {
                const key = cbCfg.key || cbCfg.id || `cb_${idx}`;
                states[key] = Boolean(input.checked);
                if (cbCfg.storageKey) {
                    writeSuppress(cbCfg.storageKey, cbCfg.storageKind || 'session', Boolean(input.checked));
                }
                if (typeof cbCfg.onChange === 'function') {
                    cbCfg.onChange(Boolean(input.checked));
                }
            });
            return states;
        };

        const buttonsSpec = Array.isArray(cfg.buttons) && cfg.buttons.length > 0
            ? cfg.buttons
            : [{
                text: cfg.buttonText || 'OK',
                bg: cfg.buttonBg || '#3b82f6',
                color: cfg.buttonTextCol || '#ffffff',
                closeOnClick: cfg.closeOnClick !== undefined ? cfg.closeOnClick : true,
                action: typeof cfg.buttonAction === 'function' ? cfg.buttonAction : () => window.location.reload()
            }];

        const btnGroup = document.createElement('div');
        btnGroup.style.cssText = `
            display: flex !important;
            flex-direction: column !important;
            gap: 10px !important;
            width: 100% !important;
        `;

        buttonsSpec.forEach((bSpec) => {
            const btnEl = document.createElement('button');
            btnEl.type = 'button';
            btnEl.textContent = bSpec.text || 'OK';
            btnEl.style.cssText = `
                width: 100% !important;
                background: ${bSpec.bg || cfg.buttonBg || '#3b82f6'} !important;
                color: ${bSpec.color || cfg.buttonTextCol || '#ffffff'} !important;
                border: ${bSpec.border || 'none'} !important;
                padding: 12px 20px !important;
                border-radius: 6px !important;
                font-weight: 600 !important;
                font-size: 15px !important;
                cursor: pointer !important;
            `;
            btnEl.onclick = () => {
                const cbStates = applyCheckboxPreferences();
                if (bSpec.closeOnClick !== false) {
                    closeBlockerAndRestoreScroll();
                }
                if (typeof bSpec.action === 'function') {
                    bSpec.action({ checkboxStates: cbStates, close: closeBlockerAndRestoreScroll });
                }
            };
            btnGroup.appendChild(btnEl);
        });

        card.appendChild(btnGroup);
        blocker.appendChild(card);
        (document.documentElement || document.body).appendChild(blocker);
    }
    
    /**
     * 🔎 Verifica se il browser corrente utilizza il motore Chromium/Blink.
     * @private
     * @returns {boolean} - 🟢 True se è Chromium, altrimenti false
     */
    _isChromiumEngine() {
        const ua = navigator.userAgent;
        const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
        const isMacSafari = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua);
        const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|CriOS|FxiOS/.test(ua);

        if (isIOS || isMacSafari || isSafari) return false;

        const hasUserAgentData = !!navigator.userAgentData;
        const isChromiumUA = /Chrome|Chromium|Edg|OPR|CriOS/.test(ua);

        return hasUserAgentData || isChromiumUA;
    }

    /**
     * 🌐 Configura i listener di rete online/offline.
     * @private
     */
    _setupNetworkListeners() {
        this._boundOnline = () => {
            this.onOnline();
        };

        this._boundOffline = () => {
            this.onOffline();
        };

        window.addEventListener('online', this._boundOnline);
        window.addEventListener('offline', this._boundOffline);

        if (!navigator.onLine) {
            this.onOffline();
        }
    }
    
    /** v4.5
     * 🐺 Watchdog Wipe Cache.
     * - Timeout su IndexedDB (mobile: open può restare appeso → busy forever).
     * - Al rientro in primo piano: check IMMEDIATO (1 fallimento basta), non solo poll 3×5s.
     * - Flag in-memory _isVaultArmed / _sessionSynced restano validi anche se localStorage è azzerato a caldo.
     * @private
     */
    _initCacheWatchdog() {
        this._watchdogFailures = 0;

        /**
         * 🔎 Apre PWA_Vault con timeout; distingue "assente" da "bloccato/timeout".
         * @returns {Promise<{db: IDBDatabase|null, missing: boolean, timedOut: boolean}>}
         */
        const openVaultDbProbe = () => new Promise((resolve) => {
            let settled = false;
            let upgradeSeen = false;
            const finish = (result) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(result);
            };
            const timer = setTimeout(() => {
                finish({ db: null, missing: false, timedOut: true });
            }, 2500);

            try {
                const req = indexedDB.open('PWA_Vault', 1);
                req.onupgradeneeded = () => {
                    upgradeSeen = true;
                    try { req.transaction.abort(); } catch (_) {}
                };
                req.onsuccess = () => {
                    const db = req.result;
                    if (upgradeSeen) {
                        try { db.close(); } catch (_) {}
                        // 🛡️ DB non esisteva: abort dell'upgrade → trattalo come missing
                        finish({ db: null, missing: true, timedOut: false });
                        return;
                    }
                    finish({ db, missing: false, timedOut: false });
                };
                req.onerror = () => {
                    finish({ db: null, missing: upgradeSeen, timedOut: false });
                };
                req.onblocked = () => {
                    // 📱 Su mobile un'altra scheda può bloccare: non è wipe, ma non bloccare il watchdog
                    finish({ db: null, missing: false, timedOut: true });
                };
            } catch (_) {
                finish({ db: null, missing: false, timedOut: true });
            }
        });

        /**
         * 🔑 Verifica presenza wrapped_master_key (timeout breve).
         * @param {IDBDatabase} db
         * @returns {Promise<boolean>}
         */
        const hasWrappedKey = (db) => new Promise((resolve) => {
            let done = false;
            const doneOnce = (v) => {
                if (done) return;
                done = true;
                clearTimeout(t);
                try { db.close(); } catch (_) {}
                resolve(v);
            };
            const t = setTimeout(() => doneOnce(false), 2000);
            try {
                const tx = db.transaction('keys', 'readonly');
                const store = tx.objectStore('keys');
                const req = store.get('wrapped_master_key');
                req.onsuccess = () => doneOnce(!!req.result);
                req.onerror = () => doneOnce(false);
                tx.onabort = () => doneOnce(false);
            } catch (_) {
                doneOnce(false);
            }
        });

        const runWatchdogCheck = async (isImmediate = false) => {
            // 🛡️🐺 Salta il controllo se è in corso sync, purga, cambio PIN o se il wipe è già confermato
            if (!('caches' in window) || this._isSyncing || this._isPurging || this._wipeConfirmed || this._isChangingPin || this.vaultManager?._isChangingPin) return;

            try {
                let everSynced = false;
                try {
                    everSynced = localStorage.getItem('panzer_has_ever_synced') === 'true';
                } catch (_) {
                    everSynced = false;
                }
                // 🧠 In-memory: dopo un clear "a caldo" di localStorage la sessione sa ancora di essere armata
                const wasArmed = everSynced || this._isVaultArmed || this._sessionSynced;

                const probe = await openVaultDbProbe();

                if (probe.timedOut) {
                    // 📱 Timeout/blocked: non è prova di wipe; al prossimo ciclo si riprova
                    if (wasArmed && isImmediate) {
                        this.onLogMessage('warn', '⚠️🐺 SDK: Probe IndexedDB in timeout/blocked al rientro — ritento al prossimo ciclo.');
                    }
                    return;
                }

                if (probe.missing || !probe.db) {
                    if (wasArmed) {
                        throw new Error('Database IndexedDB distrutto o assente dopo sincronizzazione.');
                    }
                    return;
                }

                const hasVault = await hasWrappedKey(probe.db);

                // 🛡️ Se non c'è il caveau MA l'app era già stata sincronizzata in passato, è un WIPE!
                if (!hasVault) {
                    if (wasArmed) {
                        throw new Error('Caveau IndexedDB svuotato o rimosso dopo la sincronizzazione.');
                    }
                    return; // Altrimenti è davvero il setup iniziale
                }

                if (!wasArmed) {
                    return;
                }

                // 🔍 Controllo integrità stiva Cache
                const keys = await caches.keys();
                keys.sort((a, b) => b.localeCompare(a, undefined, { numeric: true })); // prima la versione più recente
                let targetCacheName = keys.find(k => k.startsWith(this.cacheNamePrefix));
                if (!targetCacheName) {
                    targetCacheName = keys.find(k => k.startsWith('PA_PANZER_ENGINE_v'));
                }

                if (!targetCacheName) {
                    throw new Error('Stiva Cache rimossa dal browser.');
                }

                const cache = await caches.open(targetCacheName);
                const cacheKeys = await cache.keys();

                if (cacheKeys.length === 0) {
                    throw new Error('Stiva_vuota.');
                }

                this._watchdogFailures = 0;

            } catch (e) {
                // 🛡️ TOCTOU: un check già in volo non deve scattare durante purga volontaria / wipe già confermato
                if (this._isPurging || this._wipeConfirmed || this._isSyncing || this._isChangingPin || this.vaultManager?._isChangingPin) {
                    return;
                }

                this._watchdogFailures++;
                this.onLogMessage('warn', `⚠️🐺 SDK: Anomalia Cache ⚠️🗄️ Retry (${this._watchdogFailures}/3) -> [${e.message}]`);

                // 🛡️ Scatta se: check immediato (foreground/pageshow) OPPURE 3 fallimenti consecutivi sul poll.
                // Su mobile i timer in background sono congelati: senza isImmediate il popup non compariva.
                if (isImmediate || this._watchdogFailures >= 3) {
                    // 🛑🐺 Blocca ulteriori cicli del Watchdog una volta confermato il wipe
                    // (ri-check immediato: evita doppio popup se la purga manuale è partita nel frattempo)
                    if (this._isPurging || this._wipeConfirmed) return;
                    this._wipeConfirmed = true;
                    if (this._watchdogInterval) {
                        clearInterval(this._watchdogInterval);
                        this._watchdogInterval = null;
                    }
                    this.onLogMessage('error', `🚨🐺 SDK: Cancellazione stiva confermata -> [${e.message}]`);

                    // 🧹 Allineato alla purga volontaria: azzera TUTTI i flag di sessione subito,
                    // non solo al click del blocker (evita race con initVaultCheck / modale PIN).
                    this._sessionSynced = false;
                    this._isVaultArmed = false;
                    this._isSyncing = false;
                    this._watchdogFailures = 0;
                    try {
                        sessionStorage.removeItem('panzer_active_session');
                        localStorage.removeItem('panzer_has_ever_synced');
                        localStorage.removeItem('panzer_vault_synced');
                    } catch (_) {}

                    try {
                        await new Promise((res) => {
                            const req = indexedDB.deleteDatabase('PWA_Vault');
                            req.onsuccess = () => res();
                            req.onerror = () => res();
                            req.onblocked = () => res();
                        });
                    } catch (err) {}

                    // 🔒 SW: azzera Master Key in RAM (prima mancava nel path forzato → chiave stale fino a reload)
                    try {
                        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
                            navigator.serviceWorker.controller.postMessage({ type: 'LOCK_VAULT' });
                        }
                    } catch (_) {}

                    // 🧹🛡️ Chiude eventuali modali subordinati prima di mostrare il blocker di wipe
                    this._dismissSubordinateModals();
                    // 🛡️ Ultimo guard: se nel frattempo è partita la purga manuale, non sovrapporre i popup
                    if (this._isPurging) return;
                    this._showCacheWipeBlocker();
                }
            }
        };

        let busy = false;
        let busySince = 0;
        const BUSY_STALE_MS = 8000; // 📱 se un check resta appeso, sblocca il watchdog

        const runOnce = async (immediate = false) => {
            const now = Date.now();
            if (busy) {
                if (busySince && (now - busySince) > BUSY_STALE_MS) {
                    busy = false;
                    busySince = 0;
                } else {
                    return;
                }
            }
            busy = true;
            busySince = now;
            try {
                await runWatchdogCheck(immediate);
            } finally {
                busy = false;
                busySince = 0;
            }
        };

        // Avvio intervallo a 5 secondi (poll soft: 3 fallimenti)
        this._watchdogInterval = setInterval(() => { runOnce(false); }, 5000);

        // 📱 Desktop+mobile: al rientro in primo piano verifica SUBITO (1 anomalia → blocker)
        const onForegroundProbe = (source) => {
            if (document.visibilityState && document.visibilityState !== 'visible') return;
            this.onLogMessage('info', `👁️ SDK: PWA attiva (${source}). Verifica stiva immediata...`);
            runOnce(true);
        };

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') onForegroundProbe('visibilitychange');
        });
        window.addEventListener('pageshow', () => onForegroundProbe('pageshow'));
        window.addEventListener('focus', () => onForegroundProbe('focus'));
    }

    /**
     * 🚨 Mostra il blocker in caso di azzeramento anomalo della cache.
     * @private
     */
    _showCacheWipeBlocker() {
        this._renderModalBlocker(this.cacheWipeBlocker);
    }
    
    /**
     * ✅ Mostra il blocker di successo in seguito a purga volontaria.
     * @private
     */
    _showPurgeSuccessBlocker() {
        this._renderModalBlocker(this.purgeSuccessBlocker);
    }

    /**
     * 🔍 Rileva la versione attiva della cache nel browser.
     * @param {string} namecache - 🏷️ Nome base della cache
     * @param {string} fallbackVersion - 📦 Versione di fallback
     * @returns {Promise<string>} - 🏷️ Nome completo della cache attiva
     */
    async _detectActiveCacheVersion(namecache = this.cacheNamePrefix, fallbackVersion = '') {
        if (!('caches' in window)) return (namecache + fallbackVersion);
        try {
            const keys = await caches.keys();
            const targetKey = keys.sort((a, b) => b.localeCompare(a, undefined, { numeric: true })).find(k => k.startsWith(namecache));
            if (targetKey) {
                const match = targetKey.match(/v(.+)$/);
                if (match && match[1]) {
                    this.onLogMessage('info', `🔍🗄️ SDK: Trovata stiva attiva nel browser -> [ ${targetKey} ]`);
                    return (namecache + match[1]);
                }
            }
        } catch (e) {
            this.onLogMessage('warn', `⚠️🔎🗄️ SDK: Errore durante la scansione delle cache: ${e.message}`);
        }
        return (namecache + fallbackVersion);
    }

    /**
     * 🪖 Registra il Service Worker.
     * @private
     */
    async _registerSW() {
        if ('serviceWorker' in navigator) {
            try {
                const swUrl = new URL(this.swPath, window.location.origin + this.scope).href;
                await navigator.serviceWorker.register(swUrl, { scope: this.scope });
                this.onLogMessage('success', '✅ SW ⚙️🪖 Core_Panzer registrato con successo.');
            } catch (err) {
                this.onLogMessage('warn', `⚠️ Registrazione SW non completata: ${err.message}`);
            }
        } else {
            this.onLogMessage('error', '❌ SW non supportato da questo browser. 🌐🚫');
        }
    }

    /**
     * 📨 Configura il bridge di messaggistica IPC con il Service Worker.
     * @private
     */
    _setupMessageBridge() {
        if (!('serviceWorker' in navigator)) return;

        this._boundMessage = (event) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            // 🛡️ Messaggi di sync in ritardo: non devono "resuscitare" i flag dopo purga/wipe
            if ((this._isPurging || this._wipeConfirmed) && String(data.type).startsWith('SYNC_')) return;

            // 📡 Inoltra TUTTI i messaggi SW al layer osservabilità (code, outbox, vault status, …)
            try {
                if (this.observability && typeof this.observability.ingestSwMessage === 'function') {
                    this.observability.ingestSwMessage(event);
                }
            } catch (_) {}

            if (String(data.type).startsWith('SYNC_')) {
                this._syncRequestedAt = 0;
                this._lastSyncMsgAt = Date.now();
            }

            switch (data.type) {
                case 'SYNC_START':
                    this._isSyncing = true;
                    if (this._syncTimeoutTimer) clearTimeout(this._syncTimeoutTimer);
                    this._syncTimeoutTimer = setTimeout(() => {
                        this._isSyncing = false;
                        this.onLogMessage('warn', '⚠️ SDK: Timeout di sicurezza sincronizzazione scaduto. Watchdog Wipecache riattivato.');
                    }, 180000);
                    
                    this.onSyncStart({ total: data.total || 0 });
                    this.onLogMessage('sync', '🚀 SW: Sincronizzazione e cifratura Bunker avviate...');
                    break;

                case 'SYNC_PROGRESS':
                    if (this._syncTimeoutTimer) {
                        clearTimeout(this._syncTimeoutTimer);
                        this._syncTimeoutTimer = setTimeout(() => {
                            this._isSyncing = false;
                            this.onLogMessage('warn', '⚠️ SDK: Timeout di sicurezza sincronizzazione scaduto. Watchdog Wipecache riattivato.');
                        }, 180000);
                    }

                    if (data.details) {
                        const percent = data.details.percent || 0;
                        const now = performance.now();
                        if (percent === 100 || (now - this.lastUiUpdate >= 25)) {
                            this.lastUiUpdate = now;
                            this.onProgress(data.details);
                        }
                    }
                    break;

                case 'SYNC_END':
                    if (this._syncTimeoutTimer) clearTimeout(this._syncTimeoutTimer);
                    this._sessionSynced = true;
                    this._isVaultArmed = true;
                    sessionStorage.setItem('panzer_active_session', 'true');
                    localStorage.setItem('panzer_has_ever_synced', 'true');
                    this._isSyncing = false;
                    this.onLogMessage('success', '✅🗄️ Sincronizzazione e cifratura Bunker completate dal 🪖 Service-Worker !');
                    this.onComplete(data.details || {});
                    this.lastUiUpdate = 0;
                    break;

                case 'SYNC_RETRY':
                    if (this._syncTimeoutTimer) clearTimeout(this._syncTimeoutTimer);
                    this._isSyncing = false;
                    this.onSyncRetry(data);
                    this.onLogMessage('warn', data.error === 'VAULT_LOCKED' ? '🔒 SW: Caveau chiuso. Sblocca e ripeti la sincronizzazione.'
                        : data.error === 'BAD_REQUEST' ? '⚠️📨 SW: Richiesta di sincronizzazione non valida.'
                        : '⚠️🌐 SW: Rete assente o instabile. In attesa di riconnessione... 🔄');
                    this.lastUiUpdate = 0;
                    break;

                    case 'CORE_UPDATE_RELOAD':
                        this.onLogMessage('warn', '🔄 SW: Aggiornamento critico ⚙️CORE rilevato. Ricaricamento in corso... 🔄');
                        if (data.msg !== 'DESTROY_ALL_CACHE' && this.isSyncActive()) this._rememberPendingSync();
                        if (data.msg === 'DESTROY_ALL_CACHE') {
                            // 🧹 Pulizia totale dei flag locali di sessione e installazione
                            sessionStorage.removeItem('panzer_active_session');
                            localStorage.removeItem('panzer_has_ever_synced');
                            localStorage.removeItem('panzer_vault_synced');
                            this._isVaultArmed = false;
                            this._wipeConfirmed = true; // il reload è già programmato
                            this.onError(new Error("Vault compromesso - Tabula rasa eseguita"));
                        }
                        setTimeout(function() {
                            window.location.reload();
                        }, 5000);
                        break;

                default:
                    break;
            }
        };

        navigator.serviceWorker.addEventListener('message', this._boundMessage);
    }

    /**
     * 🚦 True se un sync è appena stato richiesto o sta dando segni di vita (ultimi 60 s).
     * @returns {boolean}
     */
    isSyncActive() {
        const now = Date.now();
        if (this._isSyncing) return now - this._lastSyncMsgAt < 60000;
        return now - this._syncRequestedAt < 5000;
    }

    /** @private Ricorda nella scheda che il sync va ripreso dopo un ricaricamento. */
    _rememberPendingSync() {
        try { sessionStorage.setItem('panzer_pending_sync_v1', '1'); } catch (_) {}
    }

    /**
     * 🚀 Inizializza il database e invia i dati al Service Worker via postMessage.
     * @param {string} version - 🏷️ Versione del DB
     * @param {Object} manifestData - 📋 Dati del manifest
     * @param {string[]|null} [overrideCoreAssets=null] - 📦 Asset core sovrascritti
     */
    async initDB(version, manifestData, overrideCoreAssets = null) {
        if (this._isPurging || this._wipeConfirmed) return;
        if (this.isSyncActive()) {
            this.onLogMessage('info', '⏳ SDK: Sincronizzazione già in corso, richiesta duplicata ignorata.');
            return;
        }
        this.onLogMessage('sync', `🚀 SDK: Invio comando INIT_DB al 🪖 Service-Worker ( Versione: ${version} )...`);
        const effectiveCoreAssets = (overrideCoreAssets && Array.isArray(overrideCoreAssets))
            ? Object.freeze(overrideCoreAssets)
            : this.coreAssets;
            
        if (!('serviceWorker' in navigator)) {
            this.onLogMessage('error', '❌ 🪖 Cache/Service-Worker API non supportata nel browser.');
            this.onError(new Error('ServiceWorker unsupported'));
            return;
        }

        this._syncRequestedAt = Date.now(); // prenotato prima di ogni await: niente doppio INIT_DB
        try {
            await navigator.serviceWorker.ready;

            // Controller in arrivo (primo avvio): attesa breve prima di ricorrere al reload.
            if (!navigator.serviceWorker.controller) {
                await new Promise((resolve) => {
                    const done = () => {
                        clearTimeout(timer);
                        navigator.serviceWorker.removeEventListener('controllerchange', done);
                        resolve();
                    };
                    const timer = setTimeout(done, 1500);
                    navigator.serviceWorker.addEventListener('controllerchange', done);
                });
            }
            // La purga può essere partita durante l'attesa.
            if (this._isPurging || this._wipeConfirmed) return;
            
            if (!navigator.serviceWorker.controller) {
                this._rememberPendingSync();
                this.onLogMessage('warn', '⚠️🎮  Nessun controller attivo trovato. 🔄 Ricarico la pagina per stabilire il bridge...');
                window.location.reload();
                return;
            }

                        const themePayload = (this.uiTheme && typeof this.uiTheme === 'object') ? this.uiTheme : null;
            const safePayload = Object.freeze({
                type: 'INIT_DB',
                version: String(version),
                data: manifestData,
                overrideCoreAssets: effectiveCoreAssets,
                uiTheme: themePayload,
                defPlaceHolderLogo: this.defPlaceHolderLogo || (themePayload && themePayload.defPlaceHolderLogo) || ''
            });

            navigator.serviceWorker.controller.postMessage(safePayload);
            try {
                if (themePayload || this.defPlaceHolderLogo) {
                    navigator.serviceWorker.controller.postMessage(Object.freeze({
                        type: 'SET_UI_THEME',
                        uiTheme: themePayload || { defPlaceHolderLogo: this.defPlaceHolderLogo }
                    }));
                }
            } catch (_) {}

        } catch (err) {
            this._syncRequestedAt = 0;
            this.onLogMessage('error', `❌ 📨 Errore di comunicazione IPC con il 🪖 Service-Worker: ${err.message}`);
            this.onError(err);
        }
    }

    /** v2.0
     * 🗑️ Esegue la purga volontaria della stiva.
     */
    async purgeVault() {
        if (!('caches' in window)) return;
        try {
            // 🧹🛡️ Attiva i flag di purga/wipe e ferma il Watchdog SUBITO (sincrono)
            // per neutralizzare qualsiasi check già in volo e impedire il popup di wipe forzato.
            this._isPurging = true;
            this._wipeConfirmed = true;
            try {
                this.observability?.setPurging(true);
                this.observability?.setWipeConfirmed(true, 'purga_volontaria');
                this.observability?.resetLocalSyncCounters();
            } catch (_) {}
            // Il watchdog resta programmato ma è inerte con questi flag; se la purga fallisce riprende da solo.
            try { localStorage.setItem('panzer_purge_at_v1', String(Date.now())); } catch (_) {}
            this._dismissSubordinateModals();
            this.onLogMessage('warn', '🚨🗑️ SDK: Avvio purga volontaria e pulizia Cache & Caveau... 🗄️');
            
            this._sessionSynced = false;
            this._isVaultArmed = false;
            this._isSyncing = false;
            this._syncRequestedAt = 0;
            clearTimeout(this._syncTimeoutTimer);
            clearTimeout(this._incognitoBlockerTimer);
            try {
                sessionStorage.removeItem('panzer_active_session');
                localStorage.removeItem('panzer_has_ever_synced');
                localStorage.removeItem('panzer_vault_synced');
            } catch (_) {}

            // 🔒 Prima LOCK_VAULT (Master Key + session key IDB ancora leggibili dal SW),
            // poi distruzione storage client-side. Evita chiave stale in RAM e race con VAULT_LOCKED.
            try {
                if (navigator.serviceWorker && navigator.serviceWorker.controller) {
                    navigator.serviceWorker.controller.postMessage({ type: 'LOCK_VAULT' });
                }
            } catch (_) {}
            
            // 🧹 Elimina tutte le cache
            const keys = await caches.keys();
            await Promise.all(keys.map(key => caches.delete(key)));

            // 🧹 Elimina IndexedDB della stiva
            await new Promise((res) => {
                const req = indexedDB.deleteDatabase("PWA_Vault");
                req.onsuccess = () => res();
                req.onerror = () => res();
                req.onblocked = () => res();
            });

            // 🧹 Residui fuori da Cache e IndexedDB (DEV-ID, flag di sessione, avvisi silenziati)
            await this._wipeClientResidues();
        } catch (err) {
            // 🔄 Ripristina i flag solo se la purga fallisce prima del completamento
            this._isPurging = false;
            this._wipeConfirmed = false;
            this.onLogMessage('error', `❌🗑️ SDK: Errore durante la purga: ${err.message}`);
            return false;
        }
        this.onLogMessage('success', '✅🗑️ SDK: Purga volontaria completata con successo.');
        
        // 🛡️ Mantiene puliti i modali subordinati e mostra SOLO il blocker di purga volontaria
        // (_wipeConfirmed resta true così il path forzato non può aprire il secondo popup)
        this._dismissSubordinateModals();
        this._showPurgeSuccessBlocker();
        this.onPurgeComplete();
        return true;
    }

    /**
     * 🧹 Cancella i dati locali legati al caveau distrutto. Restano la preferenza auto-sync,
     * i flag di installazione PWA / controllo ambiente e il segnale di purga tra schede.
     * @private
     */
    async _wipeClientResidues() {
        // Ferma i timer del Vault: non devono riscrivere i flag dopo la cancellazione.
        this.vaultManager?.stopForPurge();
        const drop = (storage, keys) => keys.forEach((key) => {
            try { window[storage].removeItem(key); } catch (_) {}
        });
        drop('localStorage', [
            'panzer_browser_profile_salt_v1',
            'panzer_hidden_at_v1',
            'panzer_vault_locked_v1',
            'panzer_last_activity_v1',
            'pa_caveau_chiuso_suppress_7d_v1'
        ]);
        drop('sessionStorage', ['pa_caveau_chiuso_suppress_tab_v1', 'panzer_pending_sync_v1']);
        try { window.__panzerSuppressMem?.clear(); } catch (_) {}
        try {
            const root = await navigator.storage?.getDirectory?.();
            await root?.removeEntry('.panzer_profile_anchor.bin');
        } catch (_) {} // file assente o OPFS non disponibile
    }

    /**
     * 🕵️ Esegue il controllo ambientale per rilevare eventuali restrizioni o modalità incognito su Chromium.
     * @param {number} timeoutMs - ⏱️ Timeout espresso in millisecondi
     */
    async initPwaEnvironmentCheck(timeoutMs) {
        // 💓 Letto SUBITO (prima che parta l'heartbeat): ultimo segnale di vita di questa scheda, 0 se sessione nuova
        let prevAlive = 0;
        try {
            prevAlive = Number(sessionStorage.getItem('panzer_last_alive_v1') || '0') || 0;
        } catch (_) {}

        if (!('serviceWorker' in navigator)) return;

        if (!this._isChromiumEngine()) {
            this.onLogMessage('info', "🛡️ SDK: ⚙️🌐 Motore non-Chromium rilevato ( 🕵️ controllo Incognito bypassato ). ✅");
            return;
        }

        // ⏱️ Controlla prima la finestra di 60 minuti così non avvia timer/listener inutili se già verificato
        const savedPoint = localStorage.getItem('pwa_check_point');
        const now = Date.now();

        if (savedPoint !== null) {
            const diffMinutes = (now - parseInt(savedPoint, 10)) / (1000 * 60);
            if (diffMinutes > 60) return;
        } else {
            try {
                localStorage.setItem('pwa_check_point', String(now));
            } catch (e) {}
        }

        const pwaEventRace = new Promise((resolve) => {
            const timer = setTimeout(() => {
                if (this._boundBeforeInstallPrompt) {
                    window.removeEventListener('beforeinstallprompt', this._boundBeforeInstallPrompt);
                    this._boundBeforeInstallPrompt = null;
                }
                resolve(false);
            }, timeoutMs);

            this._boundBeforeInstallPrompt = (e) => {
                clearTimeout(timer);
                if (this._boundBeforeInstallPrompt) {
                    window.removeEventListener('beforeinstallprompt', this._boundBeforeInstallPrompt);
                    this._boundBeforeInstallPrompt = null;
                }
                e.preventDefault();
                window.deferredPrompt = e;
                resolve(true);
            };
            window.addEventListener('beforeinstallprompt', this._boundBeforeInstallPrompt);
        });

        let installEventTriggered = await pwaEventRace;
        const PWAisInstall = localStorage.getItem('pwa_app_Isinstall');

        if (!installEventTriggered) {
            if (!PWAisInstall) {
                const isInstalledPwa = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']
                    .some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches);
                if (!isInstalledPwa) {
                    // 🔄 Alla riapertura scheda/PWA su Chrome mobile beforeinstallprompt può mancare senza essere in Incognito
                    // 🛠️ FIX: prima 'panzer_last_alive_v1' non veniva mai scritto → prevAlive sempre 0 → bypass SEMPRE attivo
                    // e il blocker Incognito non compariva mai. Ora un contesto di "riapertura" richiede che la stiva sia già
                    // stata sincronizzata in passato (in una finestra Incognito nuova il localStorage è vuoto) e che la
                    // scheda non abbia dato segni di vita negli ultimi 4 s.
                    let isReopenContext = false;
                    try {
                        const everSynced = localStorage.getItem('panzer_has_ever_synced') === 'true';
                        if (everSynced && (!prevAlive || (Date.now() - prevAlive) > 4000)) {
                            isReopenContext = true;
                        }
                    } catch (_) {}

                    if (isReopenContext) {
                        this.onLogMessage('info', "🛡️ SDK: 🔄🕵️ Riapertura rilevata senza beforeinstallprompt ( blocker Incognito bypassato ! ).");
                        return;
                    }

                    this.onLogMessage('warn', "🛡️ SDK: ✅🕵️ Rilevata modalità Incognito / Sandbox su Chromium.");
                    // ⏳ Fallback di 3s prima di attivare il blocker.
                    if (this._incognitoBlockerTimer) {
                        clearTimeout(this._incognitoBlockerTimer);
                    }
                    this._incognitoBlockerTimer = setTimeout(() => {
                        this._showIncognitoBlocker();
                    }, 3000);
                }
            } else {
                this.onLogMessage('info', "🛡️ SDK: Utente No Incognito Mode ! 🕵️✅");
            }
        } else {
            this.onLogMessage('info', "🛡️ SDK: Utente No Incognito Mode ! 🕵️✅");
        }
    }

    /**
     * 🕵️⚠️ Mostra il blocker in caso di rilevamento della modalità incognito.
     * @private
     */
    _showIncognitoBlocker() {
        // 🧹 Il blocker Incognito ha la precedenza: chiude il modale PIN (es. "Crea Caveau") e la card "Caveau Chiuso"
        this._dismissSubordinateModals();
        this._renderModalBlocker(this.incognitoBlocker);
    }

    /**
     * 💓 Scrive periodicamente un segnale di vita della scheda in sessionStorage
     * (usato da initPwaEnvironmentCheck per distinguere reload/riapertura da una sessione nuova).
     * @private
     */
    _startAliveHeartbeat() {
        const beat = () => {
            try { sessionStorage.setItem('panzer_last_alive_v1', String(Date.now())); } catch (_) {}
        };
        beat();
        this._aliveInterval = setInterval(beat, 2000);
        this._boundPageHide = beat;
        window.addEventListener('pagehide', this._boundPageHide);
    }


    /* ----------------------------------------------------------------------
     * 📡🧭 OBSERVABILITY API (v2.5) — proxy verso this.observability
     * Mantiene compatibilità: se enableObservability:false, metodi no-op sicuri.
     * ------------------------------------------------------------------- */

    /**
     * ⏳ Quanti download devono ancora essere eseguiti nel ciclo sync.
     * @returns {number}
     */
    getPendingDownloads() {
        return this.observability ? this.observability.getPendingDownloads() : 0;
    }

    /**
     * 📬 Quanti upload sono ancora in coda verso il server (outbox Smart Upload).
     * @returns {number}
     */
    getPendingUploads() {
        return this.observability ? this.observability.getPendingUploads() : 0;
    }

    /**
     * 📦 Riepilogo code download + upload.
     * @returns {{downloads: Object, uploads: Object}}
     */
    getQueueSummary() {
        if (this.observability) return this.observability.getQueueSummary();
        return {
            downloads: { pendingDownloads: 0, inFlightDownloads: 0, completedDownloads: 0, failedDownloads: 0, retryQueue: 0 },
            uploads: { pending: 0, inFlight: 0, failed: 0, deferred: 0, sent: 0 }
        };
    }

    /**
     * 🧭 Snapshot operativo completo (sync, outbox, vault, cache, runtime, security).
     * @param {Object} [opts]
     * @param {boolean} [opts.refresh=false]
     * @returns {Promise<Object>}
     */
    async getOperationalState(opts) {
        if (this.observability) return this.observability.getOperationalState(opts);
        return { schemaVersion: 1, updatedAt: Date.now(), note: 'observability_disabled' };
    }

    /**
     * 🔄 Solo stato sync.
     * @param {Object} [opts]
     * @returns {Promise<Object>}
     */
    async getSyncStatus(opts) {
        if (this.observability) return this.observability.getSyncStatus(opts);
        return { active: this._isSyncing, phase: this._isSyncing ? 'download' : 'idle', percent: 0 };
    }

    /**
     * 🔐 Solo stato vault (osservabilità + timer locali).
     * @param {Object} [opts]
     * @returns {Promise<Object>}
     */
    async getVaultStatus(opts) {
        if (this.observability) return this.observability.getVaultStatus(opts);
        const t = this.vaultManager?.getRemainingTimes?.() || { idleMs: 0, ttlMs: null };
        return { unlocked: false, remainingIdleMs: t.idleMs, remainingSessionMs: t.ttlMs };
    }

    /**
     * 🏥 Health report ok|degraded|critical.
     * @param {Object} [opts]
     * @returns {Promise<Object>}
     */
    async getHealthReport(opts) {
        if (this.observability) return this.observability.getHealthReport(opts);
        return { level: 'ok', issues: ['observability_disabled'], generatedAt: Date.now() };
    }

    /**
     * 📜 Export log ring non sensibili.
     * @returns {Array}
     */
    exportObsLogs() {
        return this.observability ? this.observability.exportLogs() : [];
    }

    /**
     * 🔔 Iscrizione eventi osservabilità (sync:progress, outbox:changed, …).
     * @param {string} event
     * @param {Function} fn
     * @returns {Function} off
     */
    onObs(event, fn) {
        if (this.observability) return this.observability.on(event, fn);
        return () => {};
    }

    /**
     * 🔕 Disiscrizione eventi osservabilità.
     * @param {string} event
     * @param {Function} fn
     * @returns {void}
     */
    offObs(event, fn) {
        if (this.observability) this.observability.off(event, fn);
    }

    /**
     * ⏸️ Pausa sync (se supportato dal SW).
     * @returns {Promise<Object>}
     */
    async pauseSync() {
        return this.observability ? this.observability.pauseSync() : { ok: false, code: 'OBS_OFF' };
    }

    /**
     * ▶️ Resume sync.
     * @returns {Promise<Object>}
     */
    async resumeSync() {
        return this.observability ? this.observability.resumeSync() : { ok: false, code: 'OBS_OFF' };
    }

    /**
     * 🛑 Cancel sync.
     * @returns {Promise<Object>}
     */
    async cancelSync() {
        return this.observability ? this.observability.cancelSync() : { ok: false, code: 'OBS_OFF' };
    }

    /**
     * 📤 Flush outbox upload.
     * @returns {Promise<Object>}
     */
    async flushOutbox() {
        return this.observability ? this.observability.flushOutbox() : { ok: false, code: 'OBS_OFF' };
    }

    /**
     * 🔄 Retry upload falliti.
     * @returns {Promise<Object>}
     */
    async retryFailedUploads() {
        return this.observability ? this.observability.retryFailedUploads() : { ok: false, code: 'OBS_OFF' };
    }

    /**
     * 🧪 Label umana code (per badge UI).
     * @returns {string}
     */
    formatQueueLabel() {
        return this.observability ? formatQueueLabel(this.observability) : '';
    }


}


/* ============================================================================
 * 📡🧭 PANZER OBSERVABILITY LAYER (integrato in SDK v2.5.0.0)
 * Facciata code download/upload + eventi + health — vedi changelog v3 layer / SDK 2.5
 * ========================================================================== */

/**
 * ⚙️🪖🛡️ PanzerSDK Observability & Control Layer — v3.0.0
 *
 * 👤 Autore: Valentino Aglianó
 * 📜 License: EUPL-1.2
 *
 * 🎯 SCOPO
 * Facciata professionale di osservabilità e controllo sul Service Worker Panzer.
 * Espone a QUALSIASI interfaccia grafica:
 *   - quanti download devono ancora essere eseguiti
 *   - quanti upload sono ancora in coda verso il server
 *   - fase sync, percentuali, ETA, profili di rete
 *   - stato vault / sessione / PRF / cache / watchdog
 *   - eventi tipizzati + snapshot on-demand + comandi
 *
 * 🔗 INTEGRAZIONE
 * - Usare insieme a SDK.js (PanzerVaultManager + PanzerSDK base) e ServiceWorker.js
 * - Il SW deve emettere SYNC_PROGRESS arricchito e rispondere a GET_OPERATIONAL_STATUS
 * - Se l'outbox upload non è ancora implementato nel SW → contatori a 0, shape già stabili
 *
 * 🧩 CONTRATTO UI
 * 1) Minimal  → percent, pendingDownloads, unlocked, online
 * 2) Operator → code, falliti, retry, ETA, profilo rete, tentativi PIN/PRF
 * 3) Admin    → getHealthReport(), export log, versioni cache
 */

/* ============================================================================
 * 📦 TIPI / TYPEDEFS (JSDoc) — contratto stabile verso la GUI
 * ========================================================================== */

/**
 * 🧱 @typedef {'idle'|'scan'|'download'|'encrypt'|'store'|'finalize'|'retry_wait'|'paused'|'cancelled'|'error'} SyncPhase
 * Fasi del ciclo di sincronizzazione Bunker.
 */

/**
 * 🌐 @typedef {'Ultrafast'|'Fast'|'Medium'|'Low'|'Verylow'|string|null} NetworkProfile
 * Profilo di rete adattivo usato dal Service Worker.
 */

/**
 * 📥 @typedef {Object} DownloadQueueState
 * @property {number} pendingDownloads   - ⏳ Asset ancora da scaricare
 * @property {number} inFlightDownloads  - 🚀 Download paralleli in corso
 * @property {number} completedDownloads - ✅ Download completati in questo ciclo
 * @property {number} failedDownloads    - ❌ Download falliti (non ancora in retry o definitivi)
 * @property {number} retryQueue         - 🔄 Elementi in coda di ritentativo
 */

/**
 * 📤 @typedef {Object} OutboxState
 * Coda upload verso server (outbox). Se non implementata nel SW → enabled:false e zeri.
 * @property {boolean} enabled
 * @property {number} pending            - 📬 Ancora da inviare
 * @property {number} inFlight           - 🚀 In invio
 * @property {number} sent               - ✅ Inviati con successo (sessione / totale esposto dal SW)
 * @property {number} failed             - ❌ Falliti
 * @property {number} deferred           - 🧊 Rimandati (offline / rate-limit)
 * @property {number|null} nextAttemptAt - ⏱️ Timestamp prossimo tentativo automatico
 * @property {Array<{id:string,type:string,createdAt:number,attempts:number,lastError?:string}>} [items]
 */

/**
 * 📊 @typedef {Object} SyncTotals
 * @property {number} assetsPlanned
 * @property {number} assetsDone
 * @property {number} assetsFailed
 * @property {number} assetsSkipped
 * @property {number|null} bytesPlanned
 * @property {number} bytesDone
 */

/**
 * 🔄 @typedef {Object} SyncState
 * @property {boolean} active
 * @property {SyncPhase} phase
 * @property {number} syncId
 * @property {number|null} startedAt
 * @property {number} updatedAt
 * @property {SyncTotals} totals
 * @property {DownloadQueueState} queue
 * @property {{path:string,attempt:number,maxAttempts:number,profile:NetworkProfile}|null} [current]
 * @property {number|null} etaMs
 * @property {number} percent
 * @property {{code:string,message:string,path?:string}|null} [lastError]
 */

/**
 * 🔐 @typedef {Object} VaultState
 * @property {boolean} configured
 * @property {boolean} unlocked
 * @property {boolean} prfEnabled
 * @property {boolean} prfLocked
 * @property {number|null} pinAttemptsLeft
 * @property {number|null} prfAttemptsLeft
 * @property {boolean} rateLimited
 * @property {number} rateLimitWaitMs
 * @property {number|null} remainingSessionMs
 * @property {number} remainingIdleMs
 * @property {string} [lockReason]
 * @property {boolean} silentLock
 */

/**
 * 🗄️ @typedef {Object} CacheState
 * @property {string|null} bunkerName
 * @property {string|null} userCacheName
 * @property {boolean} userCacheEnabled
 * @property {number|null} bunkerEntries
 * @property {number|null} userCacheEntries
 * @property {number|null} lastTtlCleanAt
 * @property {'ok'|'missing'|'wiped'|'unknown'} integrity
 */

/**
 * ⚙️ @typedef {Object} RuntimeState
 * @property {'controlled'|'ready_no_controller'|'unsupported'|'error'} swState
 * @property {string} scope
 * @property {boolean} online
 * @property {boolean|null} realOnline
 * @property {NetworkProfile} networkProfile
 * @property {boolean} logicEnabled
 * @property {boolean} pendingCoreReload
 */

/**
 * 🛡️ @typedef {Object} SecurityState
 * @property {number} watchdogFailures
 * @property {boolean} wipeConfirmed
 * @property {boolean} purging
 * @property {string} [lastAnomaly]
 * @property {number} [lastLockAt]
 * @property {number} [lastUnlockAt]
 */

/**
 * 🧭 @typedef {Object} OperationalState
 * Snapshot completo leggibile da qualsiasi GUI.
 * @property {number} schemaVersion
 * @property {number} updatedAt
 * @property {SyncState} sync
 * @property {OutboxState} outbox
 * @property {VaultState} vault
 * @property {CacheState} cache
 * @property {RuntimeState} runtime
 * @property {SecurityState} security
 */

/**
 * 🏥 @typedef {Object} HealthReport
 * @property {'ok'|'degraded'|'critical'} level
 * @property {string[]} issues
 * @property {OperationalState} state
 * @property {number} generatedAt
 */

/**
 * 🎛️ @typedef {Object} CommandResult
 * @property {boolean} ok
 * @property {string} [code]
 * @property {string} [message]
 * @property {OperationalState} [state]
 */

/* ============================================================================
 * 🏭 FACTORY STATO DI DEFAULT (immutabile come template)
 * ========================================================================== */

/**
 * 🧬 Crea uno stato operativo “pulito” di partenza.
 * Usato all’avvio e al reset post-purge / post-wipe.
 * @returns {OperationalState}
 */
function createDefaultOperationalState() {
    const now = Date.now();
    return {
        schemaVersion: 1,
        updatedAt: now,
        sync: {
            active: false,
            phase: 'idle',
            syncId: 0,
            startedAt: null,
            updatedAt: now,
            totals: {
                assetsPlanned: 0,
                assetsDone: 0,
                assetsFailed: 0,
                assetsSkipped: 0,
                bytesPlanned: null,
                bytesDone: 0
            },
            queue: {
                pendingDownloads: 0,
                inFlightDownloads: 0,
                completedDownloads: 0,
                failedDownloads: 0,
                retryQueue: 0
            },
            current: null,
            etaMs: null,
            percent: 0,
            lastError: null
        },
        outbox: {
            enabled: false,
            pending: 0,
            inFlight: 0,
            sent: 0,
            failed: 0,
            deferred: 0,
            nextAttemptAt: null,
            items: []
        },
        vault: {
            configured: false,
            unlocked: false,
            prfEnabled: false,
            prfLocked: false,
            pinAttemptsLeft: null,
            prfAttemptsLeft: null,
            rateLimited: false,
            rateLimitWaitMs: 0,
            remainingSessionMs: null,
            remainingIdleMs: 0,
            lockReason: undefined,
            silentLock: false
        },
        cache: {
            bunkerName: null,
            userCacheName: null,
            userCacheEnabled: true,
            bunkerEntries: null,
            userCacheEntries: null,
            lastTtlCleanAt: null,
            integrity: 'unknown'
        },
        runtime: {
            swState: ('serviceWorker' in navigator) ? 'ready_no_controller' : 'unsupported',
            scope: '/',
            online: (typeof navigator !== 'undefined') ? navigator.onLine : true,
            realOnline: null,
            networkProfile: null,
            logicEnabled: false,
            pendingCoreReload: false
        },
        security: {
            watchdogFailures: 0,
            wipeConfirmed: false,
            purging: false,
            lastAnomaly: undefined,
            lastLockAt: undefined,
            lastUnlockAt: undefined
        }
    };
}

/* ============================================================================
 * 📢 EVENT BUS LEGGERO (pub/sub tipizzato)
 * ========================================================================== */

/**
 * 📡 Mini event-emitter senza dipendenze esterne.
 * Permette a qualsiasi GUI di iscriversi senza conoscere l’IPC del SW.
 */
class PanzerEventBus {
    constructor() {
        /** @private @type {Map<string, Set<Function>>} */
        this._handlers = new Map();
    }

    /**
     * 🔔 Registra un listener per un evento tipizzato.
     * @param {string} event - Es. 'sync:progress', 'outbox:changed', 'vault:locked'
     * @param {Function} fn - Callback (payload) => void
     * @returns {Function} Funzione `off` per disiscriversi
     */
    on(event, fn) {
        if (typeof event !== 'string' || typeof fn !== 'function') {
            return () => {};
        }
        if (!this._handlers.has(event)) {
            this._handlers.set(event, new Set());
        }
        this._handlers.get(event).add(fn);
        return () => this.off(event, fn);
    }

    /**
     * 🔕 Rimuove un listener.
     * @param {string} event
     * @param {Function} fn
     * @returns {void}
     */
    off(event, fn) {
        const set = this._handlers.get(event);
        if (!set) return;
        set.delete(fn);
        if (set.size === 0) this._handlers.delete(event);
    }

    /**
     * 📣 Emette un evento a tutti i listener registrati.
     * Errori nei callback non spezzano gli altri listener.
     * @param {string} event
     * @param {*} [payload]
     * @returns {void}
     */
    emit(event, payload) {
        const set = this._handlers.get(event);
        if (!set || set.size === 0) return;
        for (const fn of Array.from(set)) {
            try {
                fn(payload);
            } catch (err) {
                // 🪵 Non propagare errori UI nel cuore dell’SDK
                if (typeof console !== 'undefined' && console.warn) {
                    console.warn('⚠️📡 PanzerEventBus: listener error on', event, err);
                }
            }
        }
    }

    /**
     * 🧹 Rimuove tutti i listener (destroy istanza).
     * @returns {void}
     */
    clear() {
        this._handlers.clear();
    }
}

/* ============================================================================
 * 🧠 CORE — PanzerObservabilitySDK
 * ========================================================================== */

/**
 * 🪖 Classe principale di osservabilità e controllo.
 *
 * 💡 Uso tipico:
 * ```js
 * import { PanzerObservabilitySDK } from './PanzerSDK_Observability_v3.js';
 * const obs = new PanzerObservabilitySDK({ scope: '/', onLogMessage: console.log });
 * obs.attach(); // collega bridge SW + rete
 * obs.on('sync:progress', (p) => updateUI(p.queue.pendingDownloads));
 * const n = obs.getPendingDownloads();
 * ```
 */
export class PanzerObservabilitySDK {
    /**
     * 🏗️ Costruisce il layer di osservabilità.
     * @param {Object} [options]
     * @param {string} [options.scope='/'] - 🌐 Scope PWA (allineato al SW)
     * @param {string} [options.cacheNamePrefix='PA_PANZER_ENGINE_v'] - 📌 Prefisso cache Bunker
     * @param {number} [options.statusTimeoutMs=2500] - ⏱️ Timeout richieste status al SW
     * @param {number} [options.progressThrottleMs=120] - 🎚️ Coalescing eventi progress verso la UI
     * @param {Function} [options.onLogMessage] - 🪵 (level, msg) => void
     * @param {Object} [options.hostSdk] - 🔗 Istanza PanzerSDK base (opzionale, per vault/timer)
     */
    constructor(options = {}) {
        /** @private */
        this.scope = typeof options.scope === 'string' ? options.scope : '/';
        /** @private */
        this.cacheNamePrefix = typeof options.cacheNamePrefix === 'string'
            ? options.cacheNamePrefix
            : 'PA_PANZER_ENGINE_v';
        /** @private */
        this.statusTimeoutMs = Number.isFinite(options.statusTimeoutMs) ? options.statusTimeoutMs : 2500;
        /** @private */
        this.progressThrottleMs = Number.isFinite(options.progressThrottleMs) ? options.progressThrottleMs : 120;
        /** @private */
        this.onLogMessage = typeof options.onLogMessage === 'function'
            ? options.onLogMessage
            : () => {};
        /** @private @type {Object|null} */
        this.hostSdk = options.hostSdk || null;

        /** @private @type {OperationalState} */
        this._state = createDefaultOperationalState();
        this._state.runtime.scope = this.scope;

        /** @private */
        this._bus = new PanzerEventBus();

        /** @private @type {Function|null} */
        this._boundSwMessage = null;
        /** @private @type {Function|null} */
        this._boundOnline = null;
        /** @private @type {Function|null} */
        this._boundOffline = null;
        /** @private @type {Function|null} */
        this._boundControllerChange = null;

        /** @private Throttle progress UI */
        this._lastProgressEmitAt = 0;
        /** @private Pending progress payload da flushare */
        this._pendingProgressPayload = null;
        /** @private */
        this._progressFlushTimer = null;

        /** @private Ring buffer log (max 200, niente dati sensibili) */
        this._logRing = [];
        /** @private */
        this._logRingMax = 200;

        /** @private */
        this._attached = false;
        /** @private Contatore requestId per status IPC */
        this._reqSeq = 0;
        /** @private Map requestId → { resolve, timer } */
        this._pendingStatus = new Map();
    }

    /* ----------------------------------------------------------------------
     * 🔌 LIFECYCLE — attach / destroy
     * ------------------------------------------------------------------- */

    /**
     * 🔌 Collega bridge Service Worker, listener rete e controllerchange.
     * Idempotente: chiamate successive non duplicano i listener.
     * @returns {this}
     */
    attach() {
        if (this._attached) return this;

        // 🌐 Rete
        this._boundOnline = () => {
            this._patchState({ runtime: { online: true } });
            this._bus.emit('network:change', { online: true, realOnline: this._state.runtime.realOnline });
            this._log('info', '🌐 SDK-Obs: Online.');
        };
        this._boundOffline = () => {
            this._patchState({ runtime: { online: false } });
            this._bus.emit('network:change', { online: false, realOnline: this._state.runtime.realOnline });
            this._log('warn', '📴 SDK-Obs: Offline.');
        };
        window.addEventListener('online', this._boundOnline);
        window.addEventListener('offline', this._boundOffline);

        // 🪖 Messaggi SW
        if ('serviceWorker' in navigator) {
            this._boundSwMessage = (event) => this._onSwMessage(event);
            navigator.serviceWorker.addEventListener('message', this._boundSwMessage);

            this._boundControllerChange = () => {
                this._refreshRuntimeSwState();
                this._log('info', '🔄 SDK-Obs: controllerchange — runtime aggiornato.');
            };
            navigator.serviceWorker.addEventListener('controllerchange', this._boundControllerChange);
            this._refreshRuntimeSwState();
        } else {
            this._patchState({ runtime: { swState: 'unsupported' } });
        }

        this._attached = true;
        this._log('success', '✅ SDK-Obs: Layer osservabilità collegato.');
        return this;
    }

    /**
     * 🛑 Scollega listener e svuota code interne.
     * @returns {void}
     */
    destroy() {
        if (this._boundOnline) {
            window.removeEventListener('online', this._boundOnline);
            this._boundOnline = null;
        }
        if (this._boundOffline) {
            window.removeEventListener('offline', this._boundOffline);
            this._boundOffline = null;
        }
        if ('serviceWorker' in navigator) {
            if (this._boundSwMessage) {
                navigator.serviceWorker.removeEventListener('message', this._boundSwMessage);
                this._boundSwMessage = null;
            }
            if (this._boundControllerChange) {
                navigator.serviceWorker.removeEventListener('controllerchange', this._boundControllerChange);
                this._boundControllerChange = null;
            }
        }
        if (this._progressFlushTimer) {
            clearTimeout(this._progressFlushTimer);
            this._progressFlushTimer = null;
        }
        // 🧹 Rifiuta status pendenti
        for (const [, entry] of this._pendingStatus) {
            clearTimeout(entry.timer);
            try { entry.resolve(null); } catch (_) {}
        }
        this._pendingStatus.clear();
        this._bus.clear();
        this._attached = false;
        this._log('info', '🛑 SDK-Obs: Distrutto e risorse rilasciate.');
    }

    /* ----------------------------------------------------------------------
     * 📢 EVENTI PUBBLICI
     * ------------------------------------------------------------------- */

    /**
     * 🔔 Iscrive la GUI a un evento tipizzato.
     * Eventi consigliati:
     * - sync:start | sync:progress | sync:end | sync:retry | sync:error | sync:asset
     * - outbox:changed | outbox:item
     * - vault:status | vault:locked | vault:unlocked
     * - cache:anomaly | network:change | health:update | sw:message
     * @param {string} event
     * @param {Function} fn
     * @returns {Function} off()
     */
    on(event, fn) {
        return this._bus.on(event, fn);
    }

    /**
     * 🔕 Disiscrive un listener.
     * @param {string} event
     * @param {Function} fn
     * @returns {void}
     */
    off(event, fn) {
        this._bus.off(event, fn);
    }

    /* ----------------------------------------------------------------------
     * 📖 LETTURA STATO — ciò che la GUI deve sempre poter sapere
     * ------------------------------------------------------------------- */

    /**
     * 🧭 Snapshot completo dello stato operativo.
     * @param {Object} [opts]
     * @param {boolean} [opts.refresh=false] - 🔄 Se true, richiede GET_OPERATIONAL_STATUS al SW
     * @returns {Promise<OperationalState>}
     */
    async getOperationalState(opts = {}) {
        const refresh = opts.refresh === true;
        if (refresh) {
            await this.#pullSwOperationalStatus();
        }
        // 🪞 Allinea idle/TTL dal hostSdk se presente
        this.#syncVaultTimersFromHost();
        return this.#cloneState();
    }

    /**
     * ⏳ Quanti download devono ancora essere eseguiti nel ciclo sync corrente.
     * @returns {number}
     */
    getPendingDownloads() {
        return Number(this._state.sync.queue.pendingDownloads) || 0;
    }

    /**
     * 📬 Quanti upload sono ancora in coda verso il server (outbox).
     * @returns {number}
     */
    getPendingUploads() {
        return Number(this._state.outbox.pending) || 0;
    }

    /**
     * 📦 Riepilogo code download + upload (una sola chiamata per badge UI).
     * @returns {{ downloads: DownloadQueueState, uploads: { pending:number, inFlight:number, failed:number, deferred:number, sent:number } }}
     */
    getQueueSummary() {
        const q = this._state.sync.queue;
        const o = this._state.outbox;
        return {
            downloads: {
                pendingDownloads: q.pendingDownloads,
                inFlightDownloads: q.inFlightDownloads,
                completedDownloads: q.completedDownloads,
                failedDownloads: q.failedDownloads,
                retryQueue: q.retryQueue
            },
            uploads: {
                pending: o.pending,
                inFlight: o.inFlight,
                failed: o.failed,
                deferred: o.deferred,
                sent: o.sent
            }
        };
    }

    /**
     * 🔄 Solo blocco sync (fase, percent, code, ETA).
     * @param {Object} [opts]
     * @param {boolean} [opts.refresh=false]
     * @returns {Promise<SyncState>}
     */
    async getSyncStatus(opts = {}) {
        const st = await this.getOperationalState(opts);
        return st.sync;
    }

    /**
     * 🔐 Solo blocco vault/sessione.
     * @param {Object} [opts]
     * @param {boolean} [opts.refresh=false]
     * @returns {Promise<VaultState>}
     */
    async getVaultStatus(opts = {}) {
        const st = await this.getOperationalState(opts);
        return st.vault;
    }

    /**
     * 🏥 Report salute aggregato per pannelli admin / assistenza PA.
     * @param {Object} [opts]
     * @param {boolean} [opts.refresh=true]
     * @returns {Promise<HealthReport>}
     */
    async getHealthReport(opts = {}) {
        const refresh = opts.refresh !== false;
        const state = await this.getOperationalState({ refresh });
        /** @type {string[]} */
        const issues = [];

        if (state.runtime.swState === 'unsupported') {
            issues.push('Service Worker non supportato dal browser.');
        } else if (state.runtime.swState !== 'controlled') {
            issues.push('Service Worker senza controller attivo.');
        }
        if (!state.runtime.online) {
            issues.push('Browser offline.');
        }
        if (state.security.wipeConfirmed) {
            issues.push('Wipe/stiva compromessa confermata.');
        }
        if (state.security.purging) {
            issues.push('Purga volontaria in corso.');
        }
        if (state.cache.integrity === 'missing' || state.cache.integrity === 'wiped') {
            issues.push(`Integrità cache: ${state.cache.integrity}.`);
        }
        if (state.sync.phase === 'error' && state.sync.lastError) {
            issues.push(`Sync in errore: ${state.sync.lastError.message}`);
        }
        if (state.outbox.failed > 0) {
            issues.push(`Outbox: ${state.outbox.failed} upload falliti.`);
        }
        if (state.vault.prfLocked) {
            issues.push('PRF/Passkey sospesa: richiesto PIN.');
        }
        if (state.runtime.pendingCoreReload) {
            issues.push('Reload core SW in sospeso.');
        }

        let level = 'ok';
        if (issues.some((i) => /wipe|compromessa|unsupported|senza controller/i.test(i))) {
            level = 'critical';
        } else if (issues.length > 0) {
            level = 'degraded';
        }

        const report = {
            level,
            issues,
            state,
            generatedAt: Date.now()
        };
        this._bus.emit('health:update', report);
        return report;
    }

    /**
     * 📜 Esporta gli ultimi log non sensibili (ring buffer) per assistenza.
     * @returns {Array<{ts:number,level:string,message:string}>}
     */
    exportLogs() {
        return this._logRing.map((e) => ({ ...e }));
    }

    /* ----------------------------------------------------------------------
     * 🎮 COMANDI VERSO IL SERVICE WORKER
     * ------------------------------------------------------------------- */

    /**
     * 🚀 Richiede uno status operativo completo al SW (GET_OPERATIONAL_STATUS).
     * @returns {Promise<CommandResult>}
     */
    async requestOperationalRefresh() {
        const data = await this.#pullSwOperationalStatus();
        return {
            ok: data !== null,
            code: data ? 'OK' : 'TIMEOUT_OR_NO_SW',
            message: data ? 'Status aggiornato.' : 'SW non ha risposto in tempo.',
            state: this.#cloneState()
        };
    }

    /**
     * ⏸️ Chiede al SW di mettere in pausa il sync (se supportato).
     * @returns {Promise<CommandResult>}
     */
    async pauseSync() {
        return this.#postCommand('PAUSE_SYNC', {}, 'sync:pause');
    }

    /**
     * ▶️ Riprende il sync in pausa.
     * @returns {Promise<CommandResult>}
     */
    async resumeSync() {
        return this.#postCommand('RESUME_SYNC', {}, 'sync:resume');
    }

    /**
     * 🛑 Annulla il ciclo di sync corrente.
     * @returns {Promise<CommandResult>}
     */
    async cancelSync() {
        return this.#postCommand('CANCEL_SYNC', {}, 'sync:cancel');
    }

    /**
     * 📤 Forza lo svuotamento/invio dell’outbox upload.
     * @returns {Promise<CommandResult>}
     */
    async flushOutbox() {
        return this.#postCommand('OUTBOX_FLUSH', {}, 'outbox:flush', 60000);
    }

    /**
     * 🔄 Ritenta gli upload falliti in outbox.
     * @returns {Promise<CommandResult>}
     */
    async retryFailedUploads() {
        return this.#postCommand('OUTBOX_FLUSH', {}, 'outbox:retry', 60000);
    }

    /**
     * 🧹 Invalida lato client i contatori sync (es. dopo purge).
     * Non tocca il SW: usare insieme a purgeVault del host SDK.
     * @returns {void}
     */
    resetLocalSyncCounters() {
        const now = Date.now();
        this._patchState({
            sync: {
                active: false,
                phase: 'idle',
                startedAt: null,
                updatedAt: now,
                totals: {
                    assetsPlanned: 0,
                    assetsDone: 0,
                    assetsFailed: 0,
                    assetsSkipped: 0,
                    bytesPlanned: null,
                    bytesDone: 0
                },
                queue: {
                    pendingDownloads: 0,
                    inFlightDownloads: 0,
                    completedDownloads: 0,
                    failedDownloads: 0,
                    retryQueue: 0
                },
                current: null,
                etaMs: null,
                percent: 0,
                lastError: null
            }
        });
        this._bus.emit('sync:end', { reset: true, state: this._state.sync });
        this._log('info', '🧹 SDK-Obs: Contatori sync locali azzerati.');
    }

    /**
     * 🗑️ Segna purga in corso nello stato (la GUI può disabilitare azioni).
     * @param {boolean} value
     * @returns {void}
     */
    setPurging(value) {
        this._patchState({ security: { purging: Boolean(value) } });
    }

    /**
     * 🚨 Segna wipe confermato (allineare al watchdog del host SDK).
     * @param {boolean} value
     * @param {string} [anomaly]
     * @returns {void}
     */
    setWipeConfirmed(value, anomaly) {
        this._patchState({
            security: {
                wipeConfirmed: Boolean(value),
                lastAnomaly: anomaly || this._state.security.lastAnomaly
            },
            cache: {
                integrity: value ? 'wiped' : this._state.cache.integrity
            }
        });
        if (value) {
            this._bus.emit('cache:anomaly', { type: 'wipe', message: anomaly || 'Wipe confermato' });
        }
    }

    /**
     * 🔐 Aggiorna lo stato vault da eventi host (lock/unlock) senza girare sul SW.
     * @param {Partial<VaultState>} partial
     * @returns {void}
     */
    patchVaultState(partial) {
        if (!partial || typeof partial !== 'object') return;
        this._patchState({ vault: { ...partial } });
        this._bus.emit('vault:status', this._state.vault);
        if (partial.unlocked === true) {
            this._patchState({ security: { lastUnlockAt: Date.now() } });
            this._bus.emit('vault:unlocked', this._state.vault);
        }
        if (partial.unlocked === false) {
            this._patchState({ security: { lastLockAt: Date.now() } });
            this._bus.emit('vault:locked', {
                reason: partial.lockReason || 'unknown',
                vault: this._state.vault
            });
        }
    }

    /* ----------------------------------------------------------------------
     * 📥 INGESTIONE MANUALE (se il host SDK inoltra già i SYNC_*)
     * ------------------------------------------------------------------- */

    /**
     * 📨 Consente al host PanzerSDK di inoltrare un messaggio SW già ricevuto,
     * evitando doppio listener se si preferisce un unico bridge.
     * @param {MessageEvent|Object} eventOrData
     * @returns {void}
     */
    ingestSwMessage(eventOrData) {
        if (!eventOrData) return;
        if (eventOrData.data) {
            this._onSwMessage(eventOrData);
        } else {
            this._onSwMessage({ data: eventOrData, origin: window.location.origin });
        }
    }

    /* ----------------------------------------------------------------------
     * 🔒 PRIVATI — bridge, merge, comandi
     * ------------------------------------------------------------------- */

    /**
     * 🪵 Log interno + ring buffer (niente PIN / buffer / path troppo lunghi).
     * @private
     * @param {string} level
     * @param {string} message
     * @returns {void}
     */
    _log(level, message) {
        const entry = { ts: Date.now(), level: String(level), message: String(message).slice(0, 500) };
        this._logRing.push(entry);
        if (this._logRing.length > this._logRingMax) {
            this._logRing.shift();
        }
        try {
            this.onLogMessage(level, message);
        } catch (_) {}
    }

    /**
     * 🪞 Copia difensiva dello stato (GUI non muta l’interno).
     * @private
     * @returns {OperationalState}
     */
    #cloneState() {
        try {
            return structuredClone(this._state);
        } catch (_) {
            return JSON.parse(JSON.stringify(this._state));
        }
    }

    /**
     * 🧩 Merge superficiale multi-livello dei blocchi noti di stato.
     * @private
     * @param {Object} partial
     * @returns {void}
     */
    _patchState(partial) {
        if (!partial || typeof partial !== 'object') return;
        const s = this._state;
        s.updatedAt = Date.now();

        if (partial.sync) {
            const p = partial.sync;
            if (p.totals) Object.assign(s.sync.totals, p.totals);
            if (p.queue) Object.assign(s.sync.queue, p.queue);
            const { totals, queue, ...rest } = p;
            Object.assign(s.sync, rest);
            s.sync.updatedAt = Date.now();
        }
        if (partial.outbox) {
            const p = partial.outbox;
            if (Array.isArray(p.items)) s.outbox.items = p.items.slice(0, 20);
            const { items, ...rest } = p;
            Object.assign(s.outbox, rest);
        }
        if (partial.vault) Object.assign(s.vault, partial.vault);
        if (partial.cache) Object.assign(s.cache, partial.cache);
        if (partial.runtime) Object.assign(s.runtime, partial.runtime);
        if (partial.security) Object.assign(s.security, partial.security);
        if (typeof partial.schemaVersion === 'number') s.schemaVersion = partial.schemaVersion;
    }

    /**
     * 🎮 Stato controller SW.
     * @private
     * @returns {void}
     */
    _refreshRuntimeSwState() {
        if (!('serviceWorker' in navigator)) {
            this._patchState({ runtime: { swState: 'unsupported' } });
            return;
        }
        const controlled = Boolean(navigator.serviceWorker.controller);
        this._patchState({
            runtime: {
                swState: controlled ? 'controlled' : 'ready_no_controller'
            }
        });
    }

    /**
     * ⏱️ Copia remainingIdleMs / session dal host PanzerVaultManager se collegato.
     * @private
     * @returns {void}
     */
    #syncVaultTimersFromHost() {
        try {
            const vm = this.hostSdk && this.hostSdk.vaultManager;
            if (!vm || typeof vm.getRemainingTimes !== 'function') return;
            const t = vm.getRemainingTimes();
            this._patchState({
                vault: {
                    remainingIdleMs: Number(t.idleMs) || 0,
                    remainingSessionMs: t.ttlMs == null ? this._state.vault.remainingSessionMs : t.ttlMs
                }
            });
        } catch (_) {}
    }

    /**
     * 📨 Handler centrale messaggi Service Worker.
     * @private
     * @param {MessageEvent} event
     * @returns {void}
     */
    _onSwMessage(event) {
        const data = event && event.data;
        if (!data || typeof data !== 'object') return;

        // 🛡️ Origine (quando disponibile)
        if (event.origin && event.origin !== window.location.origin) return;

        const type = String(data.type || '');

        // 📬 Risposte status in coda
        if (
            type === 'OPERATIONAL_STATUS_RESULT' ||
            type === 'SYNC_STATUS_RESULT' ||
            type === 'OUTBOX_STATUS_RESULT' ||
            type === 'OUTBOX_RESULT' ||
            type === 'COMMAND_RESULT'
        ) {
            const rid = data.requestId;
            if (rid && this._pendingStatus.has(rid)) {
                const entry = this._pendingStatus.get(rid);
                this._pendingStatus.delete(rid);
                clearTimeout(entry.timer);
                entry.resolve(data);
            }
        }

        switch (type) {
            case 'SYNC_START':
                this.#handleSyncStart(data);
                break;
            case 'SYNC_PROGRESS':
                this.#handleSyncProgress(data);
                break;
            case 'SYNC_END':
                this.#handleSyncEnd(data);
                break;
            case 'SYNC_RETRY':
                this.#handleSyncRetry(data);
                break;
            case 'CORE_UPDATE_RELOAD':
                this._patchState({ runtime: { pendingCoreReload: true } });
                this._log('warn', '🔄 SDK-Obs: CORE_UPDATE_RELOAD segnalato dal SW.');
                break;
            case 'VAULT_STATUS_RESULT':
                this.#handleVaultStatus(data);
                break;
            case 'VAULT_LOCKED':
                this.patchVaultState({
                    unlocked: false,
                    lockReason: data.reason || 'sw_locked',
                    remainingSessionMs: 0
                });
                break;
            case 'OPERATIONAL_STATUS_RESULT':
                this.#applyOperationalPayload(data);
                break;
            case 'OUTBOX_STATUS_RESULT':
            case 'OUTBOX_CHANGED':
                this.#handleOutbox(data);
                break;
            default:
                // 🐞 Evento grezzo opzionale per pannello dev
                this._bus.emit('sw:message', data);
                break;
        }
    }

    /**
     * 🚀 SYNC_START → reset contatori e notifica UI.
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #handleSyncStart(data) {
        const total = Number(data.total) || 0;
        const syncId = Number(data.syncId) || (this._state.sync.syncId + 1);
        const now = Date.now();
        this._patchState({
            sync: {
                active: true,
                phase: 'scan',
                syncId,
                startedAt: now,
                updatedAt: now,
                totals: {
                    assetsPlanned: total,
                    assetsDone: 0,
                    assetsFailed: 0,
                    assetsSkipped: 0,
                    bytesPlanned: null,
                    bytesDone: 0
                },
                queue: {
                    pendingDownloads: total,
                    inFlightDownloads: 0,
                    completedDownloads: 0,
                    failedDownloads: 0,
                    retryQueue: 0
                },
                current: null,
                etaMs: null,
                percent: 0,
                lastError: null
            }
        });
        this._log('sync', `🚀 SDK-Obs: Sync avviato (syncId=${syncId}, total=${total}).`);
        this._bus.emit('sync:start', {
            syncId,
            total,
            pendingDownloads: total,
            state: this._state.sync
        });
    }

    /**
     * 📊 SYNC_PROGRESS → aggiorna code e percentuali (con throttle verso la UI).
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #handleSyncProgress(data) {
        const d = data.details && typeof data.details === 'object' ? data.details : data;
        const planned = this.#num(d.assetsPlanned, this._state.sync.totals.assetsPlanned);
        const done = this.#num(d.assetsDone, this._state.sync.totals.assetsDone);
        const failed = this.#num(d.assetsFailed, this._state.sync.totals.assetsFailed);
        const skipped = this.#num(d.assetsSkipped, this._state.sync.totals.assetsSkipped);

        // ⏳ pendingDownloads: preferisci valore esplicito dal SW, altrimenti stima
        let pending = d.pendingDownloads;
        if (!Number.isFinite(pending)) {
            pending = Math.max(0, planned - done - failed - skipped);
        }

        const percent = Number.isFinite(d.percent)
            ? Math.min(100, Math.max(0, d.percent))
            : (planned > 0 ? Math.min(100, Math.round((done / planned) * 100)) : this._state.sync.percent);

        /** @type {Object} */
        const syncPatch = {
            active: true,
            phase: d.phase || this._state.sync.phase || 'download',
            percent,
            etaMs: Number.isFinite(d.etaMs) ? d.etaMs : this._state.sync.etaMs,
            totals: {
                assetsPlanned: planned,
                assetsDone: done,
                assetsFailed: failed,
                assetsSkipped: skipped,
                bytesPlanned: d.bytesPlanned != null ? Number(d.bytesPlanned) : this._state.sync.totals.bytesPlanned,
                bytesDone: this.#num(d.bytesDone, this._state.sync.totals.bytesDone)
            },
            queue: {
                pendingDownloads: Math.max(0, Number(pending) || 0),
                inFlightDownloads: this.#num(d.inFlightDownloads, this._state.sync.queue.inFlightDownloads),
                completedDownloads: this.#num(d.completedDownloads, done),
                failedDownloads: this.#num(d.failedDownloads, failed),
                retryQueue: this.#num(d.retryQueue, this._state.sync.queue.retryQueue)
            }
        };

        if (d.currentPath || d.path) {
            syncPatch.current = {
                path: String(d.currentPath || d.path),
                attempt: this.#num(d.attempt, 1),
                maxAttempts: this.#num(d.maxAttempts, 5),
                profile: d.networkProfile || d.profile || this._state.runtime.networkProfile
            };
        }
        if (d.networkProfile || d.profile) {
            this._patchState({
                runtime: { networkProfile: d.networkProfile || d.profile }
            });
        }
        if (typeof d.syncId === 'number') {
            syncPatch.syncId = d.syncId;
        }

        this._patchState({ sync: syncPatch });

        // 🎚️ Throttle emit verso GUI
        const payload = {
            syncId: this._state.sync.syncId,
            phase: this._state.sync.phase,
            percent: this._state.sync.percent,
            etaMs: this._state.sync.etaMs,
            totals: { ...this._state.sync.totals },
            queue: { ...this._state.sync.queue },
            current: this._state.sync.current,
            networkProfile: this._state.runtime.networkProfile
        };
        this.#throttleProgressEmit(payload);

        if (d.path || d.currentPath) {
            this._bus.emit('sync:asset', {
                path: d.currentPath || d.path,
                status: d.assetStatus || 'progress',
                attempt: syncPatch.current ? syncPatch.current.attempt : 1
            });
        }
    }

    /**
     * ✅ SYNC_END
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #handleSyncEnd(data) {
        const details = data.details || {};
        this._patchState({
            sync: {
                active: false,
                phase: 'finalize',
                percent: 100,
                etaMs: 0,
                queue: {
                    pendingDownloads: 0,
                    inFlightDownloads: 0,
                    completedDownloads: this.#num(details.assetsDone, this._state.sync.totals.assetsDone),
                    failedDownloads: this.#num(details.assetsFailed, this._state.sync.totals.assetsFailed),
                    retryQueue: 0
                },
                totals: {
                    assetsDone: this.#num(details.assetsDone, this._state.sync.totals.assetsDone),
                    assetsFailed: this.#num(details.assetsFailed, this._state.sync.totals.assetsFailed),
                    assetsPlanned: this.#num(details.assetsPlanned, this._state.sync.totals.assetsPlanned),
                    assetsSkipped: this.#num(details.assetsSkipped, this._state.sync.totals.assetsSkipped),
                    bytesDone: this.#num(details.bytesDone, this._state.sync.totals.bytesDone),
                    bytesPlanned: details.bytesPlanned != null
                        ? Number(details.bytesPlanned)
                        : this._state.sync.totals.bytesPlanned
                },
                current: null,
                lastError: null
            }
        });
        // 🔔 Flush eventuale progress in coda
        this.#flushProgressNow();
        this._log('success', '✅ SDK-Obs: Sincronizzazione completata.');
        this._bus.emit('sync:end', {
            details,
            state: this._state.sync,
            queue: this.getQueueSummary()
        });
        // 🔄 Torna idle dopo un tick (la UI vede prima finalize al 100%)
        setTimeout(() => {
            if (!this._state.sync.active) {
                this._patchState({ sync: { phase: 'idle' } });
            }
        }, 300);
    }

    /**
     * ⚠️ SYNC_RETRY (rete assente / instabile)
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #handleSyncRetry(data) {
        this._patchState({
            sync: {
                active: false,
                phase: 'retry_wait',
                lastError: {
                    code: 'SYNC_RETRY',
                    message: (data && data.message) || 'Rete assente o instabile. In attesa di riconnessione.'
                }
            }
        });
        this._log('warn', '⚠️ SDK-Obs: Sync in retry_wait (rete).');
        this._bus.emit('sync:retry', {
            reason: data,
            queue: { ...this._state.sync.queue },
            state: this._state.sync
        });
    }

    /**
     * 🔐 VAULT_STATUS_RESULT
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #handleVaultStatus(data) {
        this._patchState({
            vault: {
                configured: Boolean(data.configured),
                unlocked: Boolean(data.unlocked),
                remainingSessionMs: Number.isFinite(data.remainingMs) ? data.remainingMs : this._state.vault.remainingSessionMs,
                prfLocked: Boolean(data.prfLocked),
                pinAttemptsLeft: Number.isFinite(data.pinAttemptsLeft) ? data.pinAttemptsLeft : this._state.vault.pinAttemptsLeft,
                prfAttemptsLeft: Number.isFinite(data.prfAttemptsLeft) ? data.prfAttemptsLeft : this._state.vault.prfAttemptsLeft
            }
        });
        if (Number.isFinite(data.maxVaultIdleMs) && this.hostSdk && this.hostSdk.vaultManager) {
            try {
                this.hostSdk.vaultManager.syncMaxIdleFromVault(data.maxVaultIdleMs);
            } catch (_) {}
        }
        this.#syncVaultTimersFromHost();
        this._bus.emit('vault:status', this._state.vault);
    }

    /**
     * 📤 Aggiornamento outbox (status o push OUTBOX_CHANGED).
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #handleOutbox(data) {
        const src = data.outbox && typeof data.outbox === 'object' ? data.outbox : data;
        this._patchState({
            outbox: {
                enabled: src.enabled !== false,
                pending: this.#num(src.pending, this._state.outbox.pending),
                inFlight: this.#num(src.inFlight, this._state.outbox.inFlight),
                sent: this.#num(src.sent, this._state.outbox.sent),
                failed: this.#num(src.failed, this._state.outbox.failed),
                deferred: this.#num(src.deferred, this._state.outbox.deferred),
                nextAttemptAt: src.nextAttemptAt != null ? Number(src.nextAttemptAt) : this._state.outbox.nextAttemptAt,
                items: Array.isArray(src.items) ? src.items.slice(0, 20) : this._state.outbox.items
            }
        });
        this._bus.emit('outbox:changed', {
            pending: this._state.outbox.pending,
            inFlight: this._state.outbox.inFlight,
            failed: this._state.outbox.failed,
            deferred: this._state.outbox.deferred,
            sent: this._state.outbox.sent,
            outbox: { ...this._state.outbox }
        });
    }

    /**
     * 🧭 Applica payload OPERATIONAL_STATUS_RESULT (merge selettivo).
     * @private
     * @param {Object} data
     * @returns {void}
     */
    #applyOperationalPayload(data) {
        if (!data || typeof data !== 'object') return;
        if (data.sync) this._patchState({ sync: data.sync });
        if (data.outbox) this.#handleOutbox({ outbox: data.outbox });
        if (data.vault) this._patchState({ vault: data.vault });
        if (data.cache) this._patchState({ cache: data.cache });
        if (data.runtime) this._patchState({ runtime: data.runtime });
        if (data.security) this._patchState({ security: data.security });
        if (Number.isFinite(data.schemaVersion)) {
            this._patchState({ schemaVersion: data.schemaVersion });
        }
        this._refreshRuntimeSwState();
        this.#syncVaultTimersFromHost();
        this._bus.emit('health:update', {
            level: 'ok',
            issues: [],
            state: this.#cloneState(),
            generatedAt: Date.now(),
            source: 'operational_status'
        });
    }

    /**
     * 🎚️ Coalescing eventi sync:progress.
     * @private
     * @param {Object} payload
     * @returns {void}
     */
    #throttleProgressEmit(payload) {
        this._pendingProgressPayload = payload;
        const now = Date.now();
        const elapsed = now - this._lastProgressEmitAt;
        if (elapsed >= this.progressThrottleMs) {
            this.#flushProgressNow();
            return;
        }
        if (!this._progressFlushTimer) {
            this._progressFlushTimer = setTimeout(() => {
                this._progressFlushTimer = null;
                this.#flushProgressNow();
            }, Math.max(0, this.progressThrottleMs - elapsed));
        }
    }

    /**
     * 📣 Flush immediato progress verso la GUI.
     * @private
     * @returns {void}
     */
    #flushProgressNow() {
        if (!this._pendingProgressPayload) return;
        this._lastProgressEmitAt = Date.now();
        const payload = this._pendingProgressPayload;
        this._pendingProgressPayload = null;
        this._bus.emit('sync:progress', payload);
    }

    /**
     * 🔢 Helper numero finito con fallback.
     * @private
     * @param {*} v
     * @param {number} fallback
     * @returns {number}
     */
    #num(v, fallback) {
        const n = Number(v);
        return Number.isFinite(n) ? n : (Number.isFinite(fallback) ? fallback : 0);
    }

    /**
     * 📨 Invia comando generico al SW e attende COMMAND_RESULT (se supportato).
     * @private
     * @param {string} type
     * @param {Object} [extra]
     * @param {string} [logTag]
     * @returns {Promise<CommandResult>}
     */
    async #postCommand(type, extra = {}, logTag = '', timeoutMs = this.statusTimeoutMs) {
        // PAUSE/RESUME/CANCEL_SYNC: il Service Worker non li gestisce, meglio dirlo subito
        if (type !== 'OUTBOX_FLUSH') {
            return { ok: false, code: 'UNSUPPORTED', message: 'Comando non supportato dal Service Worker.', state: this.#cloneState() };
        }
        if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
            return {
                ok: false,
                code: 'NO_CONTROLLER',
                message: 'Service Worker controller non attivo.',
                state: this.#cloneState()
            };
        }
        const requestId = this.#nextRequestId();
        const result = await new Promise((resolve) => {
            const timer = setTimeout(() => {
                this._pendingStatus.delete(requestId);
                // ⏱️ Molti comandi sono fire-and-forget: timeout ≠ fallimento duro
                resolve({ type: 'COMMAND_RESULT', success: false, code: 'TIMEOUT', error: 'Nessuna risposta in tempo: esito sconosciuto.', requestId });
            }, timeoutMs);
            this._pendingStatus.set(requestId, {
                resolve,
                timer
            });
            try {
                navigator.serviceWorker.controller.postMessage({
                    type,
                    requestId,
                    ...extra
                });
            } catch (err) {
                clearTimeout(timer);
                this._pendingStatus.delete(requestId);
                resolve({
                    type: 'COMMAND_RESULT',
                    success: false,
                    error: err && err.message ? err.message : 'postMessage failed',
                    requestId
                });
            }
        });

        const ok = result && (result.success !== false) && !result.error;
        if (logTag) {
            this._log(ok ? 'info' : 'warn', `🎮 SDK-Obs: comando ${type} → ${ok ? 'ok' : 'ko'}`);
        }
        // 🔄 Dopo un comando, prova un refresh soft
        if (ok) {
            try { await this.#pullSwOperationalStatus(); } catch (_) {}
        }
        return {
            ok: Boolean(ok),
            code: result && result.code ? String(result.code) : (ok ? 'OK' : 'ERROR'),
            message: result && result.error ? String(result.error) : (ok ? 'Comando accettato.' : 'Comando fallito.'),
            state: this.#cloneState()
        };
    }

    /**
     * 🧭 Richiede OPERATIONAL_STATUS al SW e applica il risultato.
     * @private
     * @returns {Promise<Object|null>}
     */
    async #pullSwOperationalStatus() {
        if (!('serviceWorker' in navigator)) return null;
        try {
            await navigator.serviceWorker.ready;
        } catch (_) {
            return null;
        }
        if (!navigator.serviceWorker.controller) {
            this._refreshRuntimeSwState();
            return null;
        }
        const requestId = this.#nextRequestId();
        const data = await new Promise((resolve) => {
            const timer = setTimeout(() => {
                this._pendingStatus.delete(requestId);
                resolve(null);
            }, this.statusTimeoutMs);
            this._pendingStatus.set(requestId, { resolve, timer });
            try {
                // Il SW espone la coda di invio con OUTBOX_LIST
                navigator.serviceWorker.controller.postMessage({ type: 'OUTBOX_LIST', requestId });
            } catch (_) {
                clearTimeout(timer);
                this._pendingStatus.delete(requestId);
                resolve(null);
            }
        });
        if (!data || data.success !== true || !Array.isArray(data.items)) return null;
        this.#applyOperationalPayload({ outbox: { pending: data.items.length, items: data.items } });
        return data;
    }

    /**
     * 🆔 Genera requestId univoco per correlare le risposte IPC.
     * @private
     * @returns {string}
     */
    #nextRequestId() {
        this._reqSeq += 1;
        const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : String(Math.random()).slice(2);
        return `obs-${Date.now()}-${this._reqSeq}-${rand}`;
    }
}

/* ============================================================================
 * 🧰 HELPER DI INTEGRAZIONE RAPIDA CON HOST SDK
 * ========================================================================== */

/**
 * 🔗 Collega PanzerObservabilitySDK a un’istanza PanzerSDK già esistente.
 * - Inoltra onLogMessage
 * - Espone `hostSdk.observability`
 * - Opzionale: avvolge il bridge messaggi se `wireMessages=true`
 *
 * @param {Object} hostSdk - Istanza PanzerSDK (con vaultManager, onLogMessage, …)
 * @param {Object} [options] - Opzioni del costruttore Observability (+ wireMessages)
 * @returns {PanzerObservabilitySDK}
 *
 * @example
 * const obs = attachObservability(panzerSdk, { scope: '/', wireMessages: true });
 * obs.on('sync:progress', (p) => {
 *   console.log('Rimanenti:', p.queue.pendingDownloads);
 * });
 */
export function attachObservability(hostSdk, options = {}) {
    const obs = new PanzerObservabilitySDK({
        ...options,
        hostSdk,
        onLogMessage: options.onLogMessage || (hostSdk && hostSdk.onLogMessage) || (() => {})
    });
    obs.attach();

    if (hostSdk && typeof hostSdk === 'object') {
        hostSdk.observability = obs;
    }

    // 📡 Se richiesto, non si intercetta il bridge host: si documenta ingestSwMessage
    // L’integratore può chiamare obs.ingestSwMessage(event) dal proprio _boundMessage.
    if (options.wireMessages === true && hostSdk && typeof hostSdk === 'object') {
        const prev = hostSdk._obsIngestHook;
        hostSdk._obsIngestHook = (event) => {
            try { obs.ingestSwMessage(event); } catch (_) {}
            if (typeof prev === 'function') prev(event);
        };
        obs._log('info', '🔗 SDK-Obs: hook ingest disponibile su hostSdk._obsIngestHook — richiamarlo dal bridge SW.');
    }

    return obs;
}

/**
 * 🧪 Utility: formatta un riepilogo umano delle code per label UI.
 * @param {PanzerObservabilitySDK} obs
 * @returns {string}
 *
 * @example
 * "⬇️ 12 da scaricare · 🚀 3 in volo · 📤 2 da inviare"
 */
export function formatQueueLabel(obs) {
    if (!obs || typeof obs.getQueueSummary !== 'function') return '';
    const q = obs.getQueueSummary();
    const parts = [];
    parts.push(`⬇️ ${q.downloads.pendingDownloads} da scaricare`);
    if (q.downloads.inFlightDownloads > 0) {
        parts.push(`🚀 ${q.downloads.inFlightDownloads} in volo`);
    }
    if (q.downloads.failedDownloads > 0) {
        parts.push(`❌ ${q.downloads.failedDownloads} falliti`);
    }
    if (q.downloads.retryQueue > 0) {
        parts.push(`🔄 ${q.downloads.retryQueue} in retry`);
    }
    parts.push(`📤 ${q.uploads.pending} da inviare`);
    if (q.uploads.inFlight > 0) {
        parts.push(`📬 ${q.uploads.inFlight} in invio`);
    }
    if (q.uploads.failed > 0) {
        parts.push(`💥 ${q.uploads.failed} upload falliti`);
    }
    return parts.join(' · ');
}

