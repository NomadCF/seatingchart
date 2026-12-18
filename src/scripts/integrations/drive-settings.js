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
  return googleDriveConfigured() && hasUsableGoogleDriveToken();
}

// Keep this independent of role, selection and busy checks. Losing a Drive
// session must never enable a control when the session returns.
const DriveControls = (() => {
  const fileActions = [
    '#checkDriveNowBtn','#recordDrivePresenceBtn','#refreshSharedDriveBtn',
    '#copySharedDriveLinkBtn','#sharedDriveLink','#driveLiveEnabled','#driveFollowEditor','#driveShareFocus',
    '#sharedDrivePermissionList select','[data-remove-permission]','[data-save-interface-policy]'
  ].join(',');
  const primary = '[data-save-menu-action="save-primary"]';
  const actions = [primary,
    '#googleHubDriveShareBtn','#openSharedDriveManagerBtn','#openSharedDriveFromPollingBtn',
    '[data-save-menu-action="drive-share-manager"]','[data-hub="access"]','[data-cp="drive-invite"]',
    '#addSharedDrivePermissionBtn','#inviteDriveCopy','#openCreatedCopyBtn','#copyTeamDriveLinkBtn',
    fileActions,'[data-cp="drive-shared"]','[data-cp="drive-copy"]','[data-cp="drive-files"]','[data-cp="drive-team"]','#driveTeamStatus',
    '[data-hub="browse"]','[data-hub="follow"]','[data-hub="retry"]','[data-remote-class]',
    '#driveClassroomsBtn','[data-open-drive-polling]','#openDrivePollingBtn',
    '#googleHubDriveLoadBtn','#googleHubDriveSaveBtn','#googleHubDriveManageBtn','#googleHubPickerBtn',
    '#settingsGoogleDriveSaveBtn','#settingsGoogleDriveLoadBtn','#settingsGoogleDriveManageBtn','#settingsGoogleDrivePickerBtn',
    '[data-save-menu-action="google-drive-load"]','[data-save-menu-action="google-drive-save"]',
    '#refreshGoogleDriveFilesBtn','#drivePickerShared','#driveFindLink','#driveSharedLink','#openGoogleDriveFileBtn',
    '#driveLiveOpen','#driveManagerRefreshBtn','#driveManagerPickerBtn','[data-drive-action]','[data-revision-action]',
    '#commitDriveMergeBtn','#reviewRemoteDriveChangeBtn','#driveCopyFromManager','#createDriveClassCopy','#createDriveViewerFileBtn',
    '#saveDrivePollingBtn','#drivePollingEnabled','#drivePollingMinutes'
  ].join(',');
  const disconnect = '#settingsGoogleDriveForgetBtn,#googleHubDriveDisconnectBtn,[data-save-menu-action="google-drive-disconnect"]';
  const connect = '#settingsGoogleDriveConnectBtn,#googleHubDriveConnectBtn,[data-save-menu-action="google-drive-connect"]';
  const personalOnly = [
    '#settingPreferredStorage','#googleHubPreferredStorage','#settingGoogleDriveFolderName',
    '#saveOptionGoogleDriveFolderName','#settingGoogleDriveClientId','#settingsForgetLinkedFileBtn',
    '#settingsEncryptionEnabled','#settingsEncryptionKey','#settingsApplyEncryptionKeyBtn',
    '#settingPbkdf2Iterations','#settingsReencryptAllSnapshots','[data-save-menu-action="choose-linked-file"]'
  ].join(',');
  const all = [actions,personalOnly,disconnect,connect,'[data-hub="connect"]','[data-drive-signin]'].join(',');
  const held = new WeakMap();
  let expiry, lastExpiry;
  const signIn = 'Connect Google Drive first.';
  function reason(control, connected, cfg) {
    if (control.matches(personalOnly+','+disconnect) && DriveWorkspaces.isShared())
      return 'Switch to your personal planner to change the password or storage location.';
    if (control.matches(personalOnly)) return '';
    if (control.matches(disconnect)) return connected || cfg.fileId || cfg.folderId ? '' : 'No Drive connection to forget.';
    if (control.matches(primary) && pageSettings().preferredStorage !== 'googleDrive') return '';
    if (!connected) return signIn;
    if(control.matches('[data-cp="drive-copy"]')&&!ClassPrivacy.mayCopy())return 'Your current access does not allow copies.';
    return !cfg.fileId && control.matches(fileActions) ? 'Save or open a Drive classroom first.' : '';
  }
  function set(control,connected,cfg) {
    if (control.matches('[data-drive-signin]')) {
      control.hidden=connected;
      return;
    }
    if (control.matches(connect+', [data-hub="connect"]')) {
      const home=control.matches('[data-hub="connect"]');
      const label=connected ? (home?'Refresh Drive':'Google Drive Connected') : (home?'Connect Google Drive':'Connect Google Drive & save');
      if(control.textContent!==label) control.textContent=label;
      control.disabled=connected&&!home;
      control.setAttribute('aria-disabled',String(control.disabled));
      control.title=connected ? (home?'Refresh Drive classrooms':'Google Drive is connected.') : (home?'Sign in to browse classrooms.':'Save all classes immediately. Your account email appears in new filenames.');
      return;
    }
    const message=reason(control,connected,cfg);
    if(message) {
      if(!held.has(control)) held.set(control,{title:control.title,disabled:control.disabled});
      control.dataset.driveUnavailable=message;
      control.title=message;
      if(!control.disabled)control.disabled=true;
    } else if(held.has(control)){
      const previous=held.get(control);
      if(control.title===control.dataset.driveUnavailable) control.title=previous.title;
      delete control.dataset.driveUnavailable;
      held.delete(control);
      control.disabled=previous.disabled;
    }
  }
  // Preserve changes to role, selection and busy state while sign-in is pending.
  function setDisabled(control,disabled) {
    const saved=held.get(control);
    if(saved) saved.disabled=disabled;
    control.disabled=!!saved || disabled;
  }
  function sync(){
    const connected=googleDriveStorageConnected(),cfg=googleDriveConfig();
    document.querySelectorAll(all).forEach(control=>set(control,connected,cfg));
    for(const notice of document.querySelectorAll('[data-personal-settings]')) notice.hidden=!DriveWorkspaces.isShared();
    const until=connected ? uiState.googleDriveTokenExpiresAt - 60000 : 0;
    if(until!==lastExpiry){
      clearTimeout(expiry);
      lastExpiry=until;
      if(until) expiry=setTimeout(()=>{
        if(!hasUsableGoogleDriveToken())updateGoogleDriveStatus('Google Drive sign-in expired. Connect Google Drive again.');
        else sync();
      },Math.max(1,until-Date.now()+1));
    }
  }
  function install(){
    sync();
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('click',event=>{
      const control=event.target.closest(actions+', '+disconnect+', '+personalOnly);
      if(!control)return;
      const message=reason(control,googleDriveStorageConnected(),googleDriveConfig());
      if(message){event.preventDefault();event.stopImmediatePropagation();sync();setLiveStatusMessage(message);}
    },true);
    // Classroom navigation and permission rows are rebuilt on demand.
    new MutationObserver(records=>{
      for(const record of records) for(const item of record.addedNodes){
        if(item.nodeType===1 && item.isConnected && (item.matches(all)||item.querySelector(all))){
          sync();return;
        }
      }
    }).observe(document.body,{childList:true,subtree:true});
  }
  return {install,sync,setDisabled};
})();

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

function updateGoogleDriveControls() { DriveControls.sync(); }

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


