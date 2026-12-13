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
      fields: 'nextPageToken,files(id,name,modifiedTime,createdTime,size,mimeType,parents,appProperties,webViewLink,version,md5Checksum,headRevisionId,ownedByMe,capabilities(canEdit,canShare,canTrash,canRename,canCopy),permissionIds)',
      spaces: 'drive',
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
    try {
      readSchemaCompatibility({
        dataSchemaVersion: file.appProperties?.dataSchemaVersion,
        minimumReaderSchemaVersion: file.appProperties?.minimumReaderSchemaVersion
      }, `Google Drive file ${file.name || file.id}`);
      found.set(file.id, file);
    } catch (error) {
       
    }
  });
  return Array.from(found.values()).sort((a, b) => String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || '')));
}

function renderGoogleDriveFileList() {
  const list = el('googleDriveFileList');
  const search = String(el('googleDriveFileSearch')?.value || '').trim().toLowerCase();
  const files = (uiState.googleDriveFiles || []).filter(file => !search || String(file.name || '').toLowerCase().includes(search));
  if (!list) return;
  list.innerHTML = '';
  if (!files.length) {
    const empty = document.createElement('div');
    empty.className = 'google-drive-file-empty';
    empty.textContent = (uiState.googleDriveFiles || []).length
      ? 'No available save matches this search.'
      : 'No schema-compatible encrypted Classroom Seating Planner saves were found. Connecting succeeded, but there is nothing this reader can safely open under the current Drive permission.';
    list.appendChild(empty);
    el('openGoogleDriveFileBtn').disabled = true;
    return;
  }
  files.forEach(file => {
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
    details.append(name, meta);
    const badge = document.createElement('span');
    badge.className = 'google-drive-file-badge';
    badge.textContent = file.appProperties?.kind === 'current-save' ? 'Current save' : 'Planner JSON';
    radio.addEventListener('change', () => {
      uiState.googleDriveSelectedFileId = file.id;
      renderGoogleDriveFileList();
      el('openGoogleDriveFileBtn').disabled = false;
    });
    row.append(radio, details, badge);
    list.appendChild(row);
  });
  el('openGoogleDriveFileBtn').disabled = !uiState.googleDriveSelectedFileId || !files.some(file => file.id === uiState.googleDriveSelectedFileId);
}

async function refreshGoogleDriveFileChooser() {
  const status = el('googleDriveFileStatus');
  const refresh = el('refreshGoogleDriveFilesBtn');
  const open = el('openGoogleDriveFileBtn');
  if (refresh) refresh.disabled = true;
  if (open) open.disabled = true;
  if (status) status.textContent = 'Connecting to Google Drive and listing available encrypted saves…';
  try {
    uiState.googleDriveFiles = await listGoogleDriveSaveFiles();
    const previous = uiState.googleDriveSelectedFileId;
    if (!uiState.googleDriveFiles.some(file => file.id === previous)) uiState.googleDriveSelectedFileId = uiState.googleDriveFiles[0]?.id || '';
    if (status) status.textContent = uiState.googleDriveFiles.length
      ? `${uiState.googleDriveFiles.length} available app-created save${uiState.googleDriveFiles.length === 1 ? '' : 's'} found. Choose the file to open.`
      : 'Google Drive connected successfully, but no app-created encrypted saves are available to this app.';
    updateGoogleDriveStatus('Connected to Google Drive. Choose an available save to load.');
    renderGoogleDriveFileList();
  } catch (err) {
    uiState.googleDriveFiles = [];
    uiState.googleDriveSelectedFileId = '';
    if (status) status.textContent = `Could not list Google Drive saves: ${err.message}`;
    renderGoogleDriveFileList();
  } finally {
    if (refresh) refresh.disabled = false;
  }
}

async function openGoogleDriveFileChooser(options = {}) {
  uiState.googleDriveChooserContext = { direct: !!options.direct, fromWelcome: !!options.fromWelcome };
  uiState.googleDriveSelectedFileId = '';
  const search = el('googleDriveFileSearch');
  if (search) search.value = '';
  el('googleDriveFileModal')?.classList.add('show');
  await refreshGoogleDriveFileChooser();
  return true;
}

function closeGoogleDriveFileChooser({ returnToWelcome = true } = {}) {
  el('googleDriveFileModal')?.classList.remove('show');
  const context = uiState.googleDriveChooserContext;
  uiState.googleDriveChooserContext = null;
  if (returnToWelcome && context?.fromWelcome && !uiState.appReady) openWelcomeSecurityModal();
}

async function loadGoogleDriveFileById(file, options = {}) {
  if (!file?.id) throw new Error('Choose a Google Drive save first.');
  if (!file.version || !file.modifiedTime || !file.headRevisionId) {
    try {
      const metadataResponse = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?fields=id,name,modifiedTime,size,mimeType,webViewLink,version,md5Checksum,headRevisionId,capabilities(canEdit,canShare,canCopy),permissionIds`, { method: 'GET' });
      file = { ...file, ...(await metadataResponse.json()) };
    } catch (_) {   }
  }
  updateGoogleDriveStatus(`Downloading encrypted save from Google Drive: ${file.name || 'selected save'}...`);
  const response = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`, { method: 'GET' });
  assertImportByteLengthWithinLimits(file.size, `Google Drive save ${file.name || ''}`.trim(), IMPORT_LIMITS.saveBytes);
  const text = await readResponseTextWithinLimits(response, `Google Drive save ${file.name || ''}`.trim(), IMPORT_LIMITS.saveBytes);
  const viewerHandled = await SharedDriveCollaborationV64.tryOpenEncryptedViewerPayload(text, file);
  if (viewerHandled) {
    SharedDriveCollaborationV64.applyDriveCapabilities(file.capabilities || null);
    return true;
  }
  if (options.fromWelcome) {
    closeGoogleDriveFileChooser({ returnToWelcome: false });
    closeWelcomeSecurityModal();
  }
  let loadedDriveDocument = null;
  if (options.direct) loadedDriveDocument = await importStateDirectFromText(text, `Google Drive save ${file.name || ''}`.trim());
  else await importStateFromText(text, `Google Drive save ${file.name || ''}`.trim());
  SharedDriveCollaborationV64.applyDriveCapabilities(file.capabilities || null);
  await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
  updateGoogleDriveSettings({
    preferredStorage: 'googleDrive',
    googleDriveFileId: file.id,
    googleDriveFileName: file.name || '',
    googleDriveLastSavedAt: file.modifiedTime || pageSettings().googleDriveLastSavedAt || '',
    googleDriveFileVersion: String(file.version || ''),
    googleDriveHeadRevisionId: String(file.headRevisionId || ''),
    googleDriveRemoteMd5: String(file.md5Checksum || '')
  });
  clearSaveFallbackWarning();
  updateGoogleDriveStatus(options.direct ? `Loaded Google Drive save: ${file.name || 'selected save'}.` : `Restore options opened for Google Drive save: ${file.name || 'selected save'}.`);
  setLiveStatusMessage(options.direct ? `Google Drive save loaded: ${file.name || 'selected save'}.` : 'Google Drive save downloaded. Choose what to restore.');
  updateSaveSetupDismissed(true);
  updateSaveHealthPanel();
  if (loadedDriveDocument) SharedDriveCollaborationV64.captureBaseDocument(loadedDriveDocument, file.id);
  else SharedDriveCollaborationV64.captureBaseFromCurrent(file.id);
  if (options.fromWelcome && options.direct) {
    if (typeof StartupRecoveryV45 !== 'undefined') StartupRecoveryV45.completeExternalLoad();
    safeStorageSet('localStorage', WELCOME_SETUP_STORAGE_KEY, 'true');
    uiState.appReady = true;
    uiState.linkedSaveLastSignature = currentSaveSignature();
    await ensureAppSnapshotsLoaded({ force: true });
    await writeLocalBrowserSave({ reason: 'google-drive-load', announce: false, skipDurablePrompt: true });
  }
  return true;
}

async function openSelectedGoogleDriveFile() {
  const context = uiState.googleDriveChooserContext || {};
  const file = (uiState.googleDriveFiles || []).find(item => item.id === uiState.googleDriveSelectedFileId);
  if (!file) return false;
  const button = el('openGoogleDriveFileBtn');
  if (button) button.disabled = true;
  try {
    return await loadGoogleDriveFileById(file, context);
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
        retry: () => loadGoogleDriveFileById(file, context)
      });
    }
    return false;
  } finally {
    if (button && el('googleDriveFileModal')?.classList.contains('show')) button.disabled = false;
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
    googleDriveLastSavedAt: ''
  });
  clearSaveFallbackWarning();
  updateGoogleDriveStatus('Google Drive disconnected. Existing Drive files were not deleted.');
  setLiveStatusMessage('Google Drive link forgotten. Existing Drive files were not deleted.');
  void writeLocalBrowserSave({ reason: 'settings', announce: false });
}

