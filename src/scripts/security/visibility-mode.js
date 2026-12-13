function updatePinStatus(message = '') {
  const node = el('settingsPinStatus');
  if (!node) return;
  const parts = [];
  parts.push(getLockCredential() ? 'Lock PIN is set.' : 'Lock PIN is not set.');
  parts.push(getVisibilityCredential() ? 'Presentation PIN is set.' : (getLockCredential() ? 'Presentation Mode will fall back to the Lock PIN.' : 'Presentation PIN is not set.'));
  parts.push(settingsAccessRequirementText());
  if (message) parts.push(message);
  node.textContent = parts.join(' ');
}

async function saveLockPinFromSettings() {
  const pin = String(el('settingsLockPin')?.value || '');
  const confirm = String(el('settingsLockPinConfirm')?.value || '');
  const validationMessage = newLocalCredentialValidationMessage(pin, 'lock PIN/password');
  if (validationMessage) { updatePinStatus(validationMessage); return; }
  if (pin !== confirm) { updatePinStatus('Lock PIN/password entries do not match.'); return; }
  try {
    await savePageLockCredential(pin);
    cachePageLockSecretForSession(pin);
    el('settingsLockPin').value = '';
    el('settingsLockPinConfirm').value = '';
    updatePinStatus('Lock PIN/password saved.');
    updateVisibilityCredentialNote();
    updateSecurityStatusPanel();
    setLiveStatusMessage('Lock PIN/password saved as a salted hash.');
  } catch (err) {
    updatePinStatus(err.message || 'Could not save lock PIN/password.');
  }
}

async function saveVisibilityPinFromSettings() {
  const pin = String(el('settingsVisibilityPin')?.value || '');
  const confirm = String(el('settingsVisibilityPinConfirm')?.value || '');
  const validationMessage = newLocalCredentialValidationMessage(pin, 'presentation mode PIN/password');
  if (validationMessage) { updatePinStatus(validationMessage); return; }
  if (pin !== confirm) { updatePinStatus('Presentation Mode PIN/password entries do not match.'); return; }
  try {
    await saveVisibilityCredential(pin);
    el('settingsVisibilityPin').value = '';
    el('settingsVisibilityPinConfirm').value = '';
    updatePinStatus('Presentation Mode PIN/password saved.');
    updateVisibilityCredentialNote();
    updateSecurityStatusPanel();
    setLiveStatusMessage('Presentation Mode PIN/password saved as a salted hash.');
  } catch (err) {
    updatePinStatus(err.message || 'Could not save presentation mode PIN/password.');
  }
}

function applyVisibilityClasses() {
  const cfg = pageSettings().visibility;
  if (uiState.visibilityMode && cfg.hideGroupDetails && ['groups','zones'].includes(uiState.activeSideTab)) setSideTab('students');
  const presentationActive = !!uiState.visibilityMode;
  document.body.classList.toggle('visibility-mode', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-class-actions', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-wizard', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-save-load', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-settings', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-print', !!uiState.visibilityMode && !!cfg.hidePrint);
  document.body.classList.toggle('vis-hide-layout-tools', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-students', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-status', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-chart-actions', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-hide-group-details', !!uiState.visibilityMode && !!cfg.hideGroupDetails);
  document.body.classList.toggle('vis-disable-seat-editing', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-disable-room-editing', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-disable-student-editing', !!uiState.visibilityMode);
  document.body.classList.toggle('vis-disable-group-editing', !!uiState.visibilityMode);
  const chartReviewPanel = document.querySelector('main.app > .right-panel');
  if (chartReviewPanel) {
    chartReviewPanel.hidden = presentationActive;
    chartReviewPanel.inert = presentationActive;
    if (presentationActive) chartReviewPanel.setAttribute('aria-hidden', 'true');
    else chartReviewPanel.removeAttribute('aria-hidden');
  }
  const button = el('visibilityModeBtn');
  if (button) {
    button.setAttribute('aria-pressed', uiState.visibilityMode ? 'true' : 'false');
    button.textContent = uiState.visibilityMode ? '🙈' : '👁';
    button.title = uiState.visibilityMode ? 'Exit Presentation Mode. PIN/password or encryption key required.' : 'Enter the protected read-only Presentation Mode.';
  }
  syncMobilePanelNavigation(uiState.visibilityMode ? 'layout' : uiState.mobileActivePanel);
}

function blockEyeModeAction(kind, message = '') {
  const labels = {
    seat: 'Presentation mode is blocking seating edits. Exit Presentation mode to change assignments, locks, or seat actions.',
    room: 'Presentation mode is blocking room/cell editing. Exit Presentation mode to change the room layout.',
    student: 'Presentation mode is blocking student info edits. Exit Presentation mode to add, edit, or delete student records.',
    group: 'Presentation mode is blocking group/zone edits. Exit Presentation mode to change groups, zones, or memberships.'
  };
  setLiveStatusMessage(message || labels[kind] || 'Presentation mode is blocking that edit. Exit Presentation mode to make changes.');
  hideCellContextMenu?.();
  hideStudentGroupContextMenu?.();
  hideMobileActionDrawer?.();
  return true;
}

function eyeModeBlocksEditing() { return !!uiState.visibilityMode; }
const eyeModeBlocksSeatEditing = eyeModeBlocksEditing;
const eyeModeBlocksRoomEditing = eyeModeBlocksEditing;
const eyeModeBlocksStudentEditing = eyeModeBlocksEditing;
const eyeModeBlocksGroupEditing = eyeModeBlocksEditing;

function enterVisibilityMode() {
  uiState.visibilityPreviousNamesOnly = uiState.namesOnlyLayout;
  uiState.visibilityPreviousWorkflow = document.body.dataset.workflow || 'review';
  uiState.visibilityPreviousMobileRoomPan = !!uiState.mobileRoomPanActive;
  if (uiState.designMode) {
    uiState.designMode = false;
    hideDesignModeTooltip();
    applyDesignModeUi();
  }
  Audience.stop();
  uiState.visibilityMode = true;
  window.Classroom?.conceal();
  document.getElementById('v4CommandPalette')?.classList.remove('show');
  ProductExperience?.setWorkflow?.('review', { silent: true, presentation: true });
  if (isMobileViewport()) setMobileRoomPanActive(true);
  if (pageSettings().visibility.forceNamesOnly) uiState.namesOnlyLayout = true;
  if (pageSettings().visibility.hideGroupDetails && ['groups','zones'].includes(uiState.activeSideTab)) setSideTab('students');
  refreshNamesOnlyToggle();
  applyVisibilityClasses();
  renderGrid();
  if (safeStorageGet('sessionStorage', VISIBILITY_WRAPPED_KEY_SESSION_KEY)) setLiveStatusMessage('Presentation Mode enabled. Review is read-only; the full original chart is encrypted and the session key is wrapped until exit.');
  else if (!getVisibilityCredential() && getLockCredential()) setLiveStatusMessage('Presentation Mode enabled. Review is read-only; the full original chart is encrypted and the Lock PIN will be accepted to exit.');
  else setLiveStatusMessage('Presentation Mode enabled. Review is read-only and hidden details are scrubbed from the visible state.');
}

async function requestEnterVisibilityMode() {
  if (uiState.visibilityMode) {
    openVisibilityExitModal();
    return;
  }
  if (!hasAnyVisibilityExitSecret()) {
    openVisibilitySetupModal();
    return;
  }
  if (getVisibilityCredential() || getLockCredential()) {
    openVisibilityProtectKeyModal();
    return;
  }
  try {
    const protectedOk = await protectVisibilityModeData(currentSessionEncryptionKey());
    if (!protectedOk) throw new Error('Presentation Mode needs an encryption key or PIN/password to protect hidden data.');
    enterVisibilityMode();
  } catch (err) {
    setLiveStatusMessage(`Could not enter Presentation Mode securely: ${err.message}`);
  }
}

function exitVisibilityMode() {
  uiState.visibilityMode = false;
  uiState.namesOnlyLayout = !!uiState.visibilityPreviousNamesOnly;
  setMobileRoomPanActive(!!uiState.visibilityPreviousMobileRoomPan);
  ProductExperience?.setWorkflow?.(uiState.visibilityPreviousWorkflow || 'review', { silent: true });
  safeStorageRemove('sessionStorage', VISIBILITY_WRAPPED_KEY_SESSION_KEY);
  safeStorageRemove('sessionStorage', VISIBILITY_DATA_SESSION_KEY);
  refreshNamesOnlyToggle();
  applyVisibilityClasses();
  renderGrid();
  window.Classroom?.refresh();
  setLiveStatusMessage('Presentation Mode disabled. The previous workflow and hidden controls were restored.');
}

function showVisibilityExitError(message) {
  const node = el('visibilityExitError');
  if (!node) return;
  node.textContent = String(message || 'Could not exit presentation mode.');
  node.style.display = 'block';
}

function showVisibilityProtectKeyError(message) {
  const node = el('visibilityProtectKeyError');
  if (!node) return;
  node.textContent = String(message || 'Could not protect the encryption key for presentation mode.');
  node.style.display = 'block';
}

function openVisibilityProtectKeyModal() {
  const modal = el('visibilityProtectKeyModal');
  const input = el('visibilityProtectKeyInput');
  const error = el('visibilityProtectKeyError');
  if (!modal || !input) return;
  input.value = '';
  if (error) { error.textContent = ''; error.style.display = 'none'; }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

function closeVisibilityProtectKeyModal() {
  el('visibilityProtectKeyModal')?.classList.remove('show');
}

async function protectEncryptionKeyAndEnterVisibilityMode() {
  const input = el('visibilityProtectKeyInput');
  const secret = String(input?.value || '');
  if (!secret) { showVisibilityProtectKeyError('Enter the Presentation PIN or Lock PIN/password.'); return; }
  try {
    const source = await visibilitySecretSource(secret, false);
    if (!source) {
      showVisibilityProtectKeyError('Incorrect Presentation PIN or Lock PIN/password.');
      input?.select();
      input?.focus();
      return;
    }
    const activeKey = currentSessionEncryptionKey();
    if (activeKey) {
      await protectVisibilityModeData(activeKey);
      await protectSessionEncryptionKeyForMode('visibility', secret, source);
    } else {
      await protectVisibilityModeData(secret);
    }
    closeVisibilityProtectKeyModal();
    enterVisibilityMode();
  } catch (err) {
    showVisibilityProtectKeyError(err.message || 'Could not protect the encryption key for presentation mode.');
  }
}

function openVisibilityExitModal() {
  const modal = el('visibilityExitModal');
  const input = el('visibilityExitInput');
  const error = el('visibilityExitError');
  if (!modal || !input) return;
  input.value = '';
  if (error) { error.textContent = ''; error.style.display = 'none'; }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

function closeVisibilityExitModal() {
  el('visibilityExitModal')?.classList.remove('show');
}

async function attemptVisibilityExit() {
  const input = el('visibilityExitInput');
  const secret = String(input?.value || '');
  if (!secret) { showVisibilityExitError('Enter the Presentation PIN, lock PIN, or current encryption key.'); return; }
  try {
    const source = await visibilitySecretSource(secret, true);
    if (!source) {
      showVisibilityExitError('Incorrect PIN/password or encryption key.');
      input.select();
      input.focus();
      return;
    }
    if (safeStorageGet('sessionStorage', VISIBILITY_WRAPPED_KEY_SESSION_KEY)) {
      const restored = await restoreProtectedSessionEncryptionKey('visibility', secret);
      if (!restored) {
        showVisibilityExitError('Could not restore the wrapped encryption key with that PIN/password.');
        input.select();
        input.focus();
        return;
      }
    }
    await restoreVisibilityModeData(secret);
    closeVisibilityExitModal();
    exitVisibilityMode();
  } catch (err) {
    showVisibilityExitError(err.message || 'Could not exit presentation mode.');
  }
}

function openVisibilitySetupModal() {
  const modal = el('visibilitySetupModal');
  const input = el('visibilitySetupInput');
  const confirm = el('visibilitySetupConfirmInput');
  const error = el('visibilitySetupError');
  if (!modal || !input || !confirm) return;
  input.value = '';
  confirm.value = '';
  if (error) { error.textContent = ''; error.style.display = 'none'; }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

function closeVisibilitySetupModal() {
  el('visibilitySetupModal')?.classList.remove('show');
}

function showVisibilitySetupError(message) {
  const node = el('visibilitySetupError');
  if (!node) return;
  node.textContent = String(message || 'Could not set presentation mode PIN.');
  node.style.display = 'block';
}

async function saveVisibilitySetupAndEnter() {
  const input = el('visibilitySetupInput');
  const confirmInput = el('visibilitySetupConfirmInput');
  const secret = String(input?.value || '');
  const confirmSecret = String(confirmInput?.value || '');
  const validationMessage = newLocalCredentialValidationMessage(secret, 'presentation mode PIN/password');
  if (validationMessage) { showVisibilitySetupError(validationMessage); return; }
  if (secret !== confirmSecret) { showVisibilitySetupError('The presentation mode PIN/password entries do not match.'); return; }
  try {
    await saveVisibilityCredential(secret);
    const activeKey = currentSessionEncryptionKey();
    if (activeKey) {
      await protectVisibilityModeData(activeKey);
      await protectSessionEncryptionKeyForMode('visibility', secret, 'eye-pin');
    } else {
      await protectVisibilityModeData(secret);
    }
    closeVisibilitySetupModal();
    updateVisibilityCredentialNote();
    enterVisibilityMode();
  } catch (err) {
    showVisibilitySetupError(err.message || 'Could not save presentation mode PIN/password.');
  }
}

