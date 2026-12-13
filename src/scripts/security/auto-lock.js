function autoLockTriggerEnabledForSettings(settings = pageSettings()) {
  const cfg = settings && typeof settings === 'object' ? settings : pageSettings();
  return Boolean(Number(cfg.autoLockMinutes || 0) > 0 || cfg.autoLockOnBlur || cfg.autoLockOnTabHidden || Number(cfg.autoLockOnReturnMinutes || 0) > 0);
}

function isAutoLockTriggerEnabled() {
  return autoLockTriggerEnabledForSettings(pageSettings());
}

function sameTabReloadKeyAllowed(settings = pageSettings()) {
  return !uiState.pageLocked && !uiState.visibilityMode && !autoLockTriggerEnabledForSettings(settings);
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
  if (!uiState.pageLocked && !isAutoLockTriggerEnabled()) {
    clearUnlockedPageLockSessionMarker();
    syncSameTabReloadKeyForSettings(pageSettings());
  } else {
    clearSameTabReloadSessionKey();
  }
}

async function performConfiguredAutoLock(reason = 'inactivity') {
  if (uiState.isPageExiting || uiState.pageLocked || uiState.autoLockInProgress || !isAutoLockTriggerEnabled()) return;
  clearSameTabReloadSessionKey();
  uiState.autoLockInProgress = true;
  try {
    const keySecret = lockDataSecretFromSettings();
    const lockCredential = getLockCredential();
    const lockPinSecret = cachedPageLockSecretForAutoLock();
    if (keySecret && lockCredential && lockPinSecret) {
      await createAutoLockSnapshot(`Auto-lock before ${reason}`);
      await secureLockWithSecret(lockPinSecret, `auto-page-pin-${reason}`);
    }
    else if (keySecret && lockCredential && !lockPinSecret) {
      setLiveStatusMessage('Auto-lock skipped because the Lock PIN/password has not been entered in this page session. Enter it once by locking/unlocking manually or updating the Lock PIN in Settings; after that, auto-lock can unlock with the PIN without asking for the encryption key.');
    }
    else if (keySecret && !lockCredential) setLiveStatusMessage('Auto-lock skipped because no Lock PIN/password is set. Set a Lock PIN/password so the encrypted screen can be unlocked later.');
    else setLiveStatusMessage('Auto-lock skipped because no encryption key is available.');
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
    if (uiState.appReady && !uiState.pageLocked && !uiState.startupRecoveryPending && currentSaveSignature() !== uiState.linkedSaveLastSignature) {
      void writeLocalBrowserSave({ reason: 'pagehide-fallback', announce: false, preserveFallbackWarning: true });
    }
  });
  resetAutoLockTimer();
}

