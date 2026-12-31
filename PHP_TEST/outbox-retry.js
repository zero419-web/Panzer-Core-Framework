// Da includere nell'app: ritenta la coda ogni 10 minuti finché l'app è aperta
setInterval(() => {
    navigator.serviceWorker?.controller?.postMessage({ type: 'OUTBOX_FLUSH' });
}, 10 * 60 * 1000);
