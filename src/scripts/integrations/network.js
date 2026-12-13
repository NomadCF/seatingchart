async function fetchWithTimeout(url, options = {}, timeoutMs = NETWORK_TIMEOUT_MS) {
  const duration = Math.max(1000, Math.min(180000, Number(timeoutMs) || NETWORK_TIMEOUT_MS));
  const controller = new AbortController();
  const externalSignal = options.signal;
  let timedOut = false;
  const abortFromCaller = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) abortFromCaller();
    else externalSignal.addEventListener('abort', abortFromCaller, { once: true });
  }
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, duration);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error(`Network request timed out after ${Math.ceil(duration / 1000)} seconds.`);
      timeoutError.code = 'NETWORK_TIMEOUT';
      timeoutError.cause = error;
      throw timeoutError;
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener?.('abort', abortFromCaller);
  }
}

function loadExternalScriptOnce({ src, markerAttribute, ready, errorMessage, timeoutMs = 20000 }) {
  if (typeof ready === 'function' && ready()) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    let script = document.querySelector(`script[${markerAttribute}]`);
    let settled = false;
    let timer = 0;
    const finish = (ok, error = null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onError);
      if (ok && (!ready || ready())) resolve(true);
      else {
        if (script && (!ready || !ready())) script.remove();
        reject(error || new Error(errorMessage));
      }
    };
    const onLoad = () => finish(true);
    const onError = () => finish(false, new Error(errorMessage));
    timer = window.setTimeout(() => finish(false, new Error(`${errorMessage} The script load timed out.`)), timeoutMs);
    const created = !script;
    if (created) {
      script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.defer = true;
      script.setAttribute(markerAttribute, 'true');
    }
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (created) document.head.appendChild(script);
  });
}

