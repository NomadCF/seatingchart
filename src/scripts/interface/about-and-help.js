function openGroupManagerModal() {
  renderGroupManager();
  const modal = el('groupManagerModal');
  if (modal) modal.classList.add('show');
  ModernizationSuite?.enhanceRenderedWorkspace?.();
}

function closeGroupManagerModal() {
  clearGroupManagerCarry();
  const modal = el('groupManagerModal');
  if (modal) modal.classList.remove('show');
}

function renderFeatureList(targetId) {
  const target = el(targetId);
  if (!target) return;
  target.innerHTML = PROJECT_FEATURES.map(feature => `
        <div class="feature-card">
          <strong>${escapeHtml(feature.title)}</strong>
          <span>${escapeHtml(feature.text)}</span>
        </div>
      `).join('');
}

function renderAllFeatureLists() {
  renderFeatureList('aboutFeatureList');
  renderFeatureList('settingsFeatureList');
}

let paypalDonationSdkPromise = null;

function paypalDonationTargets() {
  return Array.from(document.querySelectorAll('[data-paypal-donate-target]'));
}

function setPayPalDonationStatus(target, message, state = 'waiting') {
  if (!target) return;
  target.dataset.paypalDonationState = state;
  target.replaceChildren();
  const status = document.createElement('span');
  status.textContent = message;
  target.appendChild(status);
}

function loadPayPalDonationSdk() {
  if (window.PayPal?.Donation?.Button) return Promise.resolve(window.PayPal);
  if (paypalDonationSdkPromise) return paypalDonationSdkPromise;
  paypalDonationSdkPromise = loadExternalScriptOnce({
    src: PAYPAL_DONATION_CONFIG.sdkUrl,
    markerAttribute: 'data-paypal-donation-sdk',
    ready: () => Boolean(window.PayPal?.Donation?.Button),
    errorMessage: 'PayPal donation controls could not be loaded.',
    timeoutMs: 20000
  }).then(() => window.PayPal).finally(() => {
    paypalDonationSdkPromise = null;
  });
  return paypalDonationSdkPromise;
}

async function initializePayPalDonationButtons() {
  const targets = paypalDonationTargets().filter(target => !['loading', 'rendered'].includes(target.dataset.paypalDonationState));
  if (!targets.length) return;
  targets.forEach(target => setPayPalDonationStatus(target, 'Loading optional PayPal donation button...', 'loading'));
  try {
    const paypal = await loadPayPalDonationSdk();
    for (const target of targets) {
      target.replaceChildren();
      target.dataset.paypalDonationState = 'rendering';
      const button = paypal.Donation.Button({
        env: 'production',
        hosted_button_id: PAYPAL_DONATION_CONFIG.hostedButtonId,
        image: { ...PAYPAL_DONATION_CONFIG.image }
      });
      await Promise.resolve(button.render(`#${target.id}`));
      target.dataset.paypalDonationState = 'rendered';
    }
  } catch {
    targets.forEach(target => setPayPalDonationStatus(target, 'The optional PayPal donation button is unavailable while offline or blocked by the browser.', 'unavailable'));
  }
}

function installPayPalDonationSupport() {
  const aboutModal = el('aboutModal');
  if (!aboutModal || aboutModal.dataset.paypalDonationObserver === 'true') return;
  aboutModal.dataset.paypalDonationObserver = 'true';
  if (typeof MutationObserver !== 'function') return;
  const observer = new MutationObserver(() => {
    if (aboutModal.classList.contains('show')) initializePayPalDonationButtons();
  });
  observer.observe(aboutModal, { attributes: true, attributeFilter: ['class'] });
}

function openChangeLogModal() {
  renderChangeLog();
  const modal = el('changeLogModal');
  if (modal) modal.classList.add('show');
}

function closeChangeLogModal() {
  const modal = el('changeLogModal');
  if (modal) modal.classList.remove('show');
}

function updateLicenseInfo() {
  if (el('aboutLicenseSummary')) el('aboutLicenseSummary').textContent = APP_LICENSE.shortText;
  if (el('settingsLicenseSummary')) el('settingsLicenseSummary').textContent = APP_LICENSE.shortText;
  if (el('licenseName')) el('licenseName').textContent = APP_LICENSE.name;
  if (el('licenseSpdx')) el('licenseSpdx').textContent = APP_LICENSE.spdx || 'MIT';
  if (el('licenseHolder')) el('licenseHolder').textContent = APP_LICENSE.holder;
  if (el('licenseYear')) el('licenseYear').textContent = APP_LICENSE.year;
  if (el('licenseText')) el('licenseText').textContent = APP_LICENSE.text;
}

function openLicenseModal() {
  updateLicenseInfo();
  const modal = el('licenseModal');
  if (modal) modal.classList.add('show');
}

function closeLicenseModal() {
  const modal = el('licenseModal');
  if (modal) modal.classList.remove('show');
}

function appLicenseMetadata() {
  return {
    name: APP_LICENSE.name,
    spdx: APP_LICENSE.spdx || 'MIT',
    holder: APP_LICENSE.holder,
    year: APP_LICENSE.year,
    shortText: APP_LICENSE.shortText,
    text: APP_LICENSE.text
  };
}

function updateAboutInfo() {
  if (el('aboutRevision')) el('aboutRevision').textContent = APP_REVISION;
  if (el('aboutUpdated')) el('aboutUpdated').textContent = APP_LAST_UPDATED;
  if (el('settingsRevision')) el('settingsRevision').textContent = APP_REVISION;
  if (el('settingsUpdated')) el('settingsUpdated').textContent = APP_LAST_UPDATED;
  updateLicenseInfo();
  renderAllFeatureLists();
}

