/* Release lifecycle: avoid routing the accessibility link and reload only after activation. */
document.querySelector('.skip-link')?.addEventListener('click', event => {
  const target = document.getElementById('main');
  if (!target) return;
  event.preventDefault();
  target.focus();
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const hadController = !!navigator.serviceWorker.controller;
      let asked = null;
      let accepted = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && accepted) window.location.reload();
      });
      const registration = await navigator.serviceWorker.register('sw.js', {updateViaCache:'none'});
      const offerUpdate = () => {
        const worker = registration.waiting;
        if (!worker || !navigator.serviceWorker.controller || worker === asked) return;
        asked = worker;
        if (window.confirm('Nova versão disponível. Salve suas alterações antes de continuar. Atualizar agora?')) {
          accepted = true;
          worker.postMessage('skipWaiting');
        }
      };
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offerUpdate();
        });
      });
      offerUpdate();
      setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
    } catch (error) { console.warn('[SW] Registro indisponível:', error); }
  });
}
