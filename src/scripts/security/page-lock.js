function showPageLockError(message) {
  const error = el('pageLockError');
  if (!error) return;
  error.textContent = String(message || 'Unable to unlock.');
  error.style.display = 'block';
}

function clearPageLockError() {
  const error = el('pageLockError');
  if (!error) return;
  error.textContent = '';
  error.style.display = 'none';
}

function cachePageLockSecretForSession(secret) {
  const value = String(secret || '');
  uiState.pageLockSecretForSession = value;
}

function clearCachedPageLockSecretForSession() {
  uiState.pageLockSecretForSession = '';
}

function cachedPageLockSecretForAutoLock() {
  return String(uiState.pageLockSecretForSession || '');
}

function lockDataSecretFromSettings() {
  const key = currentSessionEncryptionKey();
  return key ? { secret: key, source: 'encryption-key' } : null;
}

function renderLockedBlank() {
  ['studentList','groupList','groupMemberPicker','groupManagerStudentList','groupManagerGroupList','assignedList','unassignedList','customObjectManagerList'].forEach(id => {
    const target = el(id);
    if (target) target.innerHTML = '';
  });
  const grid = el('seatGrid');
  if (grid) grid.innerHTML = '<div class="locked-data-placeholder">Chart data is encrypted while locked. Unlock to restore the seating chart.</div>';
  const classSelect = el('classSelect');
  if (classSelect) classSelect.innerHTML = '<option>Locked</option>';
  ['statStudents','statSeats','statPlaced'].forEach(id => { const target = el(id); if (target) target.textContent = '0'; });
  const ruleReport = el('ruleReport');
  if (ruleReport) ruleReport.innerHTML = '<div class="warning">Locked. Data is encrypted in memory and local storage.</div>';
  const printStats = el('printStats');
  if (printStats) printStats.textContent = 'Locked';
}

function scrubSensitiveDomForLock() {
  document.querySelectorAll('.modal-backdrop.show').forEach(modal => { if (modal.id !== 'pageLockOverlay') modal.classList.remove('show'); });
  document.querySelectorAll('textarea, input[type="text"], input[type="search"], input[type="password"]').forEach(input => { if (input.id !== 'pageLockUnlockInput') input.value = ''; });
}

function wipeInMemoryChartDataForLock() {
  closeSettingsAccessModal();
  uiState.pickerBrowserKey='';
  ClassroomHome.close();
  DriveWorkspaces.reset();
  DriveRecovery.stop();
  DrivePollingV66.leave();
  uiState.driveLocalBase = null;
  uiState.sharedDriveBaseDocument = null;
  uiState.sharedDriveBaseFileId = '';
  uiState.sharedDriveMergePending = null;
  el('driveMergeConflictList')?.replaceChildren();
  window.Classroom?.conceal();
  RoomStudio.close();
  TeamBuilder.close();
  state.classes = [];
  state.activeClassId = null;
  state.students = [];
  state.groups = [];
  state.rows = 1;
  state.cols = 1;
  state.cells = {};
  state.customObjects = [];
  state.zones = [];
  state.roomTemplates = [];
  state.chartMeta = {};
  if (uiState.selectedCellKeys) uiState.selectedCellKeys.clear();
  uiState.activeSeatEditCellKey = null;
  uiState.activeSeatEditFreeformObjectId = null;
  uiState.activeSeatEditBatchCellKeys = [];
  uiState.activeSeatEditBatchFreeformObjectIds = [];
  uiState.mobileCarryItem = null;
  uiState.keyboardCarryStudentId = '';
  uiState.csvImportDraft = null;
  uiState.textInputCallback = null;
  uiState.noteEditorContext = null;
  uiState.noteEditorDraft = null;
  uiState.restoreImportDraft = null;
  uiState.printOptions = null;
  uiState.undoStack = [];
  uiState.redoStack = [];
  uiState.linkedSaveLastSignature = '';
  uiState.googleDriveAccessToken = '';
  uiState.googleDriveTokenExpiresAt = 0;
  clearGoogleDriveTokenSession();
  updateGoogleDriveStatus('Google Drive is not connected.');
  scrubSensitiveDomForLock();
  hideMobileActionDrawer?.();
  updateUndoRedoButtons();
  renderLockedBlank();
}

async function secureLockWithSecret(secret, source = 'page-pin') {
  try {
    const shared=DriveWorkspaces.isShared();
    let plain = await DriveWorkspaces.lockDocument();
    const protectorSecret = String(secret || '');
    const activeEncryptionKey = currentSessionEncryptionKey();
    const canWrapWithEnteredSecret = activeEncryptionKey && !String(source || '').includes('encryption-key');
    const wrappedKey = canWrapWithEnteredSecret
      ? await wrapSessionEncryptionKeyValue(activeEncryptionKey, protectorSecret, 'page-lock', source)
      : '';
    const dataSecret = activeEncryptionKey || protectorSecret;
    const lockEncryptionSource = activeEncryptionKey
      ? (wrappedKey ? 'wrapped-encryption-key' : 'encryption-key')
      : source;
    const encrypted = await encryptTextWithSecret(plain, dataSecret, 'locked-session', {
      lockProtected: true,
      lockEncryptionSource,
      wrappedSessionKey: !!wrappedKey
    });
    plain = '';
    const wrappedSaved = !wrappedKey || safeStorageSet('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY, wrappedKey);
    const sessionDataSaved = safeStorageSet('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY, encrypted);
    const localDataSaved = shared || safeStorageSet('localStorage', STORAGE_KEY, encrypted);
    const markerSaved = safeStorageSet('sessionStorage', PAGE_LOCK_SESSION_KEY, 'true');
    if (!wrappedSaved || !sessionDataSaved || !localDataSaved || !markerSaved) {
      safeStorageRemove('sessionStorage', PAGE_LOCK_SESSION_KEY);
      safeStorageRemove('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY);
      if (wrappedKey) safeStorageRemove('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY);
      throw new Error('The encrypted lock copy could not be stored safely. Check browser storage permissions or available space; the page was not locked.');
    }
    uiState.lockedSnapshotEncrypted = encrypted;
    wipeInMemoryChartDataForLock();
    if (activeEncryptionKey) clearSessionEncryptionKeyFromMemory();
    Audience.stop();
    uiState.pageLocked = true;
    document.body.classList.add('page-locked');
    clearPageLockError();
    updatePageLockPrompt();
    const input = el('pageLockUnlockInput');
    if (input) {
      input.value = '';
      setTimeout(() => input.focus(), 50);
    }
  } catch (err) {
    setLiveStatusMessage(`Could not lock page securely: ${err.message}`);
  }
}

function lockUsesPlannerPassword() {
  try {
    return JSON.parse(uiState.lockedSnapshotEncrypted || safeStorageGet('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY) || '{}').lockEncryptionSource === 'encryption-key';
  } catch { return false; }
}

function updatePageLockPrompt() {
  const password = lockUsesPlannerPassword();
  el('pageLockOverlay').querySelector('p').textContent = password
    ? 'Enter your planner password to return to your classroom.'
    : 'Enter the Lock PIN or password to return to your classroom.';
  document.querySelector('label[for="pageLockUnlockInput"]').textContent = password ? 'Planner password' : 'Lock PIN or password';
}

function startPageLockFlow() {
  if (pageSettings().keepUnlocked && currentSessionEncryptionKey()) {
    const pin = getLockCredential() && cachedPageLockSecretForAutoLock();
    return secureLockWithSecret(pin || currentSessionEncryptionKey(), pin ? 'page-pin' : 'encryption-key');
  }
  const credential = getLockCredential();
  if (!credential) {
    openPageLockSetupModal();
    return;
  }
  openPageLockNowModal();
}

function deactivatePageLock() {
  uiState.pageLocked = false;
  safeStorageRemove('sessionStorage', PAGE_LOCK_SESSION_KEY);
  safeStorageRemove('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY);
  safeStorageRemove('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY);
  uiState.lockedSnapshotEncrypted = '';
  document.body.classList.remove('page-locked');
  clearPageLockError();
  const input = el('pageLockUnlockInput');
  if (input) input.value = '';
  setLiveStatusMessage('Page unlocked. Editing is available again.');
}

async function attemptPageUnlock() {
  const input = el('pageLockUnlockInput');
  const secret = String(input?.value || '');
  if (!secret) {
    showPageLockError('Enter the PIN/password to unlock this page.');
    if (input) input.focus();
    return;
  }
  try {
    if (!uiState.pageLocked) return;
    const passwordLock = lockUsesPlannerPassword();
    const ok = passwordLock || await verifyPageLockSecret(secret);
    if (!ok) {
      showPageLockError('Incorrect PIN/password.');
      if (input) {
        input.select();
        input.focus();
      }
      return;
    }
    if (!passwordLock) cachePageLockSecretForSession(secret);
    const lockedText = uiState.lockedSnapshotEncrypted || safeStorageGet('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY) || '';
    if (lockedText) {
      const envelope = JSON.parse(lockedText);
      let decryptSecret = secret;
      if (envelope.lockEncryptionSource === 'wrapped-encryption-key') {
        decryptSecret = await restoreProtectedSessionEncryptionKey('page-lock', secret);
        if (!decryptSecret) {
          showPageLockError('Could not restore the wrapped encryption key with that PIN/password.');
          return;
        }
      }
      // Password locks are authenticated by decrypting the snapshot before changing any state.
      const decrypted = await decryptTextEnvelope(envelope, decryptSecret);
      if (envelope.lockEncryptionSource === 'wrapped-encryption-key' || envelope.lockEncryptionSource === 'encryption-key') setSessionEncryptionKey(decryptSecret);
      DriveWorkspaces.unlockDocument(decrypted,decryptSecret);
      deactivatePageLock();
      importState(decrypted);
      if(!DriveWorkspaces.isShared()&&pageSettings().preferredStorage==='linked')await loadLinkedSaveHandleFromStorage();
      Classroom.enter();
      resetAutoLockTimer();
      setLiveStatusMessage('Page unlocked and encrypted chart data restored.');
    } else {
      deactivatePageLock();
      const saved = safeStorageGet('localStorage', STORAGE_KEY);
      if (saved) await importStateDirectFromText(saved, 'encrypted local save');
    }
    // A reload while locked stops initialization before the classroom is started.
    if (!uiState.appReady && !uiState.startupRecoveryPending) {
      document.body.classList.add('cp-boot');
      try {
        await finishPlannerStartup();
        Classroom.enter();
      } finally {
        document.body.classList.remove('cp-boot');
      }
    }
  } catch (err) {
    showPageLockError(lockUsesPlannerPassword() ? 'Could not unlock. Check your planner password.' : err.message || 'Could not unlock this page.');
  }
}

function showPageLockNowError(message) {
  const error = el('pageLockNowError');
  if (!error) return;
  error.textContent = String(message || 'Could not lock page.');
  error.style.display = 'block';
}

function openPageLockNowModal() {
  const modal = el('pageLockNowModal');
  const input = el('pageLockNowInput');
  const error = el('pageLockNowError');
  if (!modal || !input) return;
  input.value = '';
  if (error) {
    error.textContent = '';
    error.style.display = 'none';
  }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

function closePageLockNowModal() {
  const modal = el('pageLockNowModal');
  if (modal) modal.classList.remove('show');
}

async function verifyPinAndLockNow() {
  const input = el('pageLockNowInput');
  const secret = String(input?.value || '');
  if (!secret) {
    showPageLockNowError('Enter the PIN/password to lock and encrypt this page.');
    if (input) input.focus();
    return;
  }
  try {
    const ok = await verifyPageLockSecret(secret);
    if (!ok) {
      showPageLockNowError('Incorrect PIN/password.');
      if (input) {
        input.select();
        input.focus();
      }
      return;
    }
    cachePageLockSecretForSession(secret);
    closePageLockNowModal();
    await secureLockWithSecret(secret, 'page-pin');
  } catch (err) {
    showPageLockNowError(err.message || 'Could not lock this page.');
  }
}

function openPageLockSetupModal() {
  const modal = el('pageLockSetupModal');
  const input = el('pageLockSetupInput');
  const confirmInput = el('pageLockSetupConfirmInput');
  const error = el('pageLockSetupError');
  if (!modal || !input || !confirmInput) return;
  input.value = '';
  confirmInput.value = '';
  if (error) {
    error.textContent = '';
    error.style.display = 'none';
  }
  modal.classList.add('show');
  setTimeout(() => input.focus(), 50);
}

function closePageLockSetupModal() {
  const modal = el('pageLockSetupModal');
  if (modal) modal.classList.remove('show');
}

function showPageLockSetupError(message) {
  const error = el('pageLockSetupError');
  if (!error) return;
  error.textContent = String(message || 'Could not set page lock.');
  error.style.display = 'block';
}

async function savePageLockSetupAndLock() {
  const input = el('pageLockSetupInput');
  const confirmInput = el('pageLockSetupConfirmInput');
  const secret = String(input?.value || '');
  const confirmSecret = String(confirmInput?.value || '');
  const validationMessage = newLocalCredentialValidationMessage(secret);
  if (validationMessage) {
    showPageLockSetupError(validationMessage);
    if (input) input.focus();
    return;
  }
  if (secret !== confirmSecret) {
    showPageLockSetupError('The PIN/password entries do not match.');
    if (confirmInput) {
      confirmInput.select();
      confirmInput.focus();
    }
    return;
  }
  try {
    await savePageLockCredential(secret);
    cachePageLockSecretForSession(secret);
    closePageLockSetupModal();
    setLiveStatusMessage('Page lock PIN/password saved as a salted hash. Page locked.');
    await secureLockWithSecret(secret, 'page-pin');
  } catch (err) {
    showPageLockSetupError(err.message || 'Could not set page lock.');
  }
}

