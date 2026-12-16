async function initializeApp() {
  state.freeformLayout = normalizeFreeformLayout(state.freeformLayout);
  WorkflowExpansion.install();
  ModernizationSuite.install();
  ProductExperience.install();
  WorkspaceLayoutV41.install();
  ProductPolishV42.install();
  ProductRepairV43.install();
  UserWorkflowV44.install();
  StartupRecoveryV45.install();
  ProductionReadinessV50.install();
  InterfaceSystemV51.install();
  ClassroomWorkflowV53.install();
  ClassSetupWorkspaceV54.install();
  DistrictIntegrationsV57.install();
  WorkflowRecoveryV62.install();
  SharedDriveCollaborationV64.install();
  await BrowserDataStore.initialize();
  uiState.appDatabaseReady = true;
  uiState.pageSettings = mergePageSettings(null);
  uiState.namesOnlyLayout = uiState.pageSettings.defaultNamesOnly;
  ensureGrid();
  ensureClassSystem();
  ensureAddStudentCollapseUi();
  wireEvents();
  DriveControls.install();
  CrossTabCoordinator.install();
  installHintDismissalSupport();
  installMobileTouchSupport();
  installMobileCarrySupport();
  await loadLinkedSaveHandleFromStorage();
  await restoreSameTabReloadSessionEncryptionKey();

  if (safeStorageGet('sessionStorage', PAGE_LOCK_SESSION_KEY) === 'true' && !safeStorageGet('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY)) {
    clearUnlockedPageLockSessionMarker('Cleared a stale lock marker from the previous browser session.');
  }

  if (safeStorageGet('sessionStorage', PAGE_LOCK_SESSION_KEY) === 'true') {
    if (getLockCredential() || lockUsesPlannerPassword()) {
      updatePageLockPrompt();
      uiState.lockedSnapshotEncrypted = safeStorageGet('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY) || '';
      uiState.pageLocked = true;
      renderAll();
      wipeInMemoryChartDataForLock();
      document.body.classList.add('page-locked');
      return;
    }
    safeStorageRemove('sessionStorage', PAGE_LOCK_SESSION_KEY);
    safeStorageRemove('sessionStorage', PAGE_LOCK_DATA_SESSION_KEY);
  }

  let loaded = false;
  let waitingForStartupUnlock = false;
  const primarySaveResult = await BrowserDataStore.getPrimarySaveDetailed();
  uiState.browserStorageStatus = primarySaveResult.status;
  if (primarySaveResult.status === 'ok' && primarySaveResult.payload) {
    const startupResult = await StartupRecoveryV45.inspectInitialSave(primarySaveResult.payload, 'browser autosave');
    loaded = !!startupResult.loaded;
    waitingForStartupUnlock = !!startupResult.waiting;
    if (loaded && primarySaveResult.recovered) {
      setLiveStatusMessage(primarySaveResult.error || 'Recovered the previous browser save after an interrupted write.');
      await BrowserDataStore.setPrimarySave(primarySaveResult.payload);
    } else if (loaded) setLiveStatusMessage('Loaded existing local save automatically.');
    else if (waitingForStartupUnlock) setLiveStatusMessage('Encrypted browser save found. Enter its password to continue, or choose Start Fresh.');
  } else if (['missing-record','storage-unavailable','unsupported-format'].includes(primarySaveResult.status)) {
    const startupResult = StartupRecoveryV45.inspectStorageFailure(primarySaveResult);
    waitingForStartupUnlock = !!startupResult.waiting;
    setLiveStatusMessage('Browser save recovery is required. Automatic saving is paused to protect the existing storage record.');
  }

  if (!loaded) {
    applyPageSettings(uiState.pageSettings, { skipRender: true, applyLoadDefaults: true });
    renderAll();
  }
  await finishPlannerStartup(waitingForStartupUnlock);
}

// A reload behind the page lock pauses here until the saved classroom is decrypted.
async function finishPlannerStartup(waitingForStartupUnlock = false) {
  restoreGoogleDriveTokenFromSession();
  await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
  uiState.linkedSaveLastSignature = currentSaveSignature();
  uiState.appReady = !waitingForStartupUnlock;
  if (!waitingForStartupUnlock) await ensureAppSnapshotsLoaded();
  updateSaveHealthPanel();
  schedulePageSettingsPersistence('settings');
  updateSecurityStatusPanel();
  if (waitingForStartupUnlock || shouldShowWelcomeSecuritySetup()) {
    openWelcomeSecurityModal();
  } else if (!uiState.linkedSaveHandle && Number(pageSettings().autoSaveMinutes || 0) > 0) {
    setTimeout(() => writeLocalBrowserSave({ reason: 'auto', announce: false }), 250);
  }
  keepMobileWorkspaceUsable();
  ProductExperience.afterReady();
  WorkspaceLayoutV41.afterReady();
  ProductPolishV42.afterReady();
  ProductRepairV43.afterReady();
  UserWorkflowV44.afterReady();
  StartupRecoveryV45.afterReady();
  ProductionReadinessV50.afterReady();
  InterfaceSystemV51.afterReady();
  ClassroomWorkflowV53.afterReady();
  ClassSetupWorkspaceV54.afterReady();
  DistrictIntegrationsV57.afterReady();
  WorkflowRecoveryV62.afterReady();
  void initializeGoogleAnalytics();
  void registerHostedServiceWorker();
}

window.initializeClassroomSeatingPlanner = initializeApp;

'use strict';

