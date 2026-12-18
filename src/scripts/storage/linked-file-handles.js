function appIsEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch (err) {
    return true;
  }
}

function linkedSaveApiSupported() {
  return !appIsEmbeddedFrame() && typeof window.showSaveFilePicker === 'function' && typeof window.showOpenFilePicker === 'function' && typeof window.indexedDB !== 'undefined';
}

function isFilePickerBlockedError(err) {
  const message = String(err?.message || err || '').toLowerCase();
  return message.includes('cross origin') || message.includes('iframe') || message.includes('sub frame') || message.includes('file picker');
}

function openUploadClassesFileFallback(reason = '') {
  const input = el('importJson');
  if (!input) {
    setLiveStatusMessage('Upload Classes File is not available. Use Download Backup, then reopen this page and upload the file manually.');
    return false;
  }
  if (reason) setLiveStatusMessage(reason);
  input.click();
  return true;
}

function saveMeta() {
  try {
    const parsed = JSON.parse(safeStorageGet('localStorage', SAVE_META_STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    return {};
  }
}

function updateSaveMeta(updates = {}) {
  const next = { ...saveMeta(), ...updates };
  safeStorageSet('localStorage', SAVE_META_STORAGE_KEY, JSON.stringify(next));
  return next;
}

function formatSaveDate(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

function openLinkedSaveDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('This browser does not support linked save file storage.')); return; }
    const request = indexedDB.open(LINKED_SAVE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(LINKED_SAVE_STORE_NAME)) db.createObjectStore(LINKED_SAVE_STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open linked save storage.'));
  });
}

async function linkedSaveDbGet(key) {
  const db = await openLinkedSaveDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LINKED_SAVE_STORE_NAME, 'readonly');
    const req = tx.objectStore(LINKED_SAVE_STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Could not read linked save handle.'));
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Could not read linked save handle.')); };
  });
}

async function linkedSaveDbSet(key, value) {
  const db = await openLinkedSaveDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LINKED_SAVE_STORE_NAME, 'readwrite');
    tx.objectStore(LINKED_SAVE_STORE_NAME).put(value, key);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Could not store linked save handle.')); };
  });
}

async function linkedSaveDbDelete(key) {
  const db = await openLinkedSaveDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LINKED_SAVE_STORE_NAME, 'readwrite');
    tx.objectStore(LINKED_SAVE_STORE_NAME).delete(key);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Could not remove linked save handle.')); };
  });
}

async function loadLinkedSaveHandleFromStorage() {
  uiState.linkedSaveSupported = linkedSaveApiSupported();
  if (!uiState.linkedSaveSupported) {
    uiState.linkedSaveStatus = appIsEmbeddedFrame()
      ? 'Linked files are blocked in embedded pages. Use Upload Classes File and Download Backup instead.'
      : 'Linked files are not supported in this browser. Use backup downloads instead.';
    return null;
  }
  try {
    const handle = await linkedSaveDbGet(LINKED_SAVE_HANDLE_KEY);
    if (handle) {
      uiState.linkedSaveHandle = handle;
      uiState.linkedSaveFileName = handle.name || saveMeta().linkedFileName || 'Linked save file';
      uiState.linkedSaveStatus = 'Linked file remembered. Permission may be requested when saving.';
      updateSaveMeta({ linkedFileName: uiState.linkedSaveFileName });
    }
    return handle;
  } catch (err) {
    uiState.linkedSaveStatus = `Could not restore linked file: ${err.message}`;
    return null;
  }
}

async function setLinkedSaveHandle(handle) {
  uiState.linkedSaveHandle = handle || null;
  uiState.linkedSaveFileName = handle?.name || '';
  if (handle) {
    try { uiState.linkedFileLastModified = Number((await handle.getFile()).lastModified || 0); }
    catch (err) { uiState.linkedFileLastModified = 0; }
    try { await linkedSaveDbSet(LINKED_SAVE_HANDLE_KEY, handle); }
    catch (err) { setLiveStatusMessage(`Linked file selected, but this browser could not remember it: ${err.message}`); }
    updateSaveMeta({ linkedFileName: uiState.linkedSaveFileName });
  }
  updateSaveHealthPanel();
}

async function forgetLinkedSaveFile() {
  uiState.linkedSaveHandle = null;
  uiState.linkedSaveFileName = '';
  uiState.linkedSaveStatus = 'No linked file selected.';
  try { await linkedSaveDbDelete(LINKED_SAVE_HANDLE_KEY); } catch {   }
  updateSaveMeta({ linkedFileName: '', linkedLastSavedAt: '' });
  updateSaveHealthPanel();
  setLiveStatusMessage('Forgot the linked save file. Existing files were not deleted.');
}

async function ensureLinkedSavePermission(handle, mode = 'readwrite') {
  if (!handle) return false;
  const options = { mode };
  try {
    if (typeof handle.queryPermission === 'function') {
      const existing = await handle.queryPermission(options);
      if (existing === 'granted') return true;
    }
    if (typeof handle.requestPermission === 'function') {
      const requested = await handle.requestPermission(options);
      return requested === 'granted';
    }
  } catch (err) {
    return false;
  }
  return true;
}

function currentSaveSignature() {
  persistActiveClass();
  try {
    return hashString(JSON.stringify({
      classes: (state.classes || []).map(({updatedAt, ...data}) => data),
      collaborationAccess: state.collaborationAccess,
      activeClassId: state.activeClassId || '',
      roomTemplates: state.roomTemplates || [],
      pageSettings: mergePageSettings(uiState.pageSettings)
    }));
  } catch (err) {
    return String(Date.now());
  }
}

function linkedSavePickerOptions() {
  return {
    suggestedName: exportFilename('all', savePayloadWillEncrypt()),
    types: [{
      description: 'Seating Chart Classes JSON',
      accept: { 'application/json': ['.json'] }
    }]
  };
}

async function chooseLinkedSaveFile() {
  if(DriveWorkspaces.isShared()){
    setLiveStatusMessage('Switch to your personal planner before linking a file.');
    return null;
  }
  if (!linkedSaveApiSupported()) {
    showLinkedSaveUnsupported();
    return null;
  }
  try {
    const handle = await window.showSaveFilePicker(linkedSavePickerOptions());
    await setLinkedSaveHandle(handle);
    updateGoogleDriveSettings({ preferredStorage: 'linked' });
    await writeLinkedSaveFile({ reason: 'manual', announce: true });
    updateSaveSetupDismissed(true);
    return handle;
  } catch (err) {
    if (err && err.name === 'AbortError') return null;
    if (isFilePickerBlockedError(err)) {
      uiState.linkedSaveStatus = 'Linked save file picker is blocked in this embedded page.';
      updateSaveHealthPanel();
      showLinkedSaveUnsupported('The browser blocked direct linked-file saving because this page is embedded. Use Download Backup or open the HTML file directly in a full browser tab to use linked saving.');
      return null;
    }
    setLiveStatusMessage(`Could not choose linked save file: ${err.message}`);
    return null;
  }
}

async function chooseLinkedLoadFile() {
  if (!linkedSaveApiSupported()) {
    openUploadClassesFileFallback(appIsEmbeddedFrame()
      ? 'Linked file loading is blocked inside this embedded page. Choose your classes JSON file using the standard upload picker instead.'
      : 'Linked file loading is not supported in this browser. Choose your classes JSON file using Upload Classes File instead.');
    return null;
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{ description: 'Seating Chart Classes JSON', accept: { 'application/json': ['.json'] } }]
    });
    await setLinkedSaveHandle(handle);
    return handle;
  } catch (err) {
    if (err && err.name === 'AbortError') return null;
    if (isFilePickerBlockedError(err)) {
      uiState.linkedSaveStatus = 'Linked load file picker is blocked in this embedded page.';
      updateSaveHealthPanel();
      openUploadClassesFileFallback('The browser blocked direct linked-file loading because this page is embedded. Choose your classes JSON file using the standard upload picker instead.');
      return null;
    }
    setLiveStatusMessage(`Could not choose linked load file: ${err.message}`);
    return null;
  }
}

function showLinkedSaveUnsupported(message = '') {
  const detail = message || (appIsEmbeddedFrame()
    ? 'This embedded page cannot use direct linked-file saving. Use Download Backup and Upload Classes File, or open the HTML file directly in a full browser tab to use linked saving.'
    : 'This browser does not support direct linked-file saving. Use Download Backup or Download All Current Classes instead. Chrome, Edge, and many Chromebooks support linked save files when opened from a secure page.');
  showInAppConfirm(detail, () => exportAndDownload('all'), {
    title: 'Linked File Save Not Available',
    confirmText: 'Download All Current Classes',
    cancelText: 'Cancel'
  });
}


function openSettingsToEncryptionKey() {
  closeSaveSetupModal(false);
  requestOpenSettingsModal();
  setTimeout(() => {
    const enabled = el('settingsEncryptionEnabled');
    if (enabled) enabled.checked = true;
    uiState.encryptionEnabled = true;
    const input = el('settingsEncryptionKey');
    if (input) {
      input.focus();
      input.select?.();
    }
    setLiveStatusMessage('Create an encryption key before saving. Use a phrase you can remember, but others cannot guess. There is no recovery if it is lost.');
    updateSaveHealthPanel();
  }, 120);
}

function offerEncryptionBeforeFirstSave() {
  const hasKey = !!currentSessionEncryptionKey();
  const sensitiveNotes = hasSensitiveStudentNotes();
  const keyRequired = (uiState.encryptionEnabled || sensitiveNotes) && !hasKey;
  if (!keyRequired) return Promise.resolve(true);
  return new Promise(resolve => {
    const message = sensitiveNotes
      ? 'Private or Substitute notes exist, so Save Now needs an encryption key before those notes can be written to a linked file, browser local storage, or a downloaded backup. Set an encryption key, then press Save Now again.'
      : 'Encryption is enabled, but no usable encryption key is set. Set an encryption key, then press Save Now again.';
    showInAppConfirm(message, () => {
      openSettingsToEncryptionKey();
      resolve(false);
    }, {
      title: 'Encryption Key Needed',
      confirmText: 'Set Encryption Key',
      cancelText: 'Cancel Save',
      onCancel: () => resolve(false)
    });
  });
}


