/**
 * 🌀🪖 Panzer-Core-Framework — Visore Isolato per Documenti PA (js/sandbox_viewer.js)
 *
 * v1.0.4.0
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
 */
(function () {
    'use strict';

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

    // 📚 Stato per il rendering PDF ibrido (buffer completi in RAM + finestra attiva anti-salto).
    const INITIAL_PDF_PAGES = 5;
    const PDF_WINDOW_RADIUS = 2; // 📐 Finestra attiva di ~5 pagine (idx - 2 .. idx + 2)
    let pdfState = null;
    let pdfScrollRaf = null;
    let pdfScrollListenerAttached = false;

    // 🛑 Vincoli difensivi sui parametri ricevuti dal contesto applicativo principale.
    const isValidZoom = (z) => typeof z === 'number' && Number.isFinite(z) && z >= 0.5 && z <= 3.0;
    const isValidMime = (m) =>
        typeof m === 'string' &&
        m.length > 0 &&
        m.length <= 100 &&
        /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(m.split(';')[0].trim());

    // 📤 Invio sicuro verso il parent usando la porta dedicata se disponibile, con fallback su window.parent.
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

    // 🧹 Revoca un singolo Object URL e lo rimuove dall'elenco tracciato.
    const revokeSingleUrl = (url) => {
        if (!url) return;
        try {
            URL.revokeObjectURL(url);
        } catch (_) {}
        const idx = currentUrls.indexOf(url);
        if (idx !== -1) currentUrls.splice(idx, 1);
    };

    // 🧹 Revoca tutti gli Object URL creati nel contesto del visore per rilasciare le risorse locali.
    const revokeLocalUrls = () => {
        for (let i = 0; i < currentUrls.length; i++) {
            try {
                URL.revokeObjectURL(currentUrls[i]);
            } catch (_) {}
        }
        currentUrls = [];
    };

    // 📐 Stima l'altezza di una singola pagina PDF in pixel in base alla larghezza disponibile e allo zoom corrente.
    const estimatePdfPageHeightPx = (entry) => {
        const availWidth = (root && root.clientWidth > 0)
            ? root.clientWidth
            : ((scroller && scroller.clientWidth > 0) ? scroller.clientWidth : (window.innerWidth || 360));
        const pageWidth = currentZoomVal > 1.001 ? Math.round(availWidth * currentZoomVal) : Math.max(100, availWidth - 16);
        const ratio = (entry && entry.aspectRatio > 0) ? entry.aspectRatio : 1.414;
        return Math.max(120, Math.round(pageWidth * ratio));
    };

    // 📏 Applica lo stile coerente (zoom o 100%) a una singola immagine di pagina PDF.
    const stylePdfPageElement = (pageImg, isZoomedMode, targetPx) => {
        if (!pageImg) return;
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
    };

    // 🧩 Monta una pagina PDF dal buffer in RAM dentro il relativo slot.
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
                entry.slotEl.style.minHeight = '';
            }
        }, { once: true });

        pageImg.src = url;
        entry.slotEl.replaceChildren(pageImg);
        entry.imgEl = pageImg;
        entry.mounted = true;
    };

    // 🧹 Smonta una pagina PDF fuori finestra mantenendo l'altezza del segnaposto per evitare salti visivi.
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

        entry.slotEl.style.minHeight = `${measuredHeight}px`;
        entry.slotEl.replaceChildren();
        entry.imgEl = null;
        entry.mounted = false;

        if (entry.url) {
            revokeSingleUrl(entry.url);
            entry.url = null;
        }
    };

    // 🔄 Aggiorna la finestra attiva delle pagine PDF durante lo scroll compensando eventuali variazioni sopra la vista.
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

    // 🖐️ Ascoltatore scroll throttled via rAF per aggiornare la finestra ibrida delle pagine PDF.
    const handlePdfScroll = () => {
        if (!pdfState || channelSealed) return;
        if (pdfScrollRaf) return;
        pdfScrollRaf = requestAnimationFrame(() => {
            pdfScrollRaf = null;
            syncPdfHybridWindow();
        });
    };

    // 🧹 Pulisce lo stato PDF ibrido e rimuove il listener di scroll.
    const cleanupPdfHybridState = () => {
        if (pdfScrollRaf) {
            cancelAnimationFrame(pdfScrollRaf);
            pdfScrollRaf = null;
        }
        if (pdfScrollListenerAttached && scroller) {
            scroller.removeEventListener('scroll', handlePdfScroll);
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

    // 🔭 Applica il livello di ingrandimento (zoom) in modo deterministico su desktop e mobile, senza blocchi al rientro sul 100%.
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
    };

    // 📚🛡️ Motore PDF eseguito interamente nell'iframe: nessun download né WebAssembly, tutto arriva dal contesto principale.
    const MAX_PDF_PAGES = 500;
    let pdfWorker = null;

    const toModuleUrl = (source) => {
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        currentUrls.push(url);
        return url;
    };

    // 🧵 Worker da Blob locale; se il browser lo nega, pdf.js lavora nel thread del frame (sempre isolato).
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

    const rasterizePdf = async (data) => {
        if (root) root.textContent = '⏳📄 Elaborazione isolata...';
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
                    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
                    if (blob) pageBuffers.push(await blob.arrayBuffer());
                } finally {
                    canvas.width = 0;
                    canvas.height = 0;
                    page.cleanup();
                }
                if (root) root.textContent = `⏳📄 Pagina ${pageNum} / ${total}`;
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

    // 🔒 Bonifica completa locale di DOM, URL, stato PDF ibrido e chiusura porta MessageChannel.
    const sealAndWipeViewer = () => {
        if (channelSealed) return;
        channelSealed = true;
        cleanupPdfHybridState();
        revokeLocalUrls();
        if (pdfWorker) {
            pdfWorker.terminate();
            pdfWorker = null;
        }
        if (root) root.replaceChildren();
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

    // 📩 Gestione unificata dei comandi provenienti dal parent (su porta MessageChannel o window.parent).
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

            // 🖼️📄 Montaggio locale del contenuto (immagine, PDF ibrido in RAM o risorsa generica).
            if (data.type === 'PANZER_RENDER_VIEWER') {
                if (!isValidMime(data.mimeType)) return;
                if (data.zoom !== undefined && !isValidZoom(data.zoom)) return;

                cleanupPdfHybridState();
                revokeLocalUrls();
                if (root) root.replaceChildren();
                const mime = data.mimeType.split(';')[0].trim().toLowerCase();
                let mountedCount = 0;

                if (mime.startsWith('image/') && data.buffer instanceof ArrayBuffer) {
                    const blob = new Blob([data.buffer], { type: mime });
                    const objUrl = URL.createObjectURL(blob);
                    currentUrls.push(objUrl);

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
                    mountedCount = 1;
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

                    wrapper.appendChild(pagesFrag);
                    root.appendChild(wrapper);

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

                    if (scroller && !pdfScrollListenerAttached) {
                        scroller.addEventListener('scroll', handlePdfScroll, { passive: true });
                        pdfScrollListenerAttached = true;
                    }
                } else if (data.buffer instanceof ArrayBuffer) {
                    const gBlob = new Blob([data.buffer], { type: mime });
                    const gUrl = URL.createObjectURL(gBlob);
                    currentUrls.push(gUrl);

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

    // 📡🤝 Segnalazione iniziale di disponibilità del ricevitore (handshake di sessione).
    postUpstream({ type: 'PANZER_VIEWER_READY' });

    // 💓 Segnalazione attività utente al contesto principale (throttle 5 s).
    // Il genitore non può osservare gli eventi dentro l'iframe a origine opaca.
    let lastActivitySent = 0;
    const ACTIVITY_THROTTLE_MS = 5000;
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