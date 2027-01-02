// 📤 Invio file e foto: scelta, anteprima, rimozione e consegna alla coda cifrata del Service Worker
(() => {
    const MAX = 1024 ** 3; // come outbox.maxBytes del Service Worker
    let scelti = [];
    const inCoda = new Map(); // id -> { nome, stato }
    const attese = new Map(); // requestId -> resolve
    let busy = false;
    let senzaServer = false;
    const NOTA = '🚫 Invio non possibile: questo server non può ricevere file (es. GitHub Pages). Per provarlo, scarica il pacchetto e avvialo con XAMPP o un altro server.';

    // Il server sa ricevere? 404/405/501 = sito solo statico. Offline non blocca: la coda aspetta la rete.
    const controlla = async () => {
        try {
            const r = await fetch('api/crypto-handshake', { method: 'POST', cache: 'no-store', credentials: 'same-origin' });
            senzaServer = [404, 405, 501].includes(r.status);
        } catch (_) {
            senzaServer = false;
        }
        if (senzaServer) avviso.textContent = NOTA;
        else if (avviso.textContent === NOTA) avviso.textContent = '';
        disegna();
    };

    const el = (tag, props = {}, ...figli) => {
        const n = Object.assign(document.createElement(tag), props);
        n.append(...figli);
        return n;
    };
    const peso = (b) => b < 1048576 ? `${Math.ceil(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`;

    const chiedi = (msg, ms) => new Promise((resolve) => {
        const sw = navigator.serviceWorker?.controller;
        if (!sw) return resolve({ success: false, error: 'NO_SW' });
        const requestId = `invio-${crypto.randomUUID()}`;
        const timer = setTimeout(() => { attese.delete(requestId); resolve({ success: false, error: 'TIMEOUT' }); }, ms);
        attese.set(requestId, (d) => { clearTimeout(timer); resolve(d); });
        sw.postMessage({ ...msg, requestId });
    });
    navigator.serviceWorker?.addEventListener('message', ({ data }) => {
        const r = data?.type === 'OUTBOX_RESULT' && attese.get(data.requestId);
        if (r) { attese.delete(data.requestId); r(data); }
    });

    const scelta = (testo, attributi) => {
        const input = el('input', { type: 'file', hidden: true });
        Object.entries(attributi).forEach(([k, v]) => input.setAttribute(k, v));
        input.addEventListener('change', () => {
            for (const file of input.files) {
                const url = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
                scelti.push({ file, url });
            }
            input.value = ''; // permette di riscegliere lo stesso file
            avviso.textContent = senzaServer ? NOTA : '';
            disegna();
        });
        const b = el('button', { type: 'button', className: 'btn', textContent: testo });
        b.addEventListener('click', () => input.click());
        return el('span', {}, b, input);
    };

    // 📷 Desktop + mobile: getUserMedia (frontale di default). Se non supportato → input capture.
    const scattaFoto = () => {
        if (!navigator.mediaDevices?.getUserMedia) {
            // fallback: apre il file picker / camera nativa
            document.getElementById('PA-invio-capture-fallback')?.click();
            return;
        }
        const overlay = el('div');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;';
        const video = el('video', { autoplay: true, playsInline: true, muted: true });
        video.style.cssText = 'max-width:min(96vw,640px);max-height:70vh;background:#000;border-radius:8px;transform:scaleX(-1);';
        const bar = el('div');
        bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;';
        const btnOk = el('button', { type: 'button', className: 'btn btn-primary', textContent: '📸 Scatta' });
        const btnUser = el('button', { type: 'button', className: 'btn', textContent: '🪞 Frontale' });
        const btnEnv = el('button', { type: 'button', className: 'btn', textContent: '📷 Posteriore' });
        const btnClose = el('button', { type: 'button', className: 'btn btn-danger', textContent: 'Chiudi' });
        bar.append(btnOk, btnUser, btnEnv, btnClose);
        overlay.append(video, bar);
        document.body.append(overlay);
        let stream = null;
        let facing = 'user';
        const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; overlay.remove(); };
        const start = async (mode) => {
            stream?.getTracks().forEach((t) => t.stop());
            facing = mode;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } }
                });
                video.srcObject = stream;
                video.style.transform = mode === 'user' ? 'scaleX(-1)' : 'none';
            } catch (_) {
                avviso.textContent = '⚠️ Fotocamera non disponibile o permesso negato.';
                stop();
            }
        };
        btnOk.addEventListener('click', () => {
            if (!video.videoWidth) return;
            const c = document.createElement('canvas');
            c.width = video.videoWidth; c.height = video.videoHeight;
            const ctx = c.getContext('2d');
            if (facing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
            ctx.drawImage(video, 0, 0);
            c.toBlob((blob) => {
                if (!blob) return;
                const file = new File([blob], `foto_${Date.now()}.jpg`, { type: 'image/jpeg' });
                scelti.push({ file, url: URL.createObjectURL(file) });
                avviso.textContent = senzaServer ? NOTA : '';
                disegna();
                stop();
            }, 'image/jpeg', 0.92);
        });
        btnUser.addEventListener('click', () => start('user'));
        btnEnv.addEventListener('click', () => start('environment'));
        btnClose.addEventListener('click', stop);
        start('user');
    };

    const togli = (x) => {
        if (x.url) URL.revokeObjectURL(x.url);
        scelti = scelti.filter((y) => y !== x);
        disegna();
    };

    const lista = el('div');
    const coda = el('div');
    coda.style.cssText = 'max-height:180px;overflow:auto;margin-top:8px;';
    const codaBar = el('div');
    codaBar.style.cssText = 'display:none;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;';
    const codaLabel = el('span', { textContent: '📋 Log invii' });
    codaLabel.style.cssText = 'font-size:.85rem;color:var(--text-muted,#8b949e);';
    const btnSvuotaLog = el('button', { type: 'button', className: 'btn btn-sm btn-danger', textContent: '🗑️ Svuota log' });
    btnSvuotaLog.style.width = 'auto';
    btnSvuotaLog.addEventListener('click', () => { inCoda.clear(); disegna(); });
    codaBar.append(codaLabel, btnSvuotaLog);
    const avviso = el('div', { role: 'status' });
    avviso.setAttribute('aria-live', 'polite');
    const invia = el('button', { type: 'button', className: 'btn btn-primary' });

    const riga = (...figli) => {
        const r = el('div', {}, ...figli);
        r.style.cssText = 'display:flex;gap:8px;align-items:center;margin:6px 0;min-width:0';
        return r;
    };
    const testo = (t) => {
        const s = el('span', { textContent: t });
        s.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere;font-size:.85rem';
        return s;
    };

    function disegna() {
        lista.replaceChildren(...scelti.map((x) => {
            const icona = x.url ? el('img', { src: x.url, alt: '', width: 40, height: 40 }) : el('span', { textContent: '📄' });
            if (x.url) icona.style.objectFit = 'cover';
            const via = el('button', { type: 'button', className: 'btn btn-sm btn-danger', textContent: '🗑️', disabled: busy });
            via.setAttribute('aria-label', `Rimuovi ${x.file.name}`);
            via.style.width = 'auto';
            via.addEventListener('click', () => togli(x));
            return riga(icona, testo(`${x.file.name} (${peso(x.file.size)})`), via);
        }));
        const voci = [...inCoda.values()];
        coda.replaceChildren(...voci.map((v) => riga(testo(`${v.stato} ${v.nome}`))));
        codaBar.style.display = voci.length ? 'flex' : 'none';
        codaLabel.textContent = `📋 Log invii (${voci.length})`;
        invia.textContent = busy ? '⏳ Cifratura…' : `📤 Invia (${scelti.length})`;
        invia.disabled = busy || senzaServer || !scelti.length;
    }

    invia.addEventListener('click', async () => {
        busy = true;
        avviso.textContent = '';
        disegna();
        await controlla();
        for (const x of senzaServer ? [] : [...scelti]) {
            const { file } = x;
            if (!scelti.includes(x)) continue;
            if (file.size > MAX) { avviso.textContent = `⚠️ ${file.name}: supera 1 GB.`; continue; }
            const id = crypto.randomUUID();
            const r = await chiedi({
                type: 'OUTBOX_ENQUEUE', id, blob: file,
                contentType: file.type || 'application/octet-stream',
                headers: { 'X-File-Name': encodeURIComponent(file.name) }
            }, 10 * 60 * 1000);
            if (!r.success) {
                avviso.textContent = r.error === 'VAULT_LOCKED' ? '🔒 Caveau chiuso: sblocca e premi di nuovo Invia.'
                    : `⚠️ ${file.name} non accodato (${r.error}).`;
                break;
            }
            inCoda.set(id, { nome: file.name, stato: '⏳ In coda:' });
            togli(x);
        }
        busy = false;
        disegna();
    });

    // Un invio è consegnato quando sparisce dalla coda (cioè dopo la conferma del server)
    setInterval(async () => {
        if (document.hidden || ![...inCoda.values()].some((v) => !v.stato.startsWith('✅'))) return;
        const r = await chiedi({ type: 'OUTBOX_LIST' }, 4000);
        if (!r.success) return;
        for (const [id, v] of inCoda) {
            const item = r.items.find((i) => i.id === id);
            v.stato = !item ? '✅ Consegnato:'
                : item.attempts ? `🔁 Riprovo (${item.lastStatus || 'rete'}):` : '⏳ In coda:';
        }
        disegna();
    }, 5000);

    // Chiusura sessione o purga: via la selezione
    for (const id of ['PA-btn-lock-session', 'PA-btn-purge']) {
        document.getElementById(id)?.addEventListener('click', () => {
            [...scelti].forEach(togli);
            inCoda.clear();
            disegna();
        });
    }

    const btnFoto = el('button', { type: 'button', className: 'btn', textContent: '📷 Scatta foto' });
    btnFoto.addEventListener('click', scattaFoto);
    // fallback nascosto per browser senza getUserMedia (stesso comportamento di prima)
    const fallbackCapture = scelta('📷', { accept: 'image/*', capture: 'user' });
    fallbackCapture.hidden = true;
    fallbackCapture.querySelector('input')?.setAttribute('id', 'PA-invio-capture-fallback');

    const card = el('div', { className: 'card' },
        el('div', { className: 'card-title' }, el('span', { textContent: '📤 Invia file e foto' })),
        btnFoto,
        fallbackCapture,
        scelta('📎 Scegli file', { multiple: '' }),
        lista, invia, avviso, codaBar, coda);
    document.querySelector('.grid-layout > main')?.prepend(card);
    disegna();
    controlla();
    window.addEventListener('online', () => {
    controlla();
    chiedi({ type: 'OUTBOX_FLUSH' }, 60000);
});
})();
