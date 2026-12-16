function updateSaveSetupDismissed(value) {
  safeStorageSet('localStorage', SAVE_SETUP_STORAGE_KEY, value ? 'true' : 'false');
}

function openSaveSetupModal() {
  const reminder = el('saveReminderToggle');
  reminder.checked = saveReminderEnabled();
  reminder.onchange = () => setSaveReminder(reminder.checked);
  updatePageSettingsForm();
  updateGoogleDriveStatus();
  renderSaveHealthPanel();
  const modal = el('saveSetupModal');
  if (!modal) return;
  const status = el('saveSetupStatus');
  if (status) status.textContent = linkedSaveApiSupported()
    ? 'Choose exactly what to download or restore. Student data downloads encrypt automatically when an encryption key is available.'
    : 'Linked file saving is not available in this browser. Use downloads/uploads from this panel instead.';
  modal.classList.add('show');
}

function closeSaveSetupModal(dismiss = false) {
  el('saveSetupModal')?.classList.remove('show');
  if (dismiss) updateSaveSetupDismissed(true);
}

function renderSaveHealthPanel(statusOverride = '') {
  updateSaveHealthPanel(statusOverride);
}

function updateSaveHealthPanel(statusOverride = '') {
  const meta = saveMeta();
  const linked = !!uiState.linkedSaveHandle;
  const googleDrivePreferred = pageSettings().preferredStorage === 'googleDrive' && googleDriveConfigured();
  const googleDriveConnected = googleDriveStorageConnected();
  const supported = linkedSaveApiSupported();
  const localActive = !!meta.localSaveActive || !!safeStorageGet('localStorage', STORAGE_KEY);
  const methodNode = el('saveHealthMethod');
  const fileNode = el('saveHealthFile');
  const linkedNode = el('saveHealthLastLinked');
  const backupNode = el('saveHealthLastBackup');
  const encryptionNode = el('saveHealthEncryption');
  const statusNode = el('saveHealthLinkedStatus');
  const googleNode = el('saveHealthGoogleDriveStatus');
  if (methodNode) {
    const cls = googleDrivePreferred ? (googleDriveConnected ? 'good' : 'warn') : linked ? 'good' : supported ? 'warn' : 'bad';
    const text = googleDrivePreferred ? (googleDriveConnected ? 'Google Drive' : 'Google Drive needs sign-in') : linked ? 'Linked file' : localActive ? 'Browser local autosave' : supported ? 'No linked file yet' : 'Browser local autosave';
    methodNode.innerHTML = `<span class="save-method-badge ${cls}">${escapeHtml(text)}</span>`;
  }
  if (fileNode) fileNode.textContent = googleDrivePreferred ? (pageSettings().googleDriveFileName || pageSettings().googleDriveFolderName || 'Google Drive app folder') : linked ? (uiState.linkedSaveFileName || meta.linkedFileName || 'Linked save file') : 'Browser local save is active by default.';
  if (linkedNode) linkedNode.textContent = googleDrivePreferred ? formatSaveDate(pageSettings().googleDriveLastSavedAt || meta.googleDriveLastSavedAt) : linked ? formatSaveDate(meta.linkedLastSavedAt) : formatSaveDate(meta.localLastSavedAt);
  if (backupNode) backupNode.textContent = formatSaveDate(meta.lastBackupAt || meta.lastPackageAt);
  if (encryptionNode) encryptionNode.textContent = currentSessionEncryptionKey()
    ? 'Full-save encryption ready. Local saves, linked saves, downloads, snapshots, settings, roster data, notes, groups, zones, and room data will be encrypted.'
    : safeStorageGet('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY) || safeStorageGet('sessionStorage', VISIBILITY_WRAPPED_KEY_SESSION_KEY)
          ? 'Encryption key is wrapped while locked/presentation mode is active. Unlock or exit presentation mode to restore it.'
          : hasSensitiveStudentNotes()
            ? 'Private or Substitute notes exist. Set the session encryption password before saving or downloading.'
            : 'Encryption password is not set. Secure save/export is blocked until a session password is active.';
  if (googleNode) googleNode.textContent = googleDriveConnected ? (uiState.googleDriveStatus || `Connected folder: ${pageSettings().googleDriveFolderName || APP_CONFIG.googleDriveFolderName}.`) : googleDriveConfigured() ? (uiState.googleDriveStatus || 'Not connected. Use Connect Google Drive to authorize encrypted Drive storage.') : 'Google Drive is not configured for this build.';
  if (statusNode) statusNode.textContent = statusOverride || (googleDrivePreferred ? (uiState.googleDriveStatus || 'Google Drive is selected.') : uiState.linkedSaveStatus) || (linked ? 'Ready.' : 'Browser local autosave is active. Choose a save file for safer long-term storage.');
  const auto = el('settingAutoSaveMinutes');
  if (auto && String(auto.value) !== String(pageSettings().autoSaveMinutes || 0)) auto.value = pageSettings().autoSaveMinutes || 0;
  const inline = el('inlineSaveStatus');
  if (inline) {
    const hasDurableSave = googleDrivePreferred || linked || !!meta.linkedFileName;
    const last = googleDrivePreferred
      ? (pageSettings().googleDriveLastSavedAt || meta.googleDriveLastSavedAt || '')
      : hasDurableSave
            ? (meta.linkedLastSavedAt || '')
            : (meta.localLastSavedAt || '');
    inline.hidden = false;
    inline.classList.toggle('durable', !!hasDurableSave);
    inline.classList.toggle('browser-only', !hasDurableSave && !!localActive);
    inline.classList.toggle('needs-attention', !hasDurableSave && !localActive);
    if (googleDrivePreferred && !googleDriveConnected) {
      inline.textContent = 'Reconnect Drive';
      inline.title = 'Sign in to resume Drive saves. Select to review save options.';
    } else if (hasDurableSave) {
      inline.textContent = last ? `Saved • ${formatSaveDate(last)}` : `Save ready`;
      inline.title = googleDrivePreferred
        ? `Saved to Google Drive. Folder: ${pageSettings().googleDriveFolderName || 'Classroom Seating Planner Saves'}. Select to review save options.`
        : `Linked save file: ${uiState.linkedSaveFileName || meta.linkedFileName || 'selected'}. Select to review save options.`;
    } else if (localActive) {
      inline.textContent = last ? `Browser autosave • ${formatSaveDate(last)}` : 'Browser autosave';
      inline.title = 'Saved in this browser only. Select to choose a linked file, Google Drive, or a downloadable backup.';
    } else {
      inline.textContent = 'Not saved';
      inline.title = 'No completed save was found. Select to review save options.';
    }
  }
  const menuStatus = el('saveMenuStatus');
  if (menuStatus) menuStatus.textContent = googleDrivePreferred && !googleDriveConnected ? 'Connect Google Drive to resume Drive saves.' : googleDrivePreferred ? `Using: Google Drive • ${pageSettings().googleDriveFileName || pageSettings().googleDriveFolderName || 'configured'} • Last save: ${formatSaveDate(pageSettings().googleDriveLastSavedAt || meta.googleDriveLastSavedAt)}` : linked ? `Using: ${uiState.linkedSaveFileName || meta.linkedFileName || 'Linked save file'} • Last save: ${formatSaveDate(meta.linkedLastSavedAt)}` : `Browser local autosave active • Last save: ${formatSaveDate(meta.localLastSavedAt)}`;
  updateLocalSaveBanner();
  updateSecurityStatusPanel();
}

function storageEnvelopeEncrypted(storageKey) {
  try {
    const parsed = JSON.parse(safeStorageGet('localStorage', storageKey) || 'null');
    return !!(parsed && ((parsed.encrypted && parsed.encryption && parsed.encryption.ciphertext) || (parsed.indexedDb && parsed.encrypted)));
  } catch (err) {
    return false;
  }
}

function setSecurityStatus(id, ok, goodText, badText, warn = false) {
  const node = el(id);
  if (!node) return;
  node.textContent = ok ? goodText : badText;
  node.classList.toggle('good', !!ok && !warn);
  node.classList.toggle('warn', !!warn || !ok);
  node.classList.toggle('bad', !ok && !warn);
}

function updateSecurityStatusPanelCore() {
  const activeKey = !!currentSessionEncryptionKey();
  const wrappedKey = !!(safeStorageGet('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY) || safeStorageGet('sessionStorage', VISIBILITY_WRAPPED_KEY_SESSION_KEY));
  const saveEncrypted = storageEnvelopeEncrypted(STORAGE_KEY);
  const snapshotRaw = safeStorageGet('localStorage', LOCAL_AUTOSAVE_SNAPSHOT_KEY);
  const snapshotsEncrypted = !snapshotRaw || snapshotRaw === '[]' || snapshotIndexStorageIsEncrypted();
  const settingsProtected = !!settingsAccessRequirement();
  setSecurityStatus('securityStatusActiveKey', activeKey, 'Present', wrappedKey ? 'Wrapped while locked/presentation mode' : 'Missing', wrappedKey);
  setSecurityStatus('securityStatusStorageEncrypted', saveEncrypted && snapshotsEncrypted, 'Encrypted', saveEncrypted ? 'Snapshot index not encrypted' : 'Local save missing/not encrypted', saveEncrypted && !snapshotsEncrypted);
  setSecurityStatus('securityStatusSettingsProtected', settingsProtected, 'Protected', 'Not protected');
  setSecurityStatus('securityStatusLockPin', !!getLockCredential(), 'Set', 'Not set');
  setSecurityStatus('securityStatusEyePin', !!getVisibilityCredential(), 'Set', 'Not set');
}

function updateLocalSaveBanner() {
  const banner = el('localSaveBanner');
  if (!banner) return;
  const warning = String(uiState.saveFallbackWarning || '').trim();
  if (!warning) uiState.dismissedSaveFallbackWarning = '';
  const dismissed = warning && uiState.dismissedSaveFallbackWarning === warning;
  const show = !document.body.classList.contains('print-preview-active') && !!warning && !dismissed;
  document.body.classList.toggle('local-save-warning-visible', show);
  banner.classList.toggle('fallback-warning', !!warning);
  banner.hidden = !show;
  const textNode = el('localSaveBannerText');
  if (textNode) textNode.textContent = warning || 'The latest save could not be completed.';
}

