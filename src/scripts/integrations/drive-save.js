async function findGoogleDriveAppFolder() {
  const cfg = googleDriveConfig();
  if (cfg.folderId) return cfg.folderId;
  const q = [
    "mimeType = 'application/vnd.google-apps.folder'",
    'trashed = false',
        `name = '${escapeDriveQueryString(cfg.folderName)}'`,
        `appProperties has { key='app' and value='${GOOGLE_DRIVE_APP_PROPERTY}' }`
  ].join(' and ');
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive&pageSize=10`;
  const response = await googleDriveFetch(url, { method: 'GET' });
  const data = await response.json();
  const found = Array.isArray(data.files) && data.files[0];
  if (found?.id) {
    updateGoogleDriveSettings({ googleDriveFolderId: found.id });
    return found.id;
  }
  return '';
}

async function createGoogleDriveAppFolder() {
  const cfg = googleDriveConfig();
  const metadata = {
    name: cfg.folderName,
    mimeType: 'application/vnd.google-apps.folder',
    appProperties: { app: GOOGLE_DRIVE_APP_PROPERTY, kind: 'save-folder' }
  };
  const response = await googleDriveFetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata)
  });
  const created = await response.json();
  updateGoogleDriveSettings({ googleDriveFolderId: created.id || '', googleDriveFolderName: created.name || cfg.folderName });
  return created.id;
}

async function ensureGoogleDriveAppFolder() {
  return await findGoogleDriveAppFolder() || await createGoogleDriveAppFolder();
}

function googleDriveMultipartBody(metadata, content, contentType = 'application/json') {
  const boundary = `seating_chart_boundary_${secureRandomToken(18)}`;
  const body = [
        `--${boundary}`,
        'Content-Type: application/json; charset=UTF-8',
        '',
        JSON.stringify(metadata),
        `--${boundary}`,
        `Content-Type: ${contentType}; charset=UTF-8`,
        '',
        content,
        `--${boundary}--`,
        ''
  ].join('\r\n');
  return { boundary, body };
}

function googleDriveCurrentSaveFileName() {
  const classPart = String(activeClassRecord()?.name || 'all-classes').replace(/[^a-z0-9._ -]+/gi, '-').replace(/\s+/g, '-').slice(0, 50) || 'all-classes';
  return `seating-chart-${classPart}-current-encrypted.json`;
}

async function uploadGoogleDriveCurrentSave(payload, folderId) {
  const cfg = googleDriveConfig();
  const fileName = cfg.fileName || googleDriveCurrentSaveFileName();
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    appProperties: {
      app: GOOGLE_DRIVE_APP_PROPERTY,
      kind: 'current-save',
      encrypted: 'true',
      appVersion: APP_REVISION,
      dataSchemaVersion: String(DATA_SCHEMA_VERSION),
      minimumReaderSchemaVersion: String(MIN_SUPPORTED_DATA_SCHEMA_VERSION)
    }
  };
  if (!cfg.fileId && folderId) metadata.parents = [folderId];
  const { boundary, body } = googleDriveMultipartBody(metadata, payload, 'application/json');
  const isUpdate = !!cfg.fileId;
  const url = isUpdate
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(cfg.fileId)}?uploadType=multipart&fields=id,name,modifiedTime,webViewLink,version,md5Checksum,headRevisionId,capabilities(canEdit,canShare)`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,webViewLink,version,md5Checksum,headRevisionId,capabilities(canEdit,canShare)';
  const response = await googleDriveFetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body
  });
  return response.json();
}

async function connectGoogleDriveFromUi() {
  try {
    syncGoogleDriveInputsToSettings(document.activeElement?.id?.startsWith('saveOption') ? 'saveOptions' : 'settings');
    await ensureGoogleDriveToken(true, true);
    const folderId = await ensureGoogleDriveAppFolder();
    updateGoogleDriveSettings({ preferredStorage: 'googleDrive', googleDriveFolderId: folderId });
    updateSaveSetupDismissed(true);
    updateGoogleDriveStatus('Connected to Google Drive. Folder is ready for encrypted saves.');
    clearSaveFallbackWarning();
    setLiveStatusMessage('Google Drive connected. Encrypted saves can now use Drive storage.');
    await writeLocalBrowserSave({ reason: 'settings', announce: false });
    return true;
  } catch (err) {
    updateGoogleDriveStatus(`Google Drive connection failed: ${err.message}`);
    setLiveStatusMessage(`Google Drive connection failed: ${err.message}`);
    WorkflowRecoveryV62.reportFailure({
      operation: 'Connect Google Drive',
      source: 'Google Drive OAuth and application folder',
      error: err,
      dataChanged: false,
      snapshotCreated: false,
      remedy: 'Confirm the deployment client ID, pop-up permissions, network access, and Google account authorization, then retry.',
      retry: () => connectGoogleDriveFromUi()
    });
    return false;
  }
}

async function writeGoogleDriveSaveFile(options = {}) {
  if (!CrossTabCoordinator.canWrite({ announce: options.announce !== false })) return false;
  const reason = options.reason || 'manual';
  const announce = options.announce !== false;
  let preparedSave = null;
  try {
    if (!autosaveRequestStillCurrent(options)) return false;
    if (uiState.googleDriveBusy) return false;
    syncGoogleDriveInputsToSettings(document.activeElement?.id?.startsWith('saveOption') ? 'saveOptions' : 'settings');
    if (!googleDriveConfigured()) throw new Error('Google Drive is not configured for this build.');
    if (!currentSessionEncryptionKey()) throw new Error('A session encryption password is required before saving to Google Drive.');
    if (reason === 'auto' && !hasUsableGoogleDriveToken()) {
      const fallbackMessage = 'Google Drive auto-save needs a fresh sign-in token. Saved an encrypted browser fallback until Google Drive saves successfully again.';
      updateGoogleDriveStatus('Google Drive auto-save is pending. Use Save to Google Drive or Load from Google Drive to refresh access.');
      setSaveFallbackWarning(fallbackMessage);
      await writeLocalBrowserSave({ reason: 'google-drive-fallback', announce: false, preserveFallbackWarning: true, autosaveGeneration: options.autosaveGeneration });
      return false;
    }
    uiState.googleDriveBusy = true;
    updateGoogleDriveStatus('Saving encrypted copy to Google Drive...');
    const folderId = await ensureGoogleDriveAppFolder();
    const cfg = googleDriveConfig();
    SharedDriveCollaborationV64.assertCanWriteCurrentDriveFile();
    if (!options.forceOverwrite && cfg.fileId && pageSettings().googleDriveConflictPolicy !== 'overwrite') {
      const conflict = await ModernizationSuite.googleDriveConflict(cfg.fileId, cfg);
      if (conflict) {
        let remoteInspection = null;
        try {
          remoteInspection = await SharedDriveCollaborationV64.inspectRemoteDriveChange(cfg.fileId);
        } catch (_) {
          remoteInspection = null;
        }
        if (remoteInspection?.metadataOnly) {
          updateGoogleDriveSettings({
            googleDriveLastSavedAt: conflict.modifiedTime || cfg.lastSavedAt || '',
            googleDriveFileVersion: String(conflict.version || cfg.fileVersion || ''),
            googleDriveHeadRevisionId: String(conflict.headRevisionId || cfg.headRevisionId || ''),
            googleDriveRemoteMd5: String(conflict.md5Checksum || cfg.remoteMd5 || '')
          }, { persist: false });
          SharedDriveCollaborationV64.captureBaseDocument(remoteInspection.remote, cfg.fileId);
          updateGoogleDriveStatus('Google Drive revision metadata changed, but the classroom content did not. Continuing the save without a false conflict.');
        } else {
          uiState.googleDriveBusy = false;
          if (pageSettings().googleDriveConflictPolicy === 'copy') {
            updateGoogleDriveSettings({ googleDriveFileId: '', googleDriveFileName: '' }, { persist: false });
          } else {
            return ModernizationSuite.saveConflict(`The Google Drive copy changed after this tab's last confirmed save. ${conflict.reasons?.join(' ') || `Remote modified time: ${new Date(conflict.modifiedTime).toLocaleString()}.`}`, {
              overwrite: () => writeGoogleDriveSaveFile({ ...options, forceOverwrite: true, announce: true }),
              copy: () => { updateGoogleDriveSettings({ googleDriveFileId: '', googleDriveFileName: '' }, { persist: false }); return writeGoogleDriveSaveFile({ ...options, forceOverwrite: true, announce: true }); },
              merge: () => SharedDriveCollaborationV64.mergeRemoteDriveChanges(options),
              cancel: () => setLiveStatusMessage('Google Drive save canceled. The newer remote copy was preserved.')
            });
          }
        }
      }
    }
    preparedSave = await prepareExportPayload('all');
    if (!autosaveRequestStillCurrent(options)) return false;
    const saved = await uploadGoogleDriveCurrentSave(preparedSave.payload, folderId);
    if (!autosaveRequestStillCurrent(options)) return false;
    commitPreparedSave(preparedSave);
    const now = saved.modifiedTime || new Date().toISOString();
    updateGoogleDriveSettings({
      preferredStorage: 'googleDrive',
      googleDriveFolderId: folderId,
      googleDriveFileId: saved.id || pageSettings().googleDriveFileId || '',
      googleDriveFileName: saved.name || googleDriveCurrentSaveFileName(),
      googleDriveLastSavedAt: now,
      googleDriveFileVersion: String(saved.version || ''),
      googleDriveHeadRevisionId: String(saved.headRevisionId || ''),
      googleDriveRemoteMd5: String(saved.md5Checksum || '')
    });
    uiState.googleDriveLastSyncAt = now;
    uiState.linkedSaveLastSignature = currentSaveSignature();
    completeAutosaveCycle();
    updateSaveMeta({ googleDriveLastSavedAt: now, lastBackupAt: now, localSaveActive: true });
    clearSaveFallbackWarning();
    updateGoogleDriveStatus(`Saved encrypted copy to Google Drive: ${saved.name || 'current save'}.`);
    if (announce) setLiveStatusMessage(`Saved encrypted copy to Google Drive: ${saved.name || 'current save'}.`);
    updateSaveSetupDismissed(true);
    updateSaveHealthPanel();
    await writeLocalBrowserSave({ reason: 'google-drive-mirror', announce: false, preparedSave, autosaveGeneration: options.autosaveGeneration });
    SharedDriveCollaborationV64.captureBaseDocument(preparedSave.document, saved.id || pageSettings().googleDriveFileId || '');
    SharedDriveCollaborationV64.applyDriveCapabilities(saved.capabilities || uiState.googleDriveCapabilities);
    await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
    return true;
  } catch (err) {
    if (!autosaveRequestStillCurrent(options)) return false;
    const fallbackMessage = `Google Drive save failed: ${err.message}. Saved an encrypted browser fallback for now. The warning will clear after the next successful Google Drive save.`;
    updateGoogleDriveStatus(`Google Drive save failed: ${err.message}`);
    await writeLocalBrowserSave({ reason: 'google-drive-fallback', announce: false, preserveFallbackWarning: true, preparedSave, autosaveGeneration: options.autosaveGeneration });
    setSaveFallbackWarning(fallbackMessage);
    if (announce || reason !== 'auto') {
      setLiveStatusMessage(fallbackMessage);
      WorkflowRecoveryV62.reportFailure({
        operation: 'Save to Google Drive',
        source: googleDriveCurrentSaveFileName(),
        error: err,
        dataChanged: false,
        snapshotCreated: false,
        remedy: 'The browser fallback remains available. Reconnect Google Drive, review any remote conflict, and retry the save.',
        retry: () => writeGoogleDriveSaveFile({ ...options, announce: true })
      });
    }
    updateSaveHealthPanel();
    return false;
  } finally {
    uiState.googleDriveBusy = false;
  }
}

