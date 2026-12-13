let googleAnalyticsLoadPromise = null;
let googleAnalyticsConfigured = false;

function googleAnalyticsEnabled() {
  return APP_CONFIG.district.allowAnalytics && safeStorageGet('localStorage', GOOGLE_ANALYTICS_DISABLED_STORAGE_KEY) === 'false';
}

function googleAnalyticsRuntimeSupported() {
  const protocol = String(window.location?.protocol || '');
  const userAgent = String(window.navigator?.userAgent || '');
  return ['http:', 'https:'].includes(protocol) && !/jsdom|node\.js/i.test(userAgent);
}

function updateGoogleAnalyticsStatus(message = '') {
  const status = el('googleAnalyticsSettingsStatus');
  const enabled = googleAnalyticsEnabled();
  const checkbox = el('settingGoogleAnalyticsEnabled');
  if(checkbox)checkbox.disabled=!APP_CONFIG.district.allowAnalytics;
  if (checkbox && checkbox.checked !== enabled) checkbox.checked = enabled;
  if (!status) return;
  if (message) { status.textContent = message; return; }
  if (!enabled) {
    status.textContent = 'Disabled on this browser. The Google tag is not loaded on future page loads, and collection is disabled for the current page.';
    return;
  }
  if (!googleAnalyticsRuntimeSupported()) {
    status.textContent = 'Enabled, but analytics runs only when the planner is hosted over HTTP or HTTPS. Local file copies do not load the Google tag.';
    return;
  }
  status.textContent = googleAnalyticsConfigured ? 'Enabled for this hosted page.' : 'Enabled. The Google tag will load for this hosted page.';
}

function configureGoogleAnalyticsQueue() {
  if (googleAnalyticsConfigured) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', { analytics_storage: 'granted' });
  window.gtag('js', new Date());
  window.gtag('config', GOOGLE_ANALYTICS_MEASUREMENT_ID);
  googleAnalyticsConfigured = true;
}

async function initializeGoogleAnalytics() {
  const enabled = googleAnalyticsEnabled();
  window[`ga-disable-${GOOGLE_ANALYTICS_MEASUREMENT_ID}`] = !enabled;
  updateGoogleAnalyticsStatus();
  if (!enabled || !googleAnalyticsRuntimeSupported()) return false;
  configureGoogleAnalyticsQueue();
  if (!googleAnalyticsLoadPromise) {
    updateGoogleAnalyticsStatus('Loading the Google Analytics tag for this hosted page...');
    googleAnalyticsLoadPromise = loadExternalScriptOnce({
      src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_ANALYTICS_MEASUREMENT_ID)}`,
      markerAttribute: 'data-google-analytics',
      errorMessage: 'Google Analytics could not be loaded.',
      timeoutMs: 20000
    }).catch(error => {
      googleAnalyticsLoadPromise = null;
      document.querySelector('script[data-google-analytics]')?.remove();
      throw error;
    });
  }
  try {
    await googleAnalyticsLoadPromise;
    updateGoogleAnalyticsStatus('Enabled for this hosted page. No classroom data is added as a custom analytics event.');
    return true;
  } catch (_) {
    updateGoogleAnalyticsStatus('Enabled, but the Google Analytics tag is currently blocked, offline, or unavailable.');
    return false;
  }
}

function setGoogleAnalyticsEnabled(enabled, options = {}) {
  const next = APP_CONFIG.district.allowAnalytics && !!enabled;
  const persisted = next
    ? safeStorageSet('localStorage', GOOGLE_ANALYTICS_DISABLED_STORAGE_KEY, 'false')
    : safeStorageSet('localStorage', GOOGLE_ANALYTICS_DISABLED_STORAGE_KEY, 'true');
  window[`ga-disable-${GOOGLE_ANALYTICS_MEASUREMENT_ID}`] = !next;
  if (typeof window.gtag === 'function') {
    window.gtag('consent', 'update', { analytics_storage: next ? 'granted' : 'denied' });
  }
  if (next) void initializeGoogleAnalytics();
  else updateGoogleAnalyticsStatus(persisted ? '' : 'Analytics is disabled for this page, but the browser could not persist the preference.');
  if (options.announce !== false) {
    setLiveStatusMessage(next ? 'Google Analytics enabled on this browser.' : 'Google Analytics disabled on this browser.');
  }
}

