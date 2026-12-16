function passwordStrengthDetails(password) {
  const text = String(password || '');
  // Count Unicode characters for new passwords. Never normalize the encryption key.
  const length = Array.from(text).length;
  const missing = MIN_PASSWORD_LENGTH - length;
  const acceptable = missing <= 0;
  const label = acceptable ? `${length} characters · Minimum met`
    : `Add ${missing} more character${missing === 1 ? '' : 's'} to reach ${MIN_PASSWORD_LENGTH}.`;
  // Length beyond the minimum is advice, never an extra acceptance test.
  const tips = [length >= 16 ? 'Keep this password somewhere safe.' : 'A longer password or a memorable passphrase is recommended.'];
  return { acceptable, label, color: acceptable ? '#167154' : '#996006', width: `${Math.min(100, length / MIN_PASSWORD_LENGTH * 100)}%`, tips };
}

function renderPasswordStrengthHtml(password) {
  const details = passwordStrengthDetails(password);
  return `<div class="password-strength-label">${escapeHtml(details.label)}</div><div class="password-strength-bar" style="--strength-width:${details.width};--strength-color:${details.color}"><span class="password-strength-fill"></span></div><div>${escapeHtml(details.tips[0])}</div>`;
}

function updatePasswordStrengthDisplay(inputId, targetId) {
  const target = el(targetId);
  if (!target) return;
  const value = String(el(inputId)?.value || '');
  if (value) target.innerHTML = renderPasswordStrengthHtml(value);
  else target.textContent = PASSWORD_GUIDANCE;
}

function shouldShowWelcomeSecuritySetup() {
  return !currentSessionEncryptionKey();
}

function showWelcomeSecurityError(message) {
  const node = el('welcomeEncryptionError');
  if (!node) return;
  node.textContent = String(message || 'Could not set the encryption password.');
  node.hidden = false;
}

function clearWelcomeSecurityError() {
  const node = el('welcomeEncryptionError');
  if (!node) return;
  node.textContent = '';
  node.hidden = true;
}

function setWelcomePasswordVisibility(targetId, visible) {
  const input = el(targetId);
  if (input) input.type = visible ? 'text' : 'password';
  const buttonId = targetId === 'welcomeEncryptionKeyConfirmInput' ? 'welcomeTogglePasswordConfirmBtn' : 'welcomeTogglePasswordBtn';
  const btn = el(buttonId);
  if (btn) {
    btn.textContent = visible ? 'Hide' : 'Show';
    btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    btn.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    btn.title = visible ? 'Hide this password' : 'Show this password';
  }
}

function setWelcomePasswordFieldsHidden() {
  setWelcomePasswordVisibility('welcomeEncryptionKeyInput', false);
  setWelcomePasswordVisibility('welcomeEncryptionKeyConfirmInput', false);
}

function toggleWelcomePasswordVisibility(targetId = 'welcomeEncryptionKeyInput') {
  const input = el(targetId);
  setWelcomePasswordVisibility(targetId, !(input && input.type === 'text'));
}

function openWelcomeSecurityModalCore() {
  const modal = el('welcomeSecurityModal');
  const input = el('welcomeEncryptionKeyInput');
  const confirm = el('welcomeEncryptionKeyConfirmInput');
  if (!modal || !input || !confirm) return;
  input.value = '';
  confirm.value = '';
  setWelcomePasswordFieldsHidden();
  clearWelcomeSecurityError();
  updatePasswordStrengthDisplay('welcomeEncryptionKeyInput', 'welcomePasswordStrength');
  document.body.classList.add('welcome-security-active');
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

function closeWelcomeSecurityModalCore() {
  el('welcomeSecurityModal')?.classList.remove('show');
  document.body.classList.remove('welcome-security-active');
  clearWelcomeSecurityError();
}

async function completeWelcomeSecuritySetupCore() {
  const input = el('welcomeEncryptionKeyInput');
  const confirmInput = el('welcomeEncryptionKeyConfirmInput');
  const password = String(input?.value || '');
  const confirm = String(confirmInput?.value || '');
  if (!window.crypto || !crypto.subtle) {
    showWelcomeSecurityError('This browser does not support Web Crypto. Use a modern browser before storing student data.');
    return;
  }
  const strength = passwordStrengthDetails(password);
  if (!strength.acceptable) {
    showWelcomeSecurityError(PASSWORD_GUIDANCE);
    updatePasswordStrengthDisplay('welcomeEncryptionKeyInput', 'welcomePasswordStrength');
    input?.focus();
    return;
  }
  if (password !== confirm) {
    showWelcomeSecurityError('The encryption password entries do not match.');
    confirmInput?.select();
    confirmInput?.focus();
    return;
  }
  try {
    setSessionEncryptionKey(password);
    uiState.encryptionEnabled = true;
    uiState.welcomeSecurityJustCompleted = true;
    uiState.suppressEncryptionPromptUntil = Date.now() + 120000;
    safeStorageSet('localStorage', WELCOME_SETUP_STORAGE_KEY, 'true');
    const confirmTitle = el('confirmModalTitle');
    if (confirmTitle && confirmTitle.textContent === 'Encryption Recommended for Notes') {
      el('confirmModal')?.classList.remove('show');
    }
    updateSaveSetupDismissed(true);
    updateSaveMeta({ localOnlyChangeCount: 0, localSavePromptCount: 0, localSaveActive: true });
    await writeLocalBrowserSave({ reason: 'welcome', announce: false, skipDurablePrompt: true });
    await ensureAppSnapshotsLoaded({ force: true });
    if (input) input.value = '';
    if (confirmInput) confirmInput.value = '';
    // A new password also completes Start Fresh and Factory Reset, which pause editing.
    uiState.appReady = true;
    closeWelcomeSecurityModal();
    setLiveStatusMessage('Secure setup complete. Your browser autosaves are encrypted. Additional security options are available in Settings.');
  } catch (err) {
    showWelcomeSecurityError(err.message || 'Could not complete secure setup.');
  }
}

function chooseExistingSaveFromWelcome() {
  const input = el('welcomeImportJson');
  if (!input) {
    showWelcomeSecurityError('The file picker is not available in this browser.');
    return;
  }
  input.value = '';
  input.click();
}

async function importExistingSaveFromWelcome(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  try {
    const text = await readTextFileWithinLimits(file, 'uploaded save or backup', IMPORT_LIMITS.saveBytes);
    await importStateDirectFromText(text, 'uploaded save or backup');
    await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
    if (typeof StartupRecoveryV45 !== 'undefined') StartupRecoveryV45.completeExternalLoad();
    uiState.linkedSaveLastSignature = currentSaveSignature();
    uiState.appReady = true;
    updateSaveHealthPanel();
    if (!currentSessionEncryptionKey()) {
      openWelcomeSecurityModal();
      showWelcomeSecurityError('That save loaded, but it did not unlock an encryption key. Create an encryption password before continuing so future local saves, snapshots, and backups are encrypted.');
      return;
    }
    safeStorageSet('localStorage', WELCOME_SETUP_STORAGE_KEY, 'true');
    closeWelcomeSecurityModal();
    setLiveStatusMessage('Loaded existing encrypted save/backup. Continue working from the restored data.');
  } catch (err) {
    openWelcomeSecurityModal();
    showWelcomeSecurityError(`Could not load that save file: ${err.message || err}`);
  } finally {
    if (event?.target) event.target.value = '';
  }
}

async function loadGoogleDriveSaveFromWelcome() {
  clearWelcomeSecurityError();
  return openGoogleDriveFileChooser({ skipConfirm: true, direct: true, fromWelcome: true });
}

