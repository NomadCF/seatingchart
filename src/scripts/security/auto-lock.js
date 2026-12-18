function autoLockTriggerEnabledForSettings(settings = pageSettings()) {
  const cfg = settings && typeof settings === 'object' ? settings : pageSettings();
  return Boolean(Number(cfg.autoLockMinutes || 0) > 0 || cfg.autoLockOnBlur || cfg.autoLockOnTabHidden || Number(cfg.autoLockOnReturnMinutes || 0) > 0);
}

function isAutoLockTriggerEnabled() {
  return autoLockTriggerEnabledForSettings(pageSettings());
}

function sameTabReloadKeyAllowed(settings = pageSettings()) {
  return (!DriveWorkspaces.isShared()||DriveWorkspaces.hasHome()) && !uiState.loggingOut && !uiState.pageLocked && !uiState.visibilityMode && !autoLockTriggerEnabledForSettings(settings);
}

function clearSameTabReloadSessionKey() {
  safeStorageRemove('sessionStorage', SAME_TAB_RELOAD_WRAPPED_KEY_SESSION_KEY);
  safeStorageRemove('sessionStorage', SAME_TAB_RELOAD_SECRET_SESSION_KEY);
}

function sameTabReloadSecret() {
  let secret = safeStorageGet('sessionStorage', SAME_TAB_RELOAD_SECRET_SESSION_KEY);
  if (!secret && window.crypto?.getRandomValues) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    secret = bytesToBase64(bytes);
    safeStorageSet('sessionStorage', SAME_TAB_RELOAD_SECRET_SESSION_KEY, secret);
  }
  return String(secret || '');
}

async function cacheSameTabReloadSessionEncryptionKey() {
  const key = currentSessionEncryptionKey();
  if (!key || !sameTabReloadKeyAllowed()) {
    clearSameTabReloadSessionKey();
    return false;
  }
  try {
    const secret = sameTabReloadSecret();
    if (!secret) return false;
    const wrapped = await encryptTextWithSecret(key, secret, 'same-tab-reload-session-key', {
      wrappedKind: 'same-tab-reload-session-key',
      wrappedFor: 'browser-refresh',
      storageScope: 'sessionStorage',
      warning: 'Convenience cache for same-tab refresh only. Cleared when auto-lock triggers are enabled, the page is locked, or the tab session ends.'
    });
    if (!sameTabReloadKeyAllowed() || key !== currentSessionEncryptionKey() ||
        secret !== safeStorageGet('sessionStorage', SAME_TAB_RELOAD_SECRET_SESSION_KEY)) return false;
    safeStorageSet('sessionStorage', SAME_TAB_RELOAD_WRAPPED_KEY_SESSION_KEY, wrapped);
    return true;
  } catch (err) {
    clearSameTabReloadSessionKey();
    return false;
  }
}

async function restoreSameTabReloadSessionEncryptionKey() {
  if (currentSessionEncryptionKey()) return true;
  const wrapped = safeStorageGet('sessionStorage', SAME_TAB_RELOAD_WRAPPED_KEY_SESSION_KEY);
  const secret = safeStorageGet('sessionStorage', SAME_TAB_RELOAD_SECRET_SESSION_KEY);
  if (!wrapped || !secret) return false;
  try {
    const parsed = JSON.parse(wrapped);
    if (!parsed || parsed.wrappedKind !== 'same-tab-reload-session-key') throw new Error('Reload key cache is not valid.');
    const restored = await decryptTextEnvelope(parsed, secret);
    if (!restored) throw new Error('Reload key cache is empty.');
    uiState.encryptionKey = restored;
    uiState.encryptionEnabled = true;
    return true;
  } catch (err) {
    clearSameTabReloadSessionKey();
    return false;
  }
}

function syncSameTabReloadKeyForSettings(settings = pageSettings()) {
  if (!sameTabReloadKeyAllowed(settings)) {
    clearSameTabReloadSessionKey();
    return;
  }
  if (currentSessionEncryptionKey()) void cacheSameTabReloadSessionEncryptionKey();
}

function clearUnlockedPageLockSessionMarker(reason = '') {
  if (uiState.pageLocked) return;
  const hadMarker = Boolean(safeStorageGet('sessionStorage', PAGE_LOCK_SESSION_KEY));
  safeStorageRemove('sessionStorage', PAGE_LOCK_SESSION_KEY);
  safeStorageRemove('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY);
  safeStorageRemove('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY);
  uiState.lockedSnapshotEncrypted = '';
  if (hadMarker && reason) setLiveStatusMessage(reason);
}

function markPageExitingForNavigation() {
  uiState.isPageExiting = true;
  if (uiState.loggingOut) return;
  if (!uiState.pageLocked && !isAutoLockTriggerEnabled()) {
    clearUnlockedPageLockSessionMarker();
    syncSameTabReloadKeyForSettings(pageSettings());
  } else {
    clearSameTabReloadSessionKey();
  }
}

async function performConfiguredAutoLock(reason = 'inactivity') {
  if (!uiState.appReady || uiState.loggingOut || uiState.isPageExiting || uiState.pageLocked || uiState.autoLockInProgress || !isAutoLockTriggerEnabled()) return;
  clearSameTabReloadSessionKey();
  uiState.autoLockInProgress = true;
  try {
    const keySecret = lockDataSecretFromSettings();
    const lockCredential = getLockCredential();
    const lockPinSecret = cachedPageLockSecretForAutoLock();
    if (!keySecret) return;
    try { await createAutoLockSnapshot(`Auto-lock before ${reason}`); }
    catch { setLiveStatusMessage('Snapshot unavailable. Locking the active classroom.'); }
    if (uiState.pageLocked || uiState.loggingOut || currentSessionEncryptionKey() !== keySecret.secret) return;
    if (lockCredential && lockPinSecret) await secureLockWithSecret(lockPinSecret, 'auto-page-pin-' + reason);
    else await secureLockWithSecret(keySecret.secret, 'encryption-key');
  } finally {
    uiState.autoLockInProgress = false;
  }
}

function resetAutoLockTimer() {
  if (uiState.autoLockTimer) clearTimeout(uiState.autoLockTimer);
  const minutes = Number(pageSettings().autoLockMinutes || 0);
  if (!minutes || minutes < 1 || uiState.pageLocked) return;
  uiState.autoLockTimer = setTimeout(() => { void performConfiguredAutoLock('inactive timeout'); }, minutes * 60 * 1000);
}

function installAutoLockActivityTracking() {
  if (document.body.dataset.autoLockInstalled === 'true') return;
  document.body.dataset.autoLockInstalled = 'true';
  ['click','keydown','pointerdown','touchstart'].forEach(type => document.addEventListener(type, resetAutoLockTimer, { passive:true }));
  window.addEventListener('blur', () => {
    if (uiState.isPageExiting) return;
    uiState.hiddenAt = uiState.hiddenAt || Date.now();
    if (pageSettings().autoLockOnBlur) void performConfiguredAutoLock('window focus loss');
  });
  window.addEventListener('focus', () => {
    uiState.isPageExiting = false;
    const minutes = Number(pageSettings().autoLockOnReturnMinutes || 0);
    const hiddenAt = Number(uiState.hiddenAt || 0);
    uiState.hiddenAt = 0;
    if (minutes > 0 && hiddenAt && Date.now() - hiddenAt >= minutes * 60 * 1000) void performConfiguredAutoLock('return after inactive tab');
    resetAutoLockTimer();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (uiState.isPageExiting) return;
      uiState.hiddenAt = Date.now();
      if (pageSettings().autoLockOnTabHidden) void performConfiguredAutoLock('tab hidden');
    } else {
      uiState.isPageExiting = false;
      const minutes = Number(pageSettings().autoLockOnReturnMinutes || 0);
      const hiddenAt = Number(uiState.hiddenAt || 0);
      uiState.hiddenAt = 0;
      if (minutes > 0 && hiddenAt && Date.now() - hiddenAt >= minutes * 60 * 1000) void performConfiguredAutoLock('return after inactive tab');
      resetAutoLockTimer();
    }
  });
  window.addEventListener('beforeunload', markPageExitingForNavigation);
  window.addEventListener('pagehide', () => {
    markPageExitingForNavigation();
    if (!uiState.loggingOut && uiState.appReady && !uiState.pageLocked && !uiState.startupRecoveryPending && currentSaveSignature() !== uiState.linkedSaveLastSignature) {
      void writeLocalBrowserSave({ reason: 'pagehide-fallback', announce: false, preserveFallbackWarning: true });
    }
  });
  resetAutoLockTimer();
}


function requestPlannerLogout() {
  if (!uiState.appReady || uiState.pageLocked || uiState.visibilityMode || uiState.loggingOut) return;
  showInAppConfirm('Save all open classes in an encrypted copy on this browser, close the projected display and forget this tab’s passwords, Google connection and linked file selection? This does not update Drive or linked files. Save there first if needed. Existing files and backups stay intact.', endPlannerSession,
    {title:'Log out of the planner?',confirmText:'Save and log out',cancelText:'Stay signed in'});
}

async function endPlannerSession() {
  if (uiState.loggingOut || uiState.pageLocked || uiState.visibilityMode || !uiState.appReady) return;
  if (uiState.autoLockInProgress || uiState.googleDriveBusy || uiState.linkedSaveBusy || uiState.driveOpening || uiState.autosaveInProgress) {
    setLiveStatusMessage('A save or security operation is in progress. Try logging out again when it finishes.');
    return;
  }
  uiState.loggingOut = true;
  clearTimeout(uiState.autoLockTimer);
  clearTimeout(uiState.pageSettingsPersistTimer);
  clearAutosaveSchedule({keepDirty:true});
  const signature = currentSaveSignature();
  document.body.inert = true;
  try {
    if (!currentSessionEncryptionKey() || !await writeLocalBrowserSave({reason:'logout',skipDurablePrompt:true,announce:false}) ||
        signature !== currentSaveSignature()) throw Error('Could not confirm a current encrypted browser save. Save your work and try again.');
    if (uiState.linkedSaveHandle||DriveWorkspaces.hasLinkedHome()) {
      await linkedSaveDbDelete(LINKED_SAVE_HANDLE_KEY);
      updateSaveMeta({linkedFileName:'',linkedLastSavedAt:''});
      uiState.linkedSaveHandle = null;
    }
    if (signature !== currentSaveSignature()) throw Error('The classroom changed. Review your work and try again.');
    clearSameTabReloadSessionKey();
    if (clearPlannerWebStorage('sessionStorage').failed.length) throw Error('Could not clear the planner session. Check browser storage permissions and try again.');
    for (const key of ['seatingPlannerWorkflow','seatingPlannerMobileLayoutTools']) safeStorageRemove('sessionStorage',key);
  } catch (err) {
    document.body.inert = false;
    uiState.loggingOut = false;
    resetAutoLockTimer();
    scheduleLinkedAutoSave('retry');
    showInAppConfirm(err.message, null, {title:'Still signed in',confirmText:'OK',cancelText:'Close'});
    return;
  }
  uiState.appReady = false;
  uiState.browserSaveEpoch += 1;
  uiState.encryptionKey = '';
  clearCachedPageLockSecretForSession();
  Audience.stop();
  wipeInMemoryChartDataForLock();
  uiState.googleDriveUser = null;
  uiState.googleDriveTokenClient = null;
  document.body.replaceChildren();
  location.reload();
}
