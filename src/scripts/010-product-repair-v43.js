const ProductRepairV43 = (() => {
  const ONBOARDING_KEY = 'classroomSeatingPlannerSecurityOnboardingV6';
  let installed = false;
  function markOnboardingSeen() {
    safeStorageSet('localStorage', ONBOARDING_KEY, 'true');
  }

  function onboardingHasBeenSeen() {
    return safeStorageGet('localStorage', ONBOARDING_KEY) === 'true';
  }

  function ensureOnboardingShell() {
    if (document.getElementById('gettingStartedModal')) return;
    const modal = document.createElement('div');
    modal.id = 'gettingStartedModal';
    modal.className = 'modal-backdrop v44-onboarding-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'gettingStartedTitle');
    document.body.appendChild(modal);
  }

  function openGettingStarted({ automatic = false } = {}) {
    ensureOnboardingShell();
    const modal = document.getElementById('gettingStartedModal');
    if (!modal) return;
    modal.dataset.automatic = automatic ? 'true' : 'false';
    modal.classList.add('show');
    document.body.classList.add('v44-onboarding-open');
  }

  function closeGettingStarted() {
    document.getElementById('gettingStartedModal')?.classList.remove('show');
    document.body.classList.remove('v44-onboarding-open');
    markOnboardingSeen();
  }

  // The new home screen takes over first-run navigation.
  function updateThemeChoices() {}
  function install() {
    if (installed) return;
    installed = true;
    document.body.classList.add('product-v43');
    document.body.dataset.productExperience = '4.3';
    document.body.dataset.workspaceExperience = '4.3';
    ensureOnboardingShell();
  }
  function afterReady() {}
  return Object.freeze({ install, afterReady, openGettingStarted, closeGettingStarted, updateThemeChoices });
})();


