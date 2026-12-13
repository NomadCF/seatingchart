function clearAllLocalData() {
  closeSettingsModal();
  showInAppConfirm('Clear local saved chart data, including unsynced Drive recovery copies, snapshots, session keys, lock PIN, Presentation PIN, save prompts, dismissed hints, and local app preferences from this browser? Export first if you need a copy.', async () => {
    uiState.browserSaveEpoch += 1;
    clearAutosaveSchedule();
    clearTimeout(uiState.pageSettingsPersistTimer);
    uiState.pageSettingsPersistTimer = null;
    DriveRecovery.stop();
    let failedRecovery=false;
    try{await BrowserDataStore.recoveryRecords(true);}catch{failedRecovery=true;}
    await BrowserDataStore.removePrimarySave();
    await BrowserDataStore.removeSnapshotIndex();
    const localResult = clearPlannerWebStorage('localStorage');
    const sessionResult = clearPlannerWebStorage('sessionStorage');
    uiState.appSnapshotsCache = [];
    uiState.appSnapshotsLoaded = true;
    clearFreeformGeometrySession();
    clearWrappedSessionEncryptionKeys();
    clearCachedPageLockSecretForSession();
    uiState.encryptionKey = '';
    uiState.encryptionEnabled = false;
    uiState.linkedSaveLastSignature = currentSaveSignature();
    uiState.linkedSaveStatus = uiState.linkedSaveHandle ? uiState.linkedSaveStatus : 'No linked file selected.';
    const blockedCount = Number(failedRecovery)+localResult.failed.length + sessionResult.failed.length;
    setLiveStatusMessage(blockedCount
      ? `Local browser data was cleared where permitted, but ${blockedCount} storage item${blockedCount === 1 ? '' : 's'} could not be removed. The current open chart remains in memory until you reset or reload.`
      : 'Local browser data, snapshots, saved PIN hashes, and planner preferences cleared. The current open chart remains in memory until you reset or reload.');
    updatePinStatus();
    updateSaveHealthPanel();
  }, { title: 'Clear Local Browser Data?', confirmText: 'Clear Local Data', cancelText: 'Cancel' });
}

function deleteLinkedSaveDatabase() {
  return new Promise(resolve => {
    try {
      if (!window.indexedDB) { resolve(false); return; }
      const request = indexedDB.deleteDatabase(LINKED_SAVE_DB_NAME);
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
    } catch (err) {
      resolve(false);
    }
  });
}

function deleteIndexedDatabaseByName(name) {
  return new Promise(resolve => {
    if (!window.indexedDB || !name) { resolve(false); return; }
    try {
      const request = indexedDB.deleteDatabase(String(name));
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}

async function deleteAllPlannerDatabasesForOrigin() {
  if (!window.indexedDB || typeof indexedDB.databases !== 'function') return { supported: false, deleted: [], failed: [] };
  let databases = [];
  try {
    databases = await indexedDB.databases();
  } catch (_) {
    return { supported: false, deleted: [], failed: [] };
  }
  const plannerName = /^(?:classroom[-_ ]?seating[-_ ]?planner|classroomSeatingPlanner)/i;
  const names = Array.from(new Set(databases.map(item => String(item?.name || '')).filter(name => name && plannerName.test(name))));
  const deleted = [];
  const failed = [];
  for (const name of names) {
    if (await deleteIndexedDatabaseByName(name)) deleted.push(name);
    else failed.push(name);
  }
  return { supported: true, deleted, failed };
}

function resetInMemoryAppToFactory() {
  state.classes = [createClassRecord('Class 1')];
  state.activeClassId = state.classes[0].id;
  state.roomTemplates = [];
  state.students = [];
  state.groups = [];
  state.rows = 5;
  state.cols = 6;
  state.cells = {};
  state.layoutMode = 'freeform';
  state.freeformLayout = {pendingLayout:true};
  state.customObjects = [];
  state.zones = [];
  state.chartMeta = {};
  state.rosterArchive = [];
  state.todaySession = null;
  state.seatingPlans = [];
  state.importProfiles = [];
  state.requirementPresets = [];
  state.ruleOverrides = [];
  uiState.pageSettings = mergePageSettings(null);
  uiState.namesOnlyLayout = uiState.pageSettings.defaultNamesOnly;
  uiState.activeSideTab = 'students';
  uiState.activeSettingsPage = 'chart';
  uiState.selectionMode = false;
  uiState.isSelectingCells = false;
  uiState.skipNextCellClick = false;
  uiState.selectionAnchorKey = null;
  uiState.activeSeatEditCellKey = null;
  uiState.activeSeatEditFreeformObjectId = null;
  uiState.activeSeatEditBatchCellKeys = [];
  uiState.activeSeatEditBatchFreeformObjectIds = [];
  uiState.designMode = false;
  uiState.designCellSize = 28;
  uiState.mobileActivePanel = 'layout';
  uiState.visibilityPreviousNamesOnly = true;
  uiState.encryptionEnabled = false;
  uiState.encryptionKey = '';
  clearWrappedSessionEncryptionKeys();
  clearCachedPageLockSecretForSession();
  clearFreeformGeometrySession();
  uiState.undoStack = [];
  uiState.redoStack = [];
  uiState.historyPaused = false;
  uiState.selectedCellKeys.clear();
  uiState.freeformSelectedObjectIds.clear();
  uiState.mobileCarryItem = null;
  uiState.csvImportDraft = null;
  uiState.noteEditorContext = null;
  uiState.noteEditorDraft = null;
  uiState.restoreImportDraft = null;
  uiState.printOptions = null;
  uiState.pageLocked = false;
  uiState.visibilityMode = false;
  uiState.appReady = false;
  uiState.lockedSnapshotEncrypted = '';
  uiState.appSnapshotsCache = [];
  uiState.appSnapshotsLoaded = true;
  uiState.snapshotIndexPersistToken += 1;
  clearTimeout(uiState.autoLockTimer);
  clearTimeout(uiState.linkedSaveAutoTimer);
  clearTimeout(uiState.linkedSaveMaxTimer);
  clearTimeout(uiState.pageSettingsPersistTimer);
  uiState.autoLockTimer = null;
  uiState.linkedSaveAutoTimer = null;
  uiState.linkedSaveMaxTimer = null;
  uiState.autosaveDirtySince = 0;
  uiState.autosaveInProgress = false;
  uiState.pageSettingsPersistTimer = null;
  uiState.linkedSaveHandle = null;
  uiState.linkedSaveFileName = '';
  uiState.linkedSaveBusy = false;
  uiState.linkedSavePending = false;
  uiState.linkedSaveLastSignature = '';
  uiState.linkedSaveStatus = 'No linked file selected.';
  uiState.googleDriveAccessToken = '';
  uiState.googleDriveTokenExpiresAt = 0;
  uiState.googleDriveTokenClient = null;
  clearGoogleDriveTokenSession();
  safeStorageRemove('sessionStorage', GOOGLE_DRIVE_USER_SESSION_KEY);
  uiState.googleDriveUser = null;
  uiState.sharedDriveInterfacePolicy = null;
  uiState.sharedDriveInterfacePermissionId = '';
  uiState.googleDriveBusy = false;
  uiState.googleDriveStatus = 'Google Drive is not connected.';
  uiState.googleDriveLastSyncAt = '';
  uiState.googleDriveFiles = [];
  uiState.googleDriveSelectedFileId = '';
  uiState.googleDriveChooserContext = null;
  uiState.saveFallbackWarning = '';
  uiState.dismissedSaveFallbackWarning = '';
  uiState.durableSavePromptActive = false;
  uiState.lastDurableSavePromptAt = 0;
  uiState.welcomeSecurityJustCompleted = false;
  uiState.suppressEncryptionPromptUntil = 0;
  uiState.saveIdentity = null;
  uiState.previewSaveIdentity = null;
  uiState.seatingWorker?.terminate?.();
  uiState.seatingWorker = null;
  uiState.seatingCandidates = [];
  uiState.seatingCandidateMode = 'generate';
  uiState.seatingCandidateSeed = '';
  uiState.seatingCandidateBatch = 0;
  uiState.seatingCandidateExcludedSignatures = [];
  uiState.seatingWorkerRunId = 0;
  uiState.linkedFileLastModified = 0;
  uiState.pendingSaveConflict = null;
  uiState.lastBackupVerification = null;
  uiState.browserStorageStatus = 'unknown';
  uiState.storageErrors = [];
  uiState.lastStorageError = '';
  uiState.concurrentTabDetected = false;
  uiState.concurrentTabOwner = '';
  uiState.concurrentTabLastSeenAt = 0;
  uiState.onboardingSecuritySavePromise = null;
  uiState.startupRecoveryPending = false;
  uiState.hiddenAt = 0;
  uiState.isPageExiting = false;
  uiState.autoLockInProgress = false;
  el('v50UpdateBanner')?.setAttribute('hidden', '');
  ensureGrid();
  ensureClassSystem();
  applyPageSettings(uiState.pageSettings, { skipRender: true, applyLoadDefaults: true });
  renderAll();
  updateUndoRedoButtons();
  updateSaveHealthPanel();
}

function factoryResetEverything() {
  closeSettingsModal();
  showInAppConfirm('This resets Classroom Seating Planner from scratch in this browser. It clears planner classes, settings, snapshots, room templates, planner-owned browser storage, and saved file permission metadata. It does not delete cookies or storage owned by other applications on the same origin. Export a backup first if you need anything. Continue?', async () => {
    const failures = [];
    uiState.browserSaveEpoch += 1;
    const localStorageResult = clearPlannerWebStorage('localStorage');
    const sessionStorageResult = clearPlannerWebStorage('sessionStorage');
    if (localStorageResult.failed.length) failures.push('local browser storage');
    if (sessionStorageResult.failed.length) failures.push('session storage');
    window.AppAudit?.clearForFactoryReset?.();
    window.GuidedLearning?.clearForFactoryReset?.();
    DistrictIntegrationsV57?.resetForFactoryReset?.();
    const databaseDeleted = await deleteLinkedSaveDatabase();
    if (!databaseDeleted && window.indexedDB) failures.push('linked-file permission database');
    BrowserDataStore.close();
    const appDatabaseDeleted = await BrowserDataStore.clearDatabase();
    if (!appDatabaseDeleted && window.indexedDB) failures.push('application data database (an open tab may still be holding it)');
    const plannerDatabaseCleanup = await deleteAllPlannerDatabasesForOrigin();
    if (plannerDatabaseCleanup.failed.length) failures.push(`planner database cleanup (${plannerDatabaseCleanup.failed.length} database${plannerDatabaseCleanup.failed.length === 1 ? '' : 's'} blocked)`);
    resetInMemoryAppToFactory();
    CrossTabCoordinator.resetForFactoryReset();
    if (failures.length) {
      setLiveStatusMessage(`Factory reset cleared the active app, but the browser blocked ${failures.join(' and ')}. Close this tab and clear this page's site data in browser settings before using it again.`);
    } else {
      setLiveStatusMessage('Factory reset complete. Secure setup is required again before continuing.');
    }
    openWelcomeSecurityModal();
  }, { title: 'Factory Reset Everything?', confirmText: 'Factory Reset', cancelText: 'Cancel' });
}


