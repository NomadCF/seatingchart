async function registerHostedServiceWorker() {
  const status = window.__plannerPwaStatus = {
    supported: 'serviceWorker' in navigator,
    eligibleOrigin: /^https?:$/.test(location.protocol) && location.hostname !== 'example.test',
    registered: false,
    controlling: Boolean(navigator.serviceWorker?.controller),
    error: ''
  };
  const announceStatus = () => window.dispatchEvent(new CustomEvent('planner-pwa-status-changed', { detail: { ...status } }));
  if (!status.supported || !status.eligibleOrigin) {
    announceStatus();
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.register('./service-worker.js', { scope: './', updateViaCache: 'none' });
    window.__plannerServiceWorkerRegistration = registration;
    status.registered = true;
    status.controlling = Boolean(navigator.serviceWorker.controller);
    announceStatus();
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      status.controlling = Boolean(navigator.serviceWorker.controller);
      announceStatus();
    });
    const announceWaitingUpdate = () => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        window.dispatchEvent(new CustomEvent('planner-update-available', { detail: { registration } }));
      }
    };
    announceWaitingUpdate();
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) announceWaitingUpdate();
      });
    });
    return true;
  } catch (error) {
    status.error = String(error?.message || error || 'Unknown service-worker registration error');
    announceStatus();
    recordStorageFailure('service-worker-register', 'service-worker.js', error);
    return false;
  }
}

