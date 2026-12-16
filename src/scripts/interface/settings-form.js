function updatePageSettingsFormCore() {
  const cfg = pageSettings();
  setControlValue('settingTheme', cfg.theme || 'default');
  setControlChecked('settingDefaultNamesOnly', cfg.defaultNamesOnly);
  setControlChecked('settingHeaderCollapsed', cfg.headerCollapsed);
  setControlChecked('settingLeftCollapsed', cfg.leftCollapsed);
  setControlChecked('settingRightCollapsed', cfg.rightCollapsed);
  setControlChecked('settingLayoutToolsCollapsed', cfg.layoutToolsCollapsed);
  setControlChecked('settingCsvCollapsed', cfg.csvCollapsed);
  setControlChecked('settingAddStudentCollapsed', cfg.addStudentCollapsed);
  setControlChecked('settingHideHints', cfg.hideHints);
  setControlChecked('settingHideObjectTypeLabels', cfg.hideObjectTypeLabels);
  setControlChecked('settingGoogleAnalyticsEnabled', googleAnalyticsEnabled());
  updateGoogleAnalyticsStatus();
  setControlValue('settingAutoSaveMinutes', cfg.autoSaveMinutes || 0);
  setControlValue('settingPreferredStorage', cfg.preferredStorage || 'browser');
  setControlValue('settingGoogleDriveClientId', cfg.googleDriveClientId || GOOGLE_DRIVE_CLIENT_ID || '');
  setControlValue('settingGoogleDriveFolderName', cfg.googleDriveFolderName || APP_CONFIG.googleDriveFolderName);
  setControlValue('saveOptionGoogleDriveFolderName', cfg.googleDriveFolderName || APP_CONFIG.googleDriveFolderName);
  setControlValue('settingDesignCellSize', cfg.designCellSize);
  setControlValue('settingSettingsAccessMethod', cfg.settingsAccessMethod || 'auto');
  setControlChecked('settingKeepUnlocked', cfg.keepUnlocked);
  setControlChecked('settingProtectShare', cfg.protectShare);
  setControlValue('settingAutoLockMinutes', cfg.autoLockMinutes || 0);
  setControlChecked('settingAutoLockOnBlur', cfg.autoLockOnBlur);
  setControlChecked('settingAutoLockOnTabHidden', cfg.autoLockOnTabHidden);
  setControlValue('settingAutoLockOnReturnMinutes', cfg.autoLockOnReturnMinutes || 0);
  setControlValue('settingPbkdf2Iterations', cfg.pbkdf2Iterations || DEFAULT_PAGE_SETTINGS.pbkdf2Iterations);
  updatePasswordStrengthDisplay('settingsEncryptionKey', 'settingsPasswordStrength');
  setControlChecked('visHidePrint', cfg.visibility.hidePrint);
  setControlChecked('visForceNamesOnly', cfg.visibility.forceNamesOnly);
  setControlChecked('visHideGroupDetails', cfg.visibility.hideGroupDetails);
  updateVisibilityCredentialNote();
  updatePinStatus();
  updateGoogleDriveControls();
}

function readPageSettingsFormCore() {
  const checked = id => !!el(id)?.checked;
  const value = id => el(id)?.value;
  const previousSettingsAccessMethod = pageSettings().settingsAccessMethod || 'auto';
  const requestedSettingsAccessMethod = value('settingSettingsAccessMethod') || 'auto';
  if (requestedSettingsAccessMethod === 'none' && previousSettingsAccessMethod !== 'none' && !uiState.allowSettingsAccessNoneOnce) {
    const select = el('settingSettingsAccessMethod');
    if (select) select.value = previousSettingsAccessMethod;
    showInAppConfirm('Disable the Settings access prompt? Anyone with this unlocked page could open Settings and change security, Presentation Mode, save, local data, and reset options. The chart data can still be encrypted at rest, but the Settings door itself will be open while the page is unlocked.', () => {
      uiState.allowSettingsAccessNoneOnce = true;
      if (select) select.value = 'none';
      readPageSettingsForm();
      uiState.allowSettingsAccessNoneOnce = false;
    }, { title: 'Disable Settings Protection?', confirmText: 'Disable Prompt', cancelText: 'Keep Protected' });
    return;
  }
  uiState.allowSettingsAccessNoneOnce = false;
  uiState.pageSettings = mergePageSettings({
    defaultNamesOnly: checked('settingDefaultNamesOnly'),
    theme: value('settingTheme'),
    headerCollapsed: checked('settingHeaderCollapsed'),
    leftCollapsed: checked('settingLeftCollapsed'),
    rightCollapsed: checked('settingRightCollapsed'),
    layoutToolsCollapsed: checked('settingLayoutToolsCollapsed'),
    csvCollapsed: checked('settingCsvCollapsed'),
    addStudentCollapsed: checked('settingAddStudentCollapsed'),
    hideHints: checked('settingHideHints'),
    hideObjectTypeLabels: checked('settingHideObjectTypeLabels'),
    hideUnassignedSeatTitles: pageSettings().hideUnassignedSeatTitles,
    gridViewZoom: pageSettings().gridViewZoom,
    seatTextScale: pageSettings().seatTextScale,
    autoSaveMinutes: clampNumber(value('settingAutoSaveMinutes'), 0, 120),
    preferredStorage: value('settingPreferredStorage') || pageSettings().preferredStorage || 'browser',
    googleDriveClientId: value('settingGoogleDriveClientId') || pageSettings().googleDriveClientId || GOOGLE_DRIVE_CLIENT_ID || '',
    googleDriveFolderName: value('settingGoogleDriveFolderName') || pageSettings().googleDriveFolderName || APP_CONFIG.googleDriveFolderName,
    googleDriveFolderId: pageSettings().googleDriveFolderId || '',
    googleDriveFileId: pageSettings().googleDriveFileId || '',
    googleDriveFileName: pageSettings().googleDriveFileName || '',
    googleDriveLastSavedAt: pageSettings().googleDriveLastSavedAt || '',
    designCellSize: value('settingDesignCellSize'),
    settingsAccessMethod: value('settingSettingsAccessMethod'),
    keepUnlocked: checked('settingKeepUnlocked'),
    protectShare: checked('settingProtectShare'),
    autoLockMinutes: value('settingAutoLockMinutes'),
    autoLockOnBlur: checked('settingAutoLockOnBlur'),
    autoLockOnTabHidden: checked('settingAutoLockOnTabHidden'),
    autoLockOnReturnMinutes: value('settingAutoLockOnReturnMinutes'),
    pbkdf2Iterations: value('settingPbkdf2Iterations'),
    visibility: {
      hideClassActions: true,
      hideWizard: true,
      hideSaveLoad: true,
      hideSettings: true,
      hidePrint: checked('visHidePrint'),
      hideLayoutTools: true,
      hideStudentsPanel: true,
      hideStatusPanel: true,
      hideChartActions: true,
      forceNamesOnly: checked('visForceNamesOnly'),
      hideGroupDetails: checked('visHideGroupDetails'),
      disableSeatEditing: true,
      disableRoomEditing: true,
      disableStudentEditing: true,
      disableGroupEditing: true
    }
  });
  applyPageSettings(uiState.pageSettings, { skipRender: true });
  const accessStatus = el('settingsAccessStatus');
  if (accessStatus) accessStatus.textContent = settingsAccessRequirementText();
  updateSaveHealthPanel();
  schedulePageSettingsPersistence('settings');
  updateSecurityStatusPanel();
  resetAutoLockTimer();
  syncSameTabReloadKeyForSettings(pageSettings());
  scheduleLinkedAutoSave('settings');
  setLiveStatusMessage('Settings updated. Page Load Defaults will apply the next time a save is loaded, or when Apply Defaults to Current View is selected.');
}

