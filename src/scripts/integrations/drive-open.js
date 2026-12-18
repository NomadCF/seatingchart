function googleDriveFileSizeLabel(size) {
  const bytes = Number(size || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Size unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function nextBoundedPageToken(seenTokens, rawToken, completedPages, label, maximumPages = MAX_API_PAGES) {
  const token = String(rawToken || '');
  if (!token) return '';
  if (completedPages >= maximumPages) throw new Error(`${label} exceeded the ${maximumPages.toLocaleString()}-page safety limit.`);
  if (seenTokens.has(token)) throw new Error(`${label} returned a repeated pagination token.`);
  seenTokens.add(token);
  return token;
}

async function listGoogleDriveFilesForQuery(q) {
  const files = [];
  const seenPageTokens = new Set();
  let completedPages = 0;
  let pageToken = '';
  do {
    const params = new URLSearchParams({
      q,
      fields: 'nextPageToken,files(id,name,modifiedTime,createdTime,size,mimeType,parents,appProperties,webViewLink,version,md5Checksum,headRevisionId,ownedByMe,owners(displayName,emailAddress),driveId,shared,capabilities(canEdit,canShare,canTrash,canRename,canCopy),permissionIds)',
      spaces: 'drive', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
      pageSize: '100',
      orderBy: 'modifiedTime desc'
    });
    if (pageToken) params.set('pageToken', pageToken);
    const response = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, { method: 'GET' });
    const data = await response.json();
    if (Array.isArray(data.files)) files.push(...data.files);
    completedPages += 1;
    pageToken = nextBoundedPageToken(seenPageTokens, data.nextPageToken, completedPages, 'Google Drive file listing');
  } while (pageToken);
  return files;
}

async function listGoogleDriveSaveFiles() {
  await ensureGoogleDriveToken(true);
  const found = new Map();
  const appQuery = [
    'trashed = false',
    "mimeType = 'application/json'",
        `appProperties has { key='app' and value='${GOOGLE_DRIVE_APP_PROPERTY}' }`
  ].join(' and ');
  const appFiles = await listGoogleDriveFilesForQuery(appQuery);
  appFiles.forEach(file => {
    if (!file?.id) return;
    if (file.appProperties?.kind === 'shared-viewer') { found.set(file.id,file); return; }
    try {
      readSchemaCompatibility({
        dataSchemaVersion: file.appProperties?.dataSchemaVersion,
        minimumReaderSchemaVersion: file.appProperties?.minimumReaderSchemaVersion
      }, `Google Drive file ${file.name || file.id}`);
      found.set(file.id, file);
    } catch { /* Hide files outside this reader’s supported schema range. */ }
  });
  return Array.from(found.values()).sort((a, b) => String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || '')));
}

function driveFileGroup(file) {
  if (file.driveId) return 'Shared drives';
  return file.ownedByMe === true ? 'My classrooms' : file.ownedByMe === false ? 'Shared with me' : 'Other files';
}

function driveFileAccess(file) {
  return file.appProperties?.kind === 'shared-viewer' || file.capabilities?.canEdit === false
    ? 'View only' : file.capabilities?.canEdit ? 'Editor' : 'Check access';
}

async function driveFileInfo(id) {
  const fields = 'id,name,trashed,modifiedTime,size,mimeType,appProperties,webViewLink,version,md5Checksum,headRevisionId,ownedByMe,owners(displayName,emailAddress),driveId,shared,capabilities(canEdit,canShare,canCopy),lastModifyingUser(displayName)';
  let response;
  try{response=await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?supportsAllDrives=true&fields=${fields}`, {cache:'no-store'},false);}
  catch(error){
    if([403,404].includes(error.driveStatus))error.driveAccessLost=true;
    throw error;
  }
  const meta = await response.json();
  meta.etag = response.headers.get('ETag') || '';
  if(meta.trashed||meta.id!==id)throw Object.assign(new Error('This classroom is unavailable.'),{driveAccessLost:true});
  return meta;
}

async function findSharedClassroom() {
  const status = el('googleDriveFileStatus');
  try {
    const link = new URL(trustedGoogleDriveWebLink(el('driveSharedLink').value.trim()));
    const id = link.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] || link.searchParams.get('id');
    if (!id || !/^[\w-]+$/.test(id)) throw new Error('Enter a Drive file link.');
    await ensureGoogleDriveToken(true);
    const file = await driveFileInfo(id);
    selectAuthorizedDriveFile(file);
    status.textContent = 'Found ' + file.name + '. Check the owner and open the selected file.';
  } catch (err) {
    status.textContent = 'Could not open that link. Check your Google account and file access. Newly shared files may need Google Picker authorization. ' + err.message;
  }
}

function selectAuthorizedDriveFile(file) {
  if (file.mimeType !== 'application/json' || (file.appProperties?.app && file.appProperties.app !== GOOGLE_DRIVE_APP_PROPERTY)) {
    throw new Error('Choose an encrypted Classroom Seating Planner save (.json).');
  }
  if (file.appProperties?.kind !== 'shared-viewer' && file.appProperties?.dataSchemaVersion) {
    readSchemaCompatibility(file.appProperties, 'Selected Google Drive save');
  }
  uiState.googleDriveFiles = [file, ...(uiState.googleDriveFiles || []).filter(f => f.id !== file.id)];
  DriveWorkspaces.choose(file);
  el('googleDriveFileSearch').value = '';
  renderGoogleDriveFileList();
  listSelectedDriveFile();
}

function listSelectedDriveFile() {
  el('googleDriveFileList').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
}

function renderGoogleDriveFileList() {
  const list = el('googleDriveFileList');
  const search = String(el('googleDriveFileSearch')?.value || '').trim().toLowerCase();
  const shared=uiState.googleDriveChooserContext?.shared;
  const files = (uiState.googleDriveFiles || []).filter(file=>!shared || file.ownedByMe!==true || file.driveId || uiState.googleDriveSelectedFileId===file.id).filter(file => !search || [file.name, file.owners?.[0]?.displayName, file.owners?.[0]?.emailAddress].join(' ').toLowerCase().includes(search));
  if (!list) return;
  list.innerHTML = '';
  if (!files.length) {
    const empty = document.createElement('div');
    empty.className = 'google-drive-file-empty';
    empty.textContent = shared ? 'No matching shared classroom. Choose Browse Google Drive → Shared with me, or paste the link above. Check which Google account received the invitation.' : (uiState.googleDriveFiles || []).length
      ? 'No available save matches this search.'
      : 'No schema-compatible encrypted Classroom Seating Planner saves were found. Connecting succeeded, but there is nothing this reader can safely open under the current Drive permission.';
    list.appendChild(empty);
    DriveControls.setDisabled(el('openGoogleDriveFileBtn'),true);
    return;
  }
  const groups=shared?['Shared with me','Shared drives','Other files','My classrooms']:['My classrooms','Shared with me','Shared drives','Other files'];
  for (const group of groups) {
    const rows = files.filter(f => driveFileGroup(f) === group);
    if (!rows.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = group + ' (' + rows.length + ')';
    heading.style.margin = '8px 0 2px';
    list.appendChild(heading);
    rows.forEach(file => {
      const row = document.createElement('label');
      row.className = `google-drive-file-row${uiState.googleDriveSelectedFileId === file.id ? ' selected' : ''}`;
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'googleDriveSaveFile';
      radio.value = file.id;
      radio.checked = uiState.googleDriveSelectedFileId === file.id;
      radio.setAttribute('aria-label', `Select ${file.name || 'Google Drive save'}`);
      const details = document.createElement('span');
      details.className = 'google-drive-file-details';
      const name = document.createElement('strong');
      name.textContent = file.name || 'Unnamed Google Drive save';
      const meta = document.createElement('span');
      const modified = file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : 'Unknown date';
      meta.textContent = `Modified ${modified} · ${googleDriveFileSizeLabel(file.size)}`;
      const owner = file.owners?.[0];
      if (owner && !file.ownedByMe) meta.textContent = (owner.displayName || owner.emailAddress || 'Shared') + ' · ' + meta.textContent;
      if (file.id === googleDriveConfig().fileId) name.textContent += ' · Current';
      details.append(name, meta);
      const badge = document.createElement('span');
      badge.className = 'google-drive-file-badge';
      badge.textContent = driveFileAccess(file);
      radio.addEventListener('change', () => {
        DriveWorkspaces.choose(file);
        renderGoogleDriveFileList();
        DriveControls.setDisabled(el('openGoogleDriveFileBtn'),false);
      });
      row.append(radio, details, badge);
      list.appendChild(row);
    });
  }
  DriveControls.setDisabled(el('openGoogleDriveFileBtn'),!uiState.googleDriveSelectedFileId || !files.some(file => file.id === uiState.googleDriveSelectedFileId));
}

async function refreshGoogleDriveFileChooser() {
  const context=uiState.googleDriveChooserContext;
  const status = el('googleDriveFileStatus');
  const refresh = el('refreshGoogleDriveFilesBtn');
  const open = el('openGoogleDriveFileBtn');
  el('driveChooserConnect').disabled = true;
  if (refresh) DriveControls.setDisabled(refresh,true);
  if (open) DriveControls.setDisabled(open,true);
  if (status) status.textContent = 'Connecting to Google Drive and listing available encrypted saves…';
  try {
    const files=await listGoogleDriveSaveFiles();
    if(context!==uiState.googleDriveChooserContext)return;
    uiState.googleDriveFiles=files;
    const previous = uiState.googleDriveSelectedFileId;
    if (!files.some(file => file.id === previous)) DriveWorkspaces.choose(null);
    if (status) status.textContent = uiState.googleDriveChooserContext?.shared
      ? 'Use the invited account. Choose a shared file below or browse Shared with me, then open it with the password from the sender.'
      : uiState.googleDriveFiles.length
      ? `${uiState.googleDriveFiles.length} available app-created save${uiState.googleDriveFiles.length === 1 ? '' : 's'} found. Choose the file to open.`
      : 'Google Drive connected successfully, but no app-created encrypted saves are available to this app.';
    updateGoogleDriveStatus('Connected to Google Drive. Choose an available save to load.');
    renderGoogleDriveFileList();
  } catch (err) {
    if(context!==uiState.googleDriveChooserContext)return;
    uiState.googleDriveFiles = [];
    DriveWorkspaces.choose(null);
    if (status) status.textContent = `Could not list Google Drive saves: ${err.message}`;
    renderGoogleDriveFileList();
  } finally {
    if(context===uiState.googleDriveChooserContext)el('driveChooserConnect').disabled = false;
    if (refresh) DriveControls.setDisabled(refresh,false);
    updateGoogleDriveControls();
  }
}

async function openGoogleDriveFileChooser(options = {}) {
  el('driveSharedLink').value = '';
  el('driveLiveOpen').checked = false;
  el('drivePickerShared').hidden = !googlePickerConfigured();
  el('driveKeySetup').hidden = googlePickerConfigured();
  el('usePickerKey').onclick=()=>{
    const value=el('pickerBrowserKey').value.trim();
    el('pickerBrowserKey').value='';
    if(!/^AIza[\w-]{35}$/.test(value)){el('googleDriveFileStatus').textContent='Enter a valid restricted Google browser key.';return;}
    uiState.pickerBrowserKey=value;
    el('drivePickerShared').hidden=!googlePickerConfigured();
    el('driveKeySetup').hidden=googlePickerConfigured();
    el('googleDriveFileStatus').textContent=googlePickerConfigured()?'Choose a file in Google Drive to authorize it.':'Open the hosted planner to use Picker.';
  };
  const shared=!!options.shared;
  const deviceTools=!options.fromWelcome&&!shared;
  el('deviceFileTools').hidden=!deviceTools;
  el('googleDriveFileTitle').textContent=shared?'Open a shared classroom':options.switcher?'Switch file':'Open a Drive classroom';
  el('driveSharedLink').closest('details').open=shared;
  el('googleDriveFileList').replaceChildren();
  const context={direct:true,shared,fromWelcome:!!options.fromWelcome,switcher:!!options.switcher};
  uiState.googleDriveChooserContext=context;
  WorkspaceSwitcher.render(context);
  uiState.googleDriveFiles=[];
  DriveWorkspaces.choose(null);
  DriveControls.setDisabled(el('openGoogleDriveFileBtn'),true);
  el('driveChooserConnect').disabled=false;
  void DriveWorkspaces.renderDeviceList(context);
  const search = el('googleDriveFileSearch');
  if (search) search.value = '';
  el('googleDriveFileModal')?.classList.add('show');
  if(options.switcher && !hasUsableGoogleDriveToken()){
    el('googleDriveFileStatus').textContent='Connect to open personal or shared Drive files. Browsing does not upload your planner.';
    return true;
  }
  await refreshGoogleDriveFileChooser();
  if(options.fileId && context===uiState.googleDriveChooserContext){
    const found=uiState.googleDriveFiles.find(f=>f.id===options.fileId);
    try{
      const file=found || await driveFileInfo(options.fileId);
      if(context!==uiState.googleDriveChooserContext)return false;
      if(found){DriveWorkspaces.choose(file);renderGoogleDriveFileList();listSelectedDriveFile();}
      else selectAuthorizedDriveFile(file);
      el('googleDriveFileStatus').textContent='Selected '+file.name+'. Check access before opening.';
    }catch(error){
      if(context===uiState.googleDriveChooserContext)el('googleDriveFileStatus').textContent=error.message;
    }
  }
  return true;
}

function closeGoogleDriveFileChooser({ returnToWelcome = true } = {}) {
  el('pickerBrowserKey').value='';
  el('googleDriveFileModal')?.classList.remove('show');
  const context = uiState.googleDriveChooserContext;
  uiState.googleDriveChooserContext = null;
  if (returnToWelcome && context?.fromWelcome && !uiState.appReady) openWelcomeSecurityModal();
}

function resetDriveHistory() {
  uiState.undoStack = [];
  uiState.redoStack = [];
  uiState.undoHistoryLabels = [];
  uiState.redoHistoryLabels = [];
}

async function loadGoogleDriveFileById(file, options = {}) {
  if (uiState.driveOpening || uiState.sharedDriveMergePending) return false;
  uiState.driveOpening = true;
  const previousKey = currentSessionEncryptionKey();
  const previousId = googleDriveConfig().fileId;
  clearTimeout(uiState.pageSettingsPersistTimer);
  try {
    const check=options.direct && !options.fromWelcome ? DriveWorkspaces.activeGuard() : ()=>{
      if(uiState.pageLocked||uiState.visibilityMode)throw Error('Unlock the planner before switching.');
    };
    return await openDriveDocument(file, options, check,uiState.googleDriveChooserContext);
  }
  catch (error) {
    if (googleDriveConfig().fileId === previousId && currentSessionEncryptionKey() !== previousKey && !uiState.pageLocked) setSessionEncryptionKey(previousKey);
    throw error;
  }
  finally {
    uiState.driveOpening = false;
    if (uiState.autosaveDirtySince && !uiState.pageLocked) scheduleLinkedAutoSave('pending-save');
  }
}

async function openDriveDocument(file, options, check, chooser) {
  if (!file?.id) throw new Error('Choose a Google Drive save first.');
  if (uiState.googleDriveBusy || uiState.autosaveInProgress) throw new Error('Wait for the current save to finish.');
  await ensureGoogleDriveToken(true);
  if(options.recentAccount && options.recentAccount!==(await SharedDriveCollaborationV64.fetchCurrentDriveUser(false)).permissionId)throw Error('Reconnect the Google account used to open this file.');
  file = await driveFileInfo(file.id);
  if (typeof file.capabilities?.canEdit !== 'boolean') throw new Error('Cannot confirm Drive access.');
  updateGoogleDriveStatus(`Downloading encrypted save from Google Drive: ${file.name || 'selected save'}...`);
  const response = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?supportsAllDrives=true&alt=media`, { method: 'GET' });
  assertImportByteLengthWithinLimits(file.size, `Google Drive save ${file.name || ''}`.trim(), IMPORT_LIMITS.saveBytes);
  const text = await readResponseTextWithinLimits(response, `Google Drive save ${file.name || ''}`.trim(), IMPORT_LIMITS.saveBytes);
  if(chooser&&uiState.googleDriveChooserContext!==chooser)return false;
  check();
  const viewerHandled = await SharedDriveCollaborationV64.tryOpenEncryptedViewerPayload(text, file);
  if (viewerHandled) {
    closeGoogleDriveFileChooser({ returnToWelcome: false });
    return true;
  }
  closeGoogleDriveFileChooser({ returnToWelcome: false });
  if (!options.direct) {
    await importStateFromText(text, `Google Drive save ${file.name || ''}`.trim());
    return true;
  }
  check();
  const staged=await DriveWorkspaces.stage(text,'Google Drive save',file.id);
  const {secret}=staged;
  if(options.fromWelcome)await DriveWorkspaces.preserveStartup();
  else await DriveWorkspaces.preserve(check);
  let recovery;
  try {
    recovery=await DriveRecovery.prepare(file.id,secret);
  } catch {
    throw Error('Local changes could not be combined safely. Use My classrooms → Download recovery and open that backup with its original password. Your pending edits remain on this device.');
  }
  if(recovery)await DriveRecovery.guardAccount(file.id);
  else if(!uiState.googleDriveUser)await SharedDriveCollaborationV64.fetchCurrentDriveUser(false);
  const latest = await driveFileInfo(file.id);
  if(typeof latest.capabilities?.canEdit!=='boolean'||(recovery&&!latest.capabilities.canEdit))throw Error('Cannot confirm access to this file and any pending edits. Check your Drive permissions.');
  if (!latest.md5Checksum || file.md5Checksum !== latest.md5Checksum) throw new Error('The classroom changed while opening. Open it again.');
  file = latest;
  if (!options.fromWelcome && uiState.pageLocked) throw new Error('Unlock the planner before switching.');
  if (uiState.googleDriveBusy) throw new Error('Wait for the current save to finish.');
  if(options.recentAccount && options.recentAccount!==uiState.googleDriveUser?.permissionId)throw Error('Drive account changed. Reopen the file.');
  const team=ClassPrivacy.isTeamFile(file,staged.parsed);
  const parsed=team?ClassPrivacy.teamOnly(staged.parsed):staged.parsed;
  await DriveWorkspaces.activate(secret,check,{file,team,fromWelcome:options.fromWelcome});
  importStateCore(JSON.stringify({...parsed,pageSettings:DriveWorkspaces.settings(parsed)}));
  SharedDriveCollaborationV64.applyDriveCapabilities(file.capabilities || null);
  updateGoogleDriveSettings({
    preferredStorage: 'googleDrive',
    googleDriveFileId: file.id,
    googleDriveFileName: file.name || '',
    googleDriveLastSavedAt: file.modifiedTime || pageSettings().googleDriveLastSavedAt || '',
    googleDriveFileVersion: String(file.version || ''),
    googleDriveHeadRevisionId: String(file.headRevisionId || ''),
    googleDriveRemoteMd5: String(file.md5Checksum || '')
  }, {persist:false});
  clearSaveFallbackWarning();
  updateGoogleDriveStatus(`Loaded ${driveFileGroup(file)} · ${file.name} · ${driveFileAccess(file)}`);
  setLiveStatusMessage(`Google Drive save loaded: ${file.name}.`);
  updateSaveSetupDismissed(true);
  updateSaveHealthPanel();
  SharedDriveCollaborationV64.captureBaseDocument(parsed, file.id);
  uiState.linkedSaveLastSignature = currentSaveSignature();
  completeAutosaveCycle();
  DriveRecovery.stop();
  if(recovery) {
    DriveRecovery.restore(file.id,recovery);
    setLiveStatusMessage('Local edits recovered. Drive will compare both versions before saving.');
  } else await DriveRecovery.store(file.id,text);
  DrivePollingV66.join(file, options.live ?? DriveWorkspaces.liveDefault(file));
  DriveWorkspaces.remember();
  ClassroomHome.visit(file.id,true);
  await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
  if (!options.fromWelcome) Classroom.enter();
  if (options.fromWelcome) {
    if (typeof StartupRecoveryV45 !== 'undefined') StartupRecoveryV45.completeExternalLoad();
    safeStorageSet('localStorage', WELCOME_SETUP_STORAGE_KEY, 'true');
    uiState.appReady = true;
    uiState.linkedSaveLastSignature = currentSaveSignature();
    closeWelcomeSecurityModal();
  }
  clearTimeout(uiState.pageSettingsPersistTimer);
  if (uiState.appReady && !uiState.pageLocked && SharedDriveCollaborationV64.matchesLocalBase()) {
    if (!await writeLocalBrowserSave({ reason: 'google-drive-load', announce: false, skipDurablePrompt: true })) setSaveFallbackWarning('Classroom opened, but the browser recovery copy could not be written.');
  }
  return true;
}

async function openSelectedGoogleDriveFile() {
  const context = uiState.googleDriveChooserContext || {};
  const file = (uiState.googleDriveFiles || []).find(item => item.id === uiState.googleDriveSelectedFileId);
  if (!file) return false;
  const button = el('openGoogleDriveFileBtn');
  if (button) DriveControls.setDisabled(button,true);
  try {
    return await loadGoogleDriveFileById(file, { ...context, live: el('driveLiveOpen').checked });
  } catch (err) {
    updateGoogleDriveStatus(`Google Drive load failed: ${err.message}`);
    setLiveStatusMessage(`Google Drive load failed: ${err.message}`);
    if (context.fromWelcome) {
      closeGoogleDriveFileChooser({ returnToWelcome: false });
      openWelcomeSecurityModal();
      showWelcomeSecurityError(err.message === 'Encrypted load canceled.'
        ? 'Google Drive loading was canceled. Choose Open from Google Drive to try again, or open another backup.'
        : `Could not load the selected Google Drive save: ${err.message}`);
    } else {
      const status = el('googleDriveFileStatus');
      if (status) status.textContent = `Could not load the selected file: ${err.message}`;
    }
    if (err.message !== 'Encrypted load canceled.') {
      WorkflowRecoveryV62.reportFailure({
        operation: 'Load Google Drive Save',
        source: file.name || file.id,
        error: err,
        dataChanged: false,
        snapshotCreated: false,
        remedy: 'Reconnect Google Drive, confirm access to the file, and enter the matching encryption password. A canceled password prompt is not treated as data loss.',
        retry: () => loadGoogleDriveFileById(file, { ...context, live: el('driveLiveOpen').checked })
      });
    }
    return false;
  } finally {
    if (button && el('googleDriveFileModal')?.classList.contains('show')) DriveControls.setDisabled(button,false);
  }
}


async function loadFromGoogleDriveFile(options = {}) {
  if (options.fileId) {
    const file = options.file || { id: options.fileId, name: options.fileName || 'Google Drive save' };
    try { return await loadGoogleDriveFileById(file, options); }
    catch (err) {
      updateGoogleDriveStatus(`Google Drive load failed: ${err.message}`);
      setLiveStatusMessage(`Google Drive load failed: ${err.message}`);
      if (err.message !== 'Encrypted load canceled.') {
        WorkflowRecoveryV62.reportFailure({
          operation: 'Load Linked Google Drive Save',
          source: file.name || file.id,
          error: err,
          dataChanged: false,
          snapshotCreated: false,
          remedy: 'Reconnect Google Drive, verify the linked file still exists, and retry with the matching encryption password.',
          retry: () => loadGoogleDriveFileById(file, options)
        });
      }
      return false;
    }
  }
  if (options.skipConfirm || options.fromWelcome) return openGoogleDriveFileChooser(options);
  showInAppConfirm('Connect to Google Drive and choose which encrypted save to load. The app will not automatically select the newest file.', () => {
    void openGoogleDriveFileChooser(options);
  }, {
    title: 'Choose a Google Drive Save',
    confirmText: 'Connect and Choose File',
    cancelText: 'Cancel'
  });
  return true;
}

function forgetGoogleDriveLink() {
  if(DriveWorkspaces.isShared()){
    setLiveStatusMessage('Switch to your personal planner before disconnecting Drive.');
    return false;
  }
  uiState.pickerBrowserKey='';
  DriveWorkspaces.reset();
  DriveRecovery.stop();
  DrivePollingV66.leave();
  SharedDriveCollaborationV64.applyDriveCapabilities(null);
  uiState.driveLocalBase = null;
  uiState.sharedDriveMergePending = null;
  uiState.sharedDriveBaseDocument = null;
  uiState.sharedDriveBaseFileId = '';
  const tokenToRevoke = uiState.googleDriveAccessToken;
  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try { window.google.accounts.oauth2.revoke(tokenToRevoke, () => {}); }
    catch (err) {   }
  }
  uiState.googleDriveAccessToken = '';
  uiState.googleDriveTokenExpiresAt = 0;
  uiState.googleDriveTokenClient = null;
  clearGoogleDriveTokenSession();
  safeStorageRemove('sessionStorage', GOOGLE_DRIVE_USER_SESSION_KEY);
  uiState.googleDriveUser = null;
  SharedDriveCollaborationV64.applyInterfacePolicy(null, '');
  updateGoogleDriveSettings({
    preferredStorage: pageSettings().preferredStorage === 'googleDrive' ? 'browser' : pageSettings().preferredStorage,
    googleDriveFolderId: '',
    googleDriveFileId: '',
    googleDriveFileName: '',
    googleDriveFileVersion: '',
    googleDriveHeadRevisionId: '',
    googleDriveRemoteMd5: '',
    googleDriveLastSavedAt: ''
  });
  clearSaveFallbackWarning();
  updateGoogleDriveStatus('Google Drive disconnected. Existing Drive files were not deleted.');
  setLiveStatusMessage('Google Drive link forgotten. Existing Drive files were not deleted.');
  void writeLocalBrowserSave({ reason: 'settings', announce: false });
}

