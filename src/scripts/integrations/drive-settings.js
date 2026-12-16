function googleDriveConfig() {
  const cfg = pageSettings();
  return {
    clientId: String(cfg.googleDriveClientId || GOOGLE_DRIVE_CLIENT_ID || '').trim(),
    folderName: String(cfg.googleDriveFolderName || APP_CONFIG.googleDriveFolderName).trim() || APP_CONFIG.googleDriveFolderName,
    folderId: String(cfg.googleDriveFolderId || '').trim(),
    fileId: String(cfg.googleDriveFileId || '').trim(),
    fileName: String(cfg.googleDriveFileName || '').trim(),
    lastSavedAt: String(cfg.googleDriveLastSavedAt || '').trim(),
    fileVersion: String(cfg.googleDriveFileVersion || '').trim(),
    headRevisionId: String(cfg.googleDriveHeadRevisionId || '').trim(),
    remoteMd5: String(cfg.googleDriveRemoteMd5 || '').trim(),
    pickerApiKey: uiState.pickerBrowserKey || GOOGLE_PICKER_API_KEY || '',
    pickerAppId: GOOGLE_PICKER_APP_ID
  };
}

function googleDriveConfigured() {
  return !!googleDriveConfig().clientId;
}

function googlePickerConfigurationStatus() {
  const cfg = googleDriveConfig();
  const hostedOrigin = location.protocol === 'https:' || (location.protocol === 'http:' && ['localhost','127.0.0.1'].includes(location.hostname));
  const missing = [];
  if (!hostedOrigin) missing.push('HTTPS hosted origin');
  if (!cfg.clientId) missing.push('OAuth client ID');
  if (!cfg.pickerApiKey) missing.push('Browser API key');
  if (!cfg.pickerAppId) missing.push('Cloud project number');
  if (cfg.clientId && cfg.pickerAppId && !cfg.clientId.startsWith(cfg.pickerAppId + '-')) missing.push('OAuth client from the Picker Cloud project');
  return { ready: missing.length === 0, missing, hostedOrigin };
}

function googlePickerConfigured() {
  return googlePickerConfigurationStatus().ready;
}

function googleDriveStorageConnected() {
  const cfg = googleDriveConfig();
  return googleDriveConfigured() && !!(cfg.folderId || cfg.fileId || hasUsableGoogleDriveToken());
}

function setSaveFallbackWarning(message = '') {
  uiState.saveFallbackWarning = String(message || '').trim();
  updateLocalSaveBanner();
}

function clearSaveFallbackWarning() {
  if (!uiState.saveFallbackWarning) return;
  uiState.saveFallbackWarning = '';
  updateLocalSaveBanner();
}

function schedulePageSettingsPersistence(reason = 'settings') {
  if (!uiState.appReady || uiState.pageLocked) return;
  clearTimeout(uiState.pageSettingsPersistTimer);
  uiState.pageSettingsPersistTimer = setTimeout(() => {
    uiState.pageSettingsPersistTimer = null;
    if (!uiState.driveOpening && !uiState.googleDriveBusy) void writeLocalBrowserSave({ reason, announce: false, preserveFallbackWarning: true });
  }, 450);
}

function updateGoogleDriveControls() {
  const connected = googleDriveStorageConnected();
  const label = connected ? 'Google Drive Connected' : 'Connect Google Drive';
  const title = connected
    ? 'Google Drive is already configured for this browser session. Use Save Encrypted Copy, Load from Google Drive, or Disconnect.'
    : 'Connect Google Drive so encrypted saves can be stored in the user\'s Drive.';
  [el('settingsGoogleDriveConnectBtn'), ...document.querySelectorAll('[data-save-menu-action="google-drive-connect"]')].forEach(btn => {
    if (!btn) return;
    btn.disabled = connected;
    btn.textContent = label;
    btn.title = title;
    btn.setAttribute('aria-disabled', connected ? 'true' : 'false');
  });
}

function updateGoogleDriveSettings(updates = {}, options = {}) {
  uiState.pageSettings = mergePageSettings({ ...pageSettings(), ...updates });
  updatePageSettingsForm();
  updateGoogleDriveControls();
  updateSaveHealthPanel();
  if (options.persist !== false) schedulePageSettingsPersistence('google-drive-settings');
}

function escapeDriveQueryString(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}


function trustedGoogleDriveWebLink(value) {
  try {
    const url = new URL(String(value || ''));
    if (url.protocol !== 'https:' || !['drive.google.com', 'docs.google.com'].includes(url.hostname)) return '';
    return url.href;
  } catch (_) {
    return '';
  }
}


