async function writeLocalBrowserSave(options = {}) {
  if (!autosaveRequestStillCurrent(options)) return false;
  if (!CrossTabCoordinator.canWrite({ announce: options.announce !== false })) return false;
  const saveEpoch = uiState.browserSaveEpoch;
  const reason = options.reason || 'auto';
  const announce = options.announce === true;
  if (uiState.startupRecoveryPending) {
    if (announce) setLiveStatusMessage('The encrypted browser save is still locked. Unlock it or choose Start Fresh before saving new data.');
    return false;
  }
  try {
    if(DriveWorkspaces.isShared())return await DriveWorkspaces.saveLocal(options);
    const preparedSave = options.preparedSave || await prepareExportPayload('all');
    if (!autosaveRequestStillCurrent(options) || saveEpoch !== uiState.browserSaveEpoch) return false;
    if (!await BrowserDataStore.setPrimarySave(preparedSave.payload)) throw new Error('Browser storage is unavailable or full. No local save was written. Choose a linked file, Google Drive, or download a backup.');
    if (!autosaveRequestStillCurrent(options) || saveEpoch !== uiState.browserSaveEpoch) return false;
    if (reason==='google-drive-fallback' && googleDriveConfig().fileId) await DriveRecovery.store(googleDriveConfig().fileId,preparedSave.payload,true);
    commitPreparedSave(preparedSave);
    const now = new Date().toISOString();
    // A settings-only browser write must not acknowledge classroom edits still pending on Drive.
    const pendingDrive = pageSettings().preferredStorage === 'googleDrive' && uiState.sharedDriveBaseFileId
      && uiState.sharedDriveBaseFileId === googleDriveConfig().fileId && !reason.startsWith('google-drive-')
      && !SharedDriveCollaborationV64.matchesLocalBase();
    const changedDuringWrite = reason === 'google-drive-mirror' && !options.preparedSave && !SharedDriveCollaborationV64.matchesLocalBase();
    if (!pendingDrive && !changedDuringWrite) {
      uiState.linkedSaveLastSignature = currentSaveSignature();
      completeAutosaveCycle();
    }
    updateSaveMeta({ localLastSavedAt: now, localSaveActive: true, linkedLastSavedAt: saveMeta().linkedLastSavedAt || '' });
    if (reason === 'auto') await createAutosaveSnapshot('Auto snapshot');
    if (!options.preserveFallbackWarning && !String(reason).includes('fallback')) clearSaveFallbackWarning();
    if (announce) setLiveStatusMessage('Saved to browser local storage. Choose a real save file for safer long-term storage.');
    updateSaveHealthPanel();
    if (!options.skipDurablePrompt && !String(reason).includes('fallback') && !['google-drive-mirror','settings','google-drive-settings','welcome','security-wizard','security-setup'].includes(reason)) maybePromptDurableSaveAfterLocalChanges();
    return true;
  } catch (err) {
    if (reason !== 'auto' && reason !== 'welcome' && !noteEncryptionSessionIsConfigured() && String(err.message || '').toLowerCase().includes('encryption')) {
      if (hasSensitiveStudentNotes()) warnSensitiveNotesNeedEncryption();
    }
    if (announce) setLiveStatusMessage(`Local browser save failed: ${err.message}`);
    updateSaveHealthPanel(`Local browser save failed: ${err.message}`);
    return false;
  }
}

function noteLocalOnlyChange() {
  const meta = saveMeta();
  const nextCount = Number(meta.localOnlyChangeCount || 0) + 1;
  updateSaveMeta({ localOnlyChangeCount: nextCount, localSaveActive: true });
  return nextCount;
}

function lastDurableSavePromptTime(meta = saveMeta()) {
  const storedMs = Number(meta.localSavePromptLastAtMs || 0);
  const storedIsoMs = Date.parse(meta.localSavePromptLastAt || '');
  const sessionMs = Number(safeStorageGet('sessionStorage', LOCAL_DURABLE_SAVE_PROMPT_SESSION_KEY) || 0);
  return Math.max(
        Number.isFinite(storedMs) ? storedMs : 0,
        Number.isFinite(storedIsoMs) ? storedIsoMs : 0,
        Number.isFinite(sessionMs) ? sessionMs : 0,
        Number(uiState.lastDurableSavePromptAt || 0)
  );
}

function durableSavePromptIsThrottled(meta = saveMeta(), now = Date.now()) {
  const lastShownAt = lastDurableSavePromptTime(meta);
  return lastShownAt > 0 && (now - lastShownAt) < LOCAL_DURABLE_SAVE_PROMPT_MIN_MS;
}

function markDurableSavePromptShown(count, now = Date.now()) {
  uiState.lastDurableSavePromptAt = now;
  safeStorageSet('sessionStorage', LOCAL_DURABLE_SAVE_PROMPT_SESSION_KEY, String(now));
  updateSaveMeta({
    localSavePromptCount: count,
    localSavePromptLastAt: new Date(now).toISOString(),
    localSavePromptLastAtMs: now
  });
}

const SAVE_REMINDER_KEY = 'classroom-seating-planner-hide-save-reminder';
function saveReminderEnabled() {
  return safeStorageGet('localStorage', SAVE_REMINDER_KEY) !== 'true';
}

function setSaveReminder(enabled) {
  if (enabled) safeStorageRemove('localStorage', SAVE_REMINDER_KEY);
  else safeStorageSet('localStorage', SAVE_REMINDER_KEY, 'true');
  if (el('saveReminderToggle')) el('saveReminderToggle').checked = saveReminderEnabled();
}

function maybePromptDurableSaveAfterLocalChanges() {
  if (!saveReminderEnabled() || document.querySelector('dialog[open], .modal-backdrop.show, #guidedLessonOverlay[aria-hidden="false"]')) return;
  if (uiState.linkedSaveHandle || (pageSettings().preferredStorage === 'googleDrive' && googleDriveStorageConnected()) || appIsEmbeddedFrame()) return;
  if (uiState.durableSavePromptActive) return;
  const confirmModal = el('confirmModal');
  if (confirmModal?.classList.contains('show')) return;
  const meta = saveMeta();
  const count = Number(meta.localOnlyChangeCount || 0);
  const lastPrompt = Number(meta.localSavePromptCount || 0);
  if (count < 8 || count === lastPrompt) return;
  const now = Date.now();
  if (durableSavePromptIsThrottled(meta, now)) return;
  uiState.durableSavePromptActive = true;
  markDurableSavePromptShown(count, now);
  showInAppConfirm('You have made several changes that are only being auto-saved inside this browser. Browser local storage can be cleared by browser settings, device cleanup, profile changes, or using another device. Choose a real save file for safer storage, and set an encryption key if you use Private or Substitute notes.', async () => {
    uiState.durableSavePromptActive = false;
    const proceed = await offerEncryptionBeforeFirstSave();
    if (proceed) await chooseLinkedSaveFile();
  }, {
    title: 'Create a Safer Save File?',
    onDontRemind: () => setSaveReminder(false),
    confirmText: 'Choose Save File',
    cancelText: 'Keep Browser Save',
    onCancel: () => { uiState.durableSavePromptActive = false; }
  });
}

function clearAutosaveSchedule({ keepDirty = false, invalidateInFlight = true } = {}) {
  if (invalidateInFlight) {
    uiState.autosaveGeneration = Number(uiState.autosaveGeneration || 0) + 1;
    uiState.browserSaveEpoch = Number(uiState.browserSaveEpoch || 0) + 1;
  }
  clearTimeout(uiState.linkedSaveAutoTimer);
  clearTimeout(uiState.linkedSaveMaxTimer);
  uiState.linkedSaveAutoTimer = null;
  uiState.linkedSaveMaxTimer = null;
  if (!keepDirty) uiState.autosaveDirtySince = 0;
}

function completeAutosaveCycle() {
  clearAutosaveSchedule({ invalidateInFlight: false });
  uiState.autosaveInProgress = false;
}

function autosaveRequestStillCurrent(options = {}) {
  const expectedGeneration = Number(options.autosaveGeneration);
  if (!Number.isFinite(expectedGeneration)) return true;
  return expectedGeneration === Number(uiState.autosaveGeneration || 0)
    && uiState.appReady
    && !uiState.pageLocked
    && !uiState.startupRecoveryPending;
}

async function runScheduledAutoSave(trigger = 'idle') {
  if (uiState.driveOpening || uiState.autosaveInProgress || !uiState.appReady || uiState.pageLocked || uiState.startupRecoveryPending) return false;
  const currentSignature = currentSaveSignature();
  if (currentSignature === uiState.linkedSaveLastSignature) {
    completeAutosaveCycle();
    return true;
  }
  uiState.autosaveInProgress = true;
  const autosaveGeneration = Number(uiState.autosaveGeneration || 0);
  clearTimeout(uiState.linkedSaveAutoTimer);
  clearTimeout(uiState.linkedSaveMaxTimer);
  uiState.linkedSaveAutoTimer = null;
  uiState.linkedSaveMaxTimer = null;
  let saved = false;
  try {
    // Navigation and personal settings belong on this device. Avoid publishing
    // an identical classroom (and changing its revision) from every open tab.
    if (DrivePollingV66.isLive() && SharedDriveCollaborationV64.matchesLocalBase())
      saved = await writeLocalBrowserSave({ reason:'settings', announce:false, autosaveGeneration });
    else if (pageSettings().preferredStorage === 'googleDrive' && googleDriveConfigured()) saved = await writeGoogleDriveSaveFile({ reason: 'auto', announce: false, autosaveTrigger: trigger, autosaveGeneration });
    else if (uiState.linkedSaveHandle) saved = await writeLinkedSaveFile({ reason: 'auto', announce: false, autosaveTrigger: trigger, autosaveGeneration });
    else saved = await writeLocalBrowserSave({ reason: 'auto', announce: false, autosaveTrigger: trigger, autosaveGeneration });
    return saved;
  } finally {
    uiState.autosaveInProgress = false;
    if (currentSaveSignature() !== uiState.linkedSaveLastSignature) {
      uiState.autosaveDirtySince = uiState.autosaveDirtySince || Date.now();
      scheduleLinkedAutoSave('retry');
    }
  }
}

function scheduleLinkedAutoSave(reason = 'change') {
  if (uiState.pageLocked) return;
  ClassroomTeam.track(!uiState.appReady || uiState.startupRecoveryPending);
  if (!uiState.appReady || uiState.startupRecoveryPending) return;
  const minutes = Number(pageSettings().autoSaveMinutes || 0);
  if (!minutes || minutes < 1) {
    clearAutosaveSchedule();
    return;
  }
  const now = Date.now();
  const maxWaitMs = Math.max(10000, minutes * 60 * 1000);
  const idleWaitMs = DrivePollingV66.isLive() ? 1000 : 5000;
  if (!uiState.autosaveDirtySince) {
    const sig = currentSaveSignature();
    if (sig === uiState.linkedSaveLastSignature) {
      clearAutosaveSchedule();
      return;
    }
    uiState.autosaveDirtySince = now;
    clearTimeout(uiState.linkedSaveMaxTimer);
    uiState.linkedSaveMaxTimer = setTimeout(() => { void runScheduledAutoSave('maximum-wait'); }, maxWaitMs);
  }
  clearTimeout(uiState.linkedSaveAutoTimer);
  uiState.linkedSaveAutoTimer = setTimeout(() => { void runScheduledAutoSave('idle'); }, idleWaitMs);
  const reasonLabel = reason === 'settings' ? 'settings change' : reason === 'pending-save' ? 'pending save' : reason === 'retry' ? 'unsaved change retry' : 'change';
  const deadlineAt = new Date(uiState.autosaveDirtySince + maxWaitMs);
  const deadlineText = deadlineAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  if (pageSettings().preferredStorage === 'googleDrive' && googleDriveConfigured()) {
    uiState.linkedSaveStatus = `Unsaved ${reasonLabel}; Google Drive save will run after ${idleWaitMs/1000} second${idleWaitMs===1000 ? '' : 's'} of inactivity and no later than ${deadlineText}.`;
    updateGoogleDriveStatus(uiState.linkedSaveStatus);
  } else if (uiState.linkedSaveHandle) {
    uiState.linkedSaveStatus = `Unsaved ${reasonLabel}; linked-file save will run after 5 seconds of inactivity and no later than ${deadlineText}.`;
  } else {
    uiState.linkedSaveStatus = `Unsaved ${reasonLabel}; browser save will run after 5 seconds of inactivity and no later than ${deadlineText}.`;
    noteLocalOnlyChange();
  }
  updateSaveHealthPanel();
}

