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

function googleDriveCurrentSaveFileName(className = activeClassRecord()?.name) {
  const classPart = String(className || 'all-classes').replace(/[^a-z0-9._ -]+/gi, '-').replace(/\s+/g, '-').slice(0, 50) || 'all-classes';
  const email = String(uiState.googleDriveUser?.emailAddress || '').trim().replace(/[\\/\x00-\x1f]/g,'-');
  return `seating-chart-${email ? email+'-' : ''}${classPart}-current-encrypted.json`;
}

function driveCopyClasses(){
  const scope=el('driveCopyScope').value;
  if(scope==='current') return [activeClassRecord()];
  if(!SharedDriveCollaborationV64.currentUserCanEdit('classes')) return [];
  return state.classes.filter(cls=>!cls.archived && (scope==='all'||scope==='class:'+cls.id));
}

// Create a separate file without changing the personal planner or its save target.
async function createDriveClassCopy() {
  const button = el('createDriveClassCopy');
  const result = el('driveClassCopyResult');
  const password = el('driveClassPassword').value;
  const confirmation = el('driveClassConfirm').value;
  if (button.disabled) return;
  button.disabled = true;
  try {
    SharedDriveCollaborationV64.resetCopyInvite();
    const sourceId=googleDriveConfig().fileId;
    const generation=el('driveClassCopy').dataset.session;
    const sourceClass=state.activeClassId;
    const details=el('copyExtra').checked;
    const selection=()=>JSON.stringify(['driveCopyScope','copyNotes','copyExtra','copySchoolId','copySourceId'].map(id=>el(id).type==='checkbox'?el(id).checked:el(id).value));
    const requested=selection();
    if (!ClassPrivacy.mayCopy(details))
      throw new Error('This classroom does not allow copying.');
    if (Array.from(password).length < MIN_PASSWORD_LENGTH || password.length > 256 || password !== confirmation)
      throw new Error('Enter the same new password twice, at least ' + MIN_PASSWORD_LENGTH + ' characters long.');
    if ([currentSessionEncryptionKey(),DriveWorkspaces.fileKey()].includes(password)) throw new Error('Choose a separate password for the classroom copy.');
    const copy = JSON.parse(exportState('current', {commitIdentity:false}));
    const selected=driveCopyClasses();
    if (!selected.length) throw Error('Select a classroom you can share.');
    const signature=()=>hashString(stableJsonStringify(driveCopyClasses().map(({updatedAt,...data})=>data)));
    const original=signature();
    const label=selected.length===1 ? selected[0].name : 'all-classes';
    copy.classes=deepClone(selected);
    const scope=copy.classes.length===1?'current':'all';
    copy.exportScope=scope==='current'?'current-class':'all-classes';
    const mode=el('copyNotes').value;
    const secret=el('copyNotesPassword').value;
    if(mode==='seal' && secret!==el('copyNotesConfirm').value)throw Error('Private notes passwords do not match.');
    for(const cls of copy.classes) await ClassPrivacy.restrict(cls,mode,secret,password,details,{school:el('copySchoolId').checked,source:el('copySourceId').checked});
    copy.activeClassId=copy.classes[0].id;
    copy.collaborationAccess = normalizeCollaborationAccess(null);
    copy.saveIdentity = nextSaveIdentity(copy, {baseIdentity:{}, advanceRevision:true, commitIdentity:false});
    await ensureGoogleDriveToken(true);
    if(!uiState.googleDriveUser) await SharedDriveCollaborationV64.fetchCurrentDriveUser(false);
    const name = googleDriveCurrentSaveFileName(label).replace('-current-encrypted.json', '-team-' + new Date().toISOString().slice(0,16).replace(/[:T]/g,'-') + '.json');
    result.textContent = 'Creating a separate encrypted file…';
    const text = await addBackupManifest(JSON.stringify(ClassPrivacy.teamOnly(copy)), scope);
    const payload = await encryptTextWithSecret(text, password, scope);
    persistActiveClass();
    if(sourceId&&sourceId===uiState.sharedDriveBaseFileId){
      const latest=await driveFileInfo(sourceId);
      if(latest.capabilities?.canCopy!==true||latest.capabilities?.canEdit!==true||
         (googleDriveConfig().remoteMd5&&latest.md5Checksum!==googleDriveConfig().remoteMd5))
        throw Error('The Drive file or its permissions changed. Reopen and review before copying.');
    }
    if(!hasUsableGoogleDriveToken()||original!==signature()||sourceClass!==state.activeClassId||sourceId!==googleDriveConfig().fileId||!ClassPrivacy.mayCopy(details)||
       !el('drivePollingModal').classList.contains('show')||requested!==selection()||password!==el('driveClassPassword').value||
       password!==el('driveClassConfirm').value||secret!==el('copyNotesPassword').value)
      throw Error('The classroom, access or sharing choices changed. Review and retry.');
    // Use My Drive root to avoid inheriting a folder's existing sharing permissions.
    if (generation!==el('driveClassCopy').dataset.session) throw Error('Review the copy settings again.');
    const owner=uiState.googleDriveUser?.permissionId;
    const saved = await uploadGoogleDriveCurrentSave(payload, '', '', name);
    if (generation!==el('driveClassCopy').dataset.session || uiState.pageLocked || uiState.visibilityMode ||
        !el('drivePollingModal').classList.contains('show')) return;
    if (!saved?.id || saved.id===sourceId) throw Error('Drive did not confirm a separate file. Check My Drive before retrying.');
    el('driveClassPassword').value = el('driveClassConfirm').value = '';
    el('copyNotesPassword').value=el('copyNotesConfirm').value='';
    result.textContent = 'Created ' + (saved.name || name) + ' in My Drive. Your original stays open.';
    if (requested!==selection() || sourceId!==googleDriveConfig().fileId || sourceClass!==state.activeClassId) {
      result.textContent+=' The selection changed during upload. Check the saved copy before sharing.';
      return;
    }
    SharedDriveCollaborationV64.offerCopyInvite(saved,sourceId,owner);
  } catch (error) {
    result.textContent = error.message;
  } finally { DriveControls.setDisabled(button,false); }
}

// A browser may not expose the v3 ETag header. Use the same API version
// for the alternative JSON validator and its conditional media update.
function strongDriveTag(tag) {
  return typeof tag === 'string' && /^"[^"\s]+"$/.test(tag);
}

async function driveWriteRevision(latest) {
  if (strongDriveTag(latest.etag)) return {etag:latest.etag};
  const fields = 'id,version,headRevisionId,md5Checksum,etag,editable';
  const url = 'https://www.googleapis.com/drive/v2/files/' + encodeURIComponent(latest.id);
  const response = await googleDriveFetch(url + '?supportsAllDrives=true&fields=' + fields, {cache:'no-store'},false);
  const revision = await response.json();
  if (!latest.version || !latest.md5Checksum || revision.id !== latest.id ||
      String(revision.version) !== String(latest.version) || revision.md5Checksum !== latest.md5Checksum ||
      (latest.headRevisionId && revision.headRevisionId !== latest.headRevisionId)) {
    throw Error('The Drive revision changed or could not be matched. Reopen the latest file before saving.');
  }
  if (!strongDriveTag(revision.etag) || revision.editable !== true)
    throw Error('Drive did not confirm an editable revision. Check your editing access and reopen the file.');
  return {etag:revision.etag,mediaId:latest.id};
}

async function uploadGoogleDriveCurrentSave(payload, folderId, etag, newFileName = '', mediaId = '') {
  const cfg = newFileName ? {} : googleDriveConfig();
  if (mediaId) {
    if (cfg.fileId !== mediaId || !strongDriveTag(etag)) throw Error('Reopen the current Drive file before saving.');
    const fields = 'id,title,modifiedDate,version,md5Checksum,headRevisionId';
    const response = await googleDriveFetch('https://www.googleapis.com/upload/drive/v2/files/' + encodeURIComponent(mediaId) +
      '?supportsAllDrives=true&uploadType=media&fields=' + fields, {
        method:'PUT',headers:{'Content-Type':'application/json','If-Match':etag},body:payload
      },false);
    const saved = await response.json();
    if (saved.id !== mediaId) throw Error('Drive did not confirm the active file. Reopen it to check your changes.');
    return {...saved,name:saved.title || cfg.fileName,modifiedTime:saved.modifiedDate};
  }
  const fileName = newFileName || (cfg.fileId && cfg.fileName) || googleDriveCurrentSaveFileName();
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
  if (newFileName || DriveWorkspaces.isTeam()) metadata.appProperties.teamCopy='true';
  if (cfg.fileId) delete metadata.name;
  if (!cfg.fileId && folderId) metadata.parents = [folderId];
  const { boundary, body } = googleDriveMultipartBody(metadata, payload, 'application/json');
  const isUpdate = !!cfg.fileId;
  if(isUpdate && !strongDriveTag(etag))throw Error('Drive could not verify the revision. Your shared file was not overwritten. Download a backup and reopen the latest file.');
  const url = isUpdate
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(cfg.fileId)}?supportsAllDrives=true&uploadType=multipart&fields=id,name,modifiedTime,webViewLink,version,md5Checksum,headRevisionId,capabilities(canEdit,canShare)`
    : 'https://www.googleapis.com/upload/drive/v3/files?supportsAllDrives=true&uploadType=multipart&fields=id,name,modifiedTime,webViewLink,version,md5Checksum,headRevisionId,capabilities(canEdit,canShare)';
  const response = await googleDriveFetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}`, ...(isUpdate && etag ? { 'If-Match': etag } : {}) },
    body
  });
  return response.json();
}

async function connectGoogleDriveFromUi() {
  try {
    syncGoogleDriveInputsToSettings(document.activeElement?.id?.startsWith('saveOption') ? 'saveOptions' : 'settings');
    await ensureGoogleDriveToken(true, true);
    if (uiState.pageLocked || !hasUsableGoogleDriveToken()) return false;
    updateGoogleDriveSettings({ preferredStorage: 'googleDrive' });
    updateSaveSetupDismissed(true);
    updateGoogleDriveStatus('Connected. Saving the encrypted planner to Google Drive…');
    const saved = await writeGoogleDriveSaveFile({reason:'connect',announce:true});
    if (!saved && !uiState.pageLocked && !uiState.saveFallbackWarning) setLiveStatusMessage('Drive connected. Check save status before closing the planner.');
    return saved;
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
  if (uiState.visibilityMode || uiState.googleDriveBusy || uiState.driveOpening || uiState.sharedDriveMergePending) return false;
  let preparedSave = null, lease = null;
  const originalId = googleDriveConfig().fileId;
  if (originalId) DriveRecovery.status('Synchronizing…');
  try {
    if (!autosaveRequestStillCurrent(options)) return false;

    syncGoogleDriveInputsToSettings(document.activeElement?.id?.startsWith('saveOption') ? 'saveOptions' : 'settings');
    if (!googleDriveConfigured()) throw new Error('Google Drive is not configured for this build.');
    const shared=DriveWorkspaces.isShared() || DriveWorkspaces.isTeam();
    if (!DriveWorkspaces.fileKey()) throw new Error('A file password is required before saving to Google Drive.');
    const localTeam=!originalId && !uiState.sharedDriveBaseFileId && DriveWorkspaces.isTeam() && DriveWorkspaces.local(DriveWorkspaces.currentId());
    if(shared && !localTeam && (!originalId || originalId!==uiState.sharedDriveBaseFileId || !uiState.sharedDriveBaseDocument))
      throw Error('Open this shared file again to verify the save destination.');
    if (reason === 'auto' && !hasUsableGoogleDriveToken()) {
      const localSave = await writeLocalBrowserSave({ reason: 'google-drive-fallback', announce: false, preserveFallbackWarning: true, autosaveGeneration: options.autosaveGeneration });
      const fallbackMessage = localSave ? 'Google Drive needs a fresh sign-in. Your changes are saved in this browser. Reconnect and save to Drive.' : 'Google Drive sign-in expired and browser backup failed. Download a backup now.';
      updateGoogleDriveStatus('Google Drive auto-save is pending. Use Save to Google Drive or Load from Google Drive to refresh access.');
      setSaveFallbackWarning(fallbackMessage);
      return false;
    }
    uiState.googleDriveBusy = true;
    updateGoogleDriveStatus('Saving encrypted copy to Google Drive...');
    await ensureGoogleDriveToken(reason !== 'auto');
    const cfg = googleDriveConfig();
    if(!cfg.fileId&&!uiState.googleDriveUser)await SharedDriveCollaborationV64.fetchCurrentDriveUser(false);
    // An imported classroom can become a new Drive file. Keep it out of a
    // potentially shared personal save folder to avoid inherited permissions.
    const folderId = localTeam ? '' : cfg.fileId ? cfg.folderId : await ensureGoogleDriveAppFolder();
    let expected = options.expectedChecksum || cfg.remoteMd5;
    const guarded = shared || reason === 'connect' || options.profileSave || DrivePollingV66.isLive() || reason === 'auto' || pageSettings().googleDriveConflictPolicy !== 'overwrite';
    if (!guarded && !options.expectedChecksum) expected = '';
    SharedDriveCollaborationV64.assertCanWriteCurrentDriveFile();
    if (cfg.fileId) {
      await DriveRecovery.guardAccount(cfg.fileId);
      lease = await DriveRecovery.claim(cfg.fileId);
      if (cfg.fileId !== googleDriveConfig().fileId || uiState.pageLocked || !autosaveRequestStillCurrent(options)) return false;
    }
    if (!options.forceOverwrite && cfg.fileId && guarded) {
      const conflict = await ModernizationSuite.googleDriveConflict(cfg.fileId, cfg);
      if (conflict) {
        if (conflict.unverified) throw new Error(conflict.reasons.join(' '));
        let remoteInspection = null;
        try {
          remoteInspection = await SharedDriveCollaborationV64.inspectRemoteDriveChange(cfg.fileId);
        } catch (_) {
          remoteInspection = null;
        }
        if (remoteInspection?.metadataOnly) {
          SharedDriveCollaborationV64.acceptMetadataOnly(remoteInspection,cfg.fileId);
          updateGoogleDriveSettings({
            googleDriveLastSavedAt: conflict.modifiedTime || cfg.lastSavedAt || '',
            googleDriveFileVersion: String(conflict.version || cfg.fileVersion || ''),
            googleDriveHeadRevisionId: String(conflict.headRevisionId || cfg.headRevisionId || ''),
            googleDriveRemoteMd5: String(conflict.md5Checksum || cfg.remoteMd5 || '')
          }, { persist: false });
          expected = conflict.md5Checksum;
          updateGoogleDriveStatus('Google Drive revision metadata changed, but the classroom content did not. Continuing the save without a false conflict.');
        } else {
          await lease.release();
          lease = null;
          uiState.googleDriveBusy = false;
          if (options.profileSave) throw Error('The shared classroom changed. Review the latest edits before changing access.');
          if (options.reconcile && remoteInspection && uiState.sharedDriveBaseFileId===cfg.fileId) {
            DriveRecovery.status('Review changes');
            return await SharedDriveCollaborationV64.mergeRemoteDriveChanges({reason:'reconcile'});
          }
          if (reason === 'auto' && DrivePollingV66.isLive()) {
            const backedUp = await writeLocalBrowserSave({reason: 'google-drive-fallback', announce:false, skipDurablePrompt:true});
            setSaveFallbackWarning(backedUp ? 'Drive changed. Local edits are saved in this browser. Review and merge before saving to Drive.' : 'Drive changed and browser backup failed. Download a backup before merging.');
            void DrivePollingV66.checkNow({announce:false});
            return false;
          }
          if (!shared && !DrivePollingV66.isLive() && pageSettings().googleDriveConflictPolicy === 'copy') {
            updateGoogleDriveSettings({ googleDriveFileId: '', googleDriveFileName: '' }, { persist: false });
          } else {
            return ModernizationSuite.saveConflict(`The Google Drive copy changed after this tab's last confirmed save. ${conflict.reasons?.join(' ') || `Remote modified time: ${new Date(conflict.modifiedTime).toLocaleString()}.`}`, {
              overwrite: () => {
                if (googleDriveConfig().fileId !== cfg.fileId || uiState.pageLocked) return;
                // Overwrite applies to classroom changes only. Even on an
                // explicit overwrite, use the owner's verified global fields.
                if (shared && !DriveWorkspaces.isTeam()){
                  if (!remoteInspection?.remote || !conflict.md5Checksum)
                    return setLiveStatusMessage('Reopen the shared file to verify its settings before overwriting.');
                  Object.assign(uiState.sharedDriveBaseDocument,ClassPrivacy.globalFields(remoteInspection.remote));
                }
                return writeGoogleDriveSaveFile({ ...options, forceOverwrite: true, expectedChecksum: conflict.md5Checksum, announce: true });
              },
              copy: () => {
                if (googleDriveConfig().fileId !== cfg.fileId || uiState.pageLocked) return;
                if (shared) return DrivePollingV66.openCopy();
                updateGoogleDriveSettings({ googleDriveFileId: '', googleDriveFileName: '' }, { persist: false });
                return writeGoogleDriveSaveFile({ ...options, forceOverwrite: true, announce: true });
              },
              merge: () => SharedDriveCollaborationV64.mergeRemoteDriveChanges(options),
              cancel: () => setLiveStatusMessage('Google Drive save canceled. The newer remote copy was preserved.')
            });
          }
        }
      }
    }
    preparedSave = await prepareExportPayload('all');
    if (!autosaveRequestStillCurrent(options)) return false;
    const target = googleDriveConfig().fileId;
    if (shared && target!==originalId) throw Error('The shared save destination changed. Reopen the file.');
    let revision = {};
    if (target) {
      if (target !== cfg.fileId) throw new Error('The active file changed. Retry the save.');
      if (!await DriveRecovery.store(target,options.recoveryPayload || preparedSave.payload,true)) throw Error('Browser recovery unavailable. Download a backup before trying again.');
      DriveRecovery.status('Synchronizing…');
      const latest = await driveFileInfo(target);
      if(Number(String(latest.appProperties?.appVersion||'').split('.')[0])>Number(APP_REVISION.split('.')[0]))
        throw Error('Update the planner before saving over a newer Drive file. Your recovery copy is retained.');
      if (!lease.valid(latest)) throw Error('The Drive write reservation changed. Please retry.');
      if (!latest.capabilities?.canEdit) throw new Error('This file is view only.');
      if (expected && latest.md5Checksum !== expected) throw new Error('The classroom changed while saving. Review the newer edits first.');
      if (!expected && guarded && !options.forceOverwrite && !cfg.headRevisionId && !cfg.fileVersion && !cfg.lastSavedAt) throw new Error('Reopen this Drive file to verify its content.');
      revision = await driveWriteRevision(latest);
      if (!lease.valid(latest)) throw Error('The Drive write reservation expired. Please retry.');
    }
    if (!autosaveRequestStillCurrent(options) || uiState.pageLocked || target !== googleDriveConfig().fileId) return false;
    if (options.profileSave && (!SharedDriveCollaborationV64.currentUserCanEdit('invitations') ||
        !SharedDriveCollaborationV64.currentUserCanEdit('share') || uiState.visibilityMode))
      throw Error('Access changed while saving. Review sharing again.');
    if (options.beforeFirstShare && (target || !options.beforeFirstShare())) return false;
    const saved = await uploadGoogleDriveCurrentSave(preparedSave.payload, folderId, revision.etag, '', revision.mediaId);
    if (!saved?.id || (target && saved.id!==target)) throw Error('Drive did not confirm the file. Check your Drive saves before trying again.');
    if (!autosaveRequestStillCurrent(options) || uiState.pageLocked || target !== googleDriveConfig().fileId) return false;
    if (target) await DriveRecovery.verify(target,saved);
    if (uiState.pageLocked || target !== googleDriveConfig().fileId) return false;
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
    if (localTeam) DriveWorkspaces.linkTeam(saved.id);
    await DriveRecovery.store(saved.id,preparedSave.payload);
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
    if (!SharedDriveCollaborationV64.collaborationDocumentsEqual(preparedSave.document, JSON.parse(exportState('all', { workspace:true, commitIdentity:false })))) {
      uiState.driveLocalBase = preparedSave.document;
      uiState.linkedSaveLastSignature = '';
      scheduleLinkedAutoSave('pending-save');
    }
    if (!target) {
      DrivePollingV66.join({ id: saved.id, ownedByMe: true }, localTeam);
      if(localTeam)DriveWorkspaces.remember();
    }
    SharedDriveCollaborationV64.applyDriveCapabilities(saved.capabilities || uiState.googleDriveCapabilities);
    await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
    return true;
  } catch (err) {
    if (!autosaveRequestStillCurrent(options)) return false;
    if (err.driveStatus === 412) err = Error('Another edit changed the Drive revision. Reopen the latest file and review your changes.');
    updateGoogleDriveStatus(`Google Drive save failed: ${err.message}`);
    if (options.profileSave) {
      DriveRecovery.status('Check Drive access');
      throw err;
    }
    const backedUp = await writeLocalBrowserSave({ reason: 'google-drive-fallback', announce: false, preserveFallbackWarning: true, autosaveGeneration: options.autosaveGeneration });
    const fallbackMessage = `Google Drive save failed: ${err.message.replace(/[.]$/, '')}. ${backedUp ? 'Saved an encrypted browser backup.' : 'Browser backup also failed. Download a backup now.'}`;
    setSaveFallbackWarning(fallbackMessage);
    if (announce || reason !== 'auto') {
      setLiveStatusMessage(fallbackMessage);
      WorkflowRecoveryV62.reportFailure({
        operation: 'Save to Google Drive',
        source: 'Encrypted planner file',
        error: err,
        dataChanged: false,
        snapshotCreated: false,
        remedy: fallbackMessage,
        retry: () => writeGoogleDriveSaveFile({ ...options, announce: true })
      });
    }
    updateSaveHealthPanel();
    return false;
  } finally {
    if(lease) await lease.release();
    uiState.googleDriveBusy = false;
  }
}

