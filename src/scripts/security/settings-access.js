let pendingPlannerAccess = null;

function settingsAccessRequirement(area = 'Settings') {
  const cfg = pageSettings();
  if (cfg.keepUnlocked && currentSessionEncryptionKey() && !uiState.pageLocked && !uiState.visibilityMode) return null;
  if (area === 'Print & share' && !cfg.protectShare) return null;
  const method = area === 'Print & share' && cfg.settingsAccessMethod === 'none' ? 'auto' : cfg.settingsAccessMethod || 'auto';
  const lockAvailable = !!getLockCredential();
  const eyeAvailable = !!getVisibilityCredential();
  const encryptionAvailable = !!currentSessionEncryptionKey();
  const make = (type) => {
    if (type === 'lock' && lockAvailable) return { type, label: 'Lock/Unlock PIN', message: 'Enter the Lock/Unlock PIN to open Settings.' };
    if (type === 'eye' && eyeAvailable) return { type, label: 'Presentation Mode PIN', message: 'Enter the Presentation Mode PIN to open Settings.' };
    if (type === 'encryption' && encryptionAvailable) return { type, label: 'Encryption key', message: 'Enter the current session encryption key to open Settings.' };
    return null;
  };
  if (method === 'none') return null;
  if (method === 'lock' || method === 'eye' || method === 'encryption') return make(method) || make('encryption');
  return make('lock') || make('eye') || make('encryption');
}

function settingsAccessRequirementText() {
  const req = settingsAccessRequirement();
  const method = pageSettings().settingsAccessMethod || 'auto';
  if (pageSettings().keepUnlocked && !req) return 'Keep unlocked is on. Lock the planner or log out before stepping away.';
  if (req) return `Settings access currently requires: ${req.label}.`;
  if (method === 'none') return 'Settings access is currently unlocked. Anyone using this unlocked page can open Settings until this is changed.';
  if (method === 'auto') return 'Settings access is currently open because no Lock PIN, Presentation PIN, or session encryption key is configured.';
  return `Settings access is currently open because the selected ${method === 'lock' ? 'Lock PIN' : method === 'eye' ? 'Presentation PIN' : 'Encryption key'} is not configured.`;
}

async function verifySettingsAccessSecret(secret, requirement) {
  const value = String(secret || '');
  if (!requirement || !value) return false;
  if (requirement.type === 'lock') return verifyPageLockSecret(value);
  if (requirement.type === 'eye') return verifyHashedCredential(VISIBILITY_CREDENTIAL_KEY, value);
  if (requirement.type === 'encryption') return value === currentSessionEncryptionKey();
  return false;
}

function showSettingsAccessError(message) {
  const node = el('settingsAccessError');
  if (!node) return;
  node.textContent = String(message || 'Could not open Settings.');
  node.style.display = 'block';
}

function closeSettingsAccessModal() {
  pendingPlannerAccess = null;
  if (el('settingsAccessInput')) el('settingsAccessInput').value = '';
  el('settingsAccessModal')?.classList.remove('show');
}

function openSettingsAccessModal(requirement, area = 'Settings', resume = openSettingsModal) {
  pendingPlannerAccess = {area, resume, classId:state.activeClassId};
  el('settingsAccessTitle').textContent = area + ' locked';
  el('settingsAccessContinueBtn').textContent = 'Open ' + area;
  const modal = el('settingsAccessModal');
  const input = el('settingsAccessInput');
  const error = el('settingsAccessError');
  const message = el('settingsAccessMessage');
  const label = el('settingsAccessInputLabel');
  if (!modal || !input) return;
  input.value = '';
  modal.dataset.requirementType = requirement?.type || '';
  if (message) message.textContent = requirement.message.replace('Settings', area);
  if (label) label.textContent = requirement?.label || 'PIN/password or encryption key';
  if (error) { error.textContent = ''; error.style.display = 'none'; }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

async function attemptSettingsAccess() {
  const modal = el('settingsAccessModal');
  const input = el('settingsAccessInput');
  const type = modal?.dataset?.requirementType || '';
  const pending = pendingPlannerAccess;
  if (!pending || !modal.classList.contains('show')) return;
  const requirement = settingsAccessRequirement(pending.area);
  if (!requirement || requirement.type !== type) return closeSettingsAccessModal();
  const secret = String(input?.value || '');
  if (!secret) { showSettingsAccessError(`Enter the ${requirement.label}.`); return; }
  try {
    const ok = await verifySettingsAccessSecret(secret, requirement);
    if (pending !== pendingPlannerAccess || !modal.classList.contains('show') ||
        uiState.pageLocked || uiState.visibilityMode || state.activeClassId !== pending.classId) return;
    if (!ok) {
      showSettingsAccessError(`Incorrect ${requirement.label}.`);
      input?.select();
      input?.focus();
      return;
    }
    closeSettingsAccessModal();
    pending.resume();
  } catch (err) {
    showSettingsAccessError(err.message || 'Could not verify Settings access.');
  }
}

function promptForShareAccess(resume) {
  const requirement = settingsAccessRequirement('Print & share');
  if (!requirement) return false;
  openSettingsAccessModal(requirement, 'Print & share', resume);
  return true;
}

function requestOpenSettingsModal() {
  if (uiState.pageLocked || uiState.visibilityMode || uiState.loggingOut) return;
  const requirement = settingsAccessRequirement();
  if (!requirement) {
    openSettingsModal();
    return;
  }
  openSettingsAccessModal(requirement);
}

