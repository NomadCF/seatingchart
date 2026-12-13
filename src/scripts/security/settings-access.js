function settingsAccessRequirement() {
  const cfg = pageSettings();
  const method = cfg.settingsAccessMethod || 'auto';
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
  if (method === 'lock' || method === 'eye' || method === 'encryption') return make(method);
  return make('lock') || make('eye') || make('encryption');
}

function settingsAccessRequirementText() {
  const req = settingsAccessRequirement();
  const method = pageSettings().settingsAccessMethod || 'auto';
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
  el('settingsAccessModal')?.classList.remove('show');
}

function openSettingsAccessModal(requirement) {
  const modal = el('settingsAccessModal');
  const input = el('settingsAccessInput');
  const error = el('settingsAccessError');
  const message = el('settingsAccessMessage');
  const label = el('settingsAccessInputLabel');
  if (!modal || !input) return;
  input.value = '';
  modal.dataset.requirementType = requirement?.type || '';
  if (message) message.textContent = requirement?.message || 'Enter the required credential to open Settings.';
  if (label) label.textContent = requirement?.label || 'PIN/password or encryption key';
  if (error) { error.textContent = ''; error.style.display = 'none'; }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

async function attemptSettingsAccess() {
  const modal = el('settingsAccessModal');
  const input = el('settingsAccessInput');
  const type = modal?.dataset?.requirementType || '';
  const requirement = settingsAccessRequirement();
  if (!requirement || requirement.type !== type) {
    closeSettingsAccessModal();
    openSettingsModal();
    return;
  }
  const secret = String(input?.value || '');
  if (!secret) { showSettingsAccessError(`Enter the ${requirement.label}.`); return; }
  try {
    const ok = await verifySettingsAccessSecret(secret, requirement);
    if (!ok) {
      showSettingsAccessError(`Incorrect ${requirement.label}.`);
      input?.select();
      input?.focus();
      return;
    }
    closeSettingsAccessModal();
    openSettingsModal();
  } catch (err) {
    showSettingsAccessError(err.message || 'Could not verify Settings access.');
  }
}

function requestOpenSettingsModal() {
  const requirement = settingsAccessRequirement();
  if (!requirement) {
    openSettingsModal();
    return;
  }
  openSettingsAccessModal(requirement);
}

