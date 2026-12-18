  async function recordBackupVerification(payload, label = 'Backup') {
    try {
      let text = String(payload || '');
      let encrypted = false;
      const outer = JSON.parse(text);
      if (outer?.encrypted) {
        encrypted = true;
        assertSupportedEncryptedEnvelope(outer, label);
        const key = ['all','current'].includes(outer.payloadKind) ? DriveWorkspaces.fileKey() : currentSessionEncryptionKey();
        if (!key) throw new Error('The backup is encrypted, but the current session password is unavailable for verification.');
        text = await decryptTextEnvelope(outer, key);
      }
      const document = JSON.parse(text);
      if (encrypted) assertEnvelopePayloadCompatibility(outer, document, label);
      validateImportDocument(document, label);
      let classes = [];
      if (document.format === SAVE_DOCUMENT_FORMAT) {
        assertSupportedSaveDocument(document, label);
        classes = document.classes;
      } else if (document.format === COMPONENT_EXPORT_FORMAT) {
        assertSupportedComponentExport(document, label);
        classes = [classFromCurrentComponentExport(document)];
      } else if (document.format === SAFE_SHARE_FORMAT) {
        assertSupportedPayloadMetadata(document, label, SAFE_SHARE_FORMAT);
        if (!document.class || typeof document.class !== 'object' || Array.isArray(document.class)) throw unsupportedFormatError(label, 'The safe-share class record is missing.');
        classes = [document.class];
      } else {
        throw unsupportedFormatError(label, 'Expected a current save, component export, or safe-share export.');
      }
      const integrity = await verifyBackupManifest(document, label);
      const students = classes.reduce((sum, cls) => sum + (cls.students?.length || 0), 0);
      const snapshots = document.format === SAVE_DOCUMENT_FORMAT ? (document.appSnapshots || []).length : 0;
      uiState.lastBackupVerification = {
        label,
        verifiedAt: new Date().toISOString(),
        encrypted,
        classes: classes.length,
        students,
        snapshots,
        dataSchemaVersion: document.dataSchemaVersion,
        hash: integrity.contentHash,
        manifestVerified: true
      };
      if (el('backupVerificationBody')) el('backupVerificationBody').textContent = `${label}
Verified: ${new Date(uiState.lastBackupVerification.verifiedAt).toLocaleString()}
Encrypted payload: ${encrypted ? 'yes' : 'no'}
Classes: ${classes.length}
Students: ${students}
Snapshots: ${snapshots}
Data schema: ${uiState.lastBackupVerification.dataSchemaVersion}
SHA-256: ${uiState.lastBackupVerification.hash}
Manifest: verified

The schema-compatible payload parsed successfully${encrypted ? ' and decrypted with the active session password' : ''}.`;
      el('backupVerificationModal')?.classList.add('show');
      return uiState.lastBackupVerification;
    } catch (err) {
      if (el('backupVerificationBody')) el('backupVerificationBody').textContent = `Verification failed: ${err.message}`;
      el('backupVerificationModal')?.classList.add('show');
      return null;
    }
  }

  function saveConflict(message, callbacks = {}) {
    uiState.pendingSaveConflict = callbacks;
    if (el('saveConflictMessage')) el('saveConflictMessage').textContent = message;
    const mergeButton = el('saveConflictMergeBtn');
    if (mergeButton) mergeButton.hidden = typeof callbacks.merge !== 'function';
    el('saveConflictModal')?.classList.add('show');
    return false;
  }

  async function linkedFileConflict(handle) {
    if (!handle || !uiState.linkedFileLastModified) return false;
    try { const file=await handle.getFile(); return Number(file.lastModified||0)>Number(uiState.linkedFileLastModified||0)+1000; }
    catch (err) { return false; }
  }

  async function googleDriveConflict(fileId, baseline = {}) {
    if (!fileId || !hasUsableGoogleDriveToken()) return null;
    const known = typeof baseline === 'string' ? { lastSavedAt: baseline } : (baseline || {});
    try {
      const response = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,modifiedTime,size,version,md5Checksum,headRevisionId`, { method:'GET' }, false);
      const meta = await response.json();
      // Presence heartbeats change Drive metadata without changing the encrypted bytes.
      if (known.remoteMd5 && known.remoteMd5 === meta.md5Checksum) return null;
      const reasons = [];
      if (known.fileVersion && meta.version && String(meta.version) !== String(known.fileVersion)) reasons.push(`Remote version changed from ${known.fileVersion} to ${meta.version}.`);
      if (known.headRevisionId && meta.headRevisionId && String(meta.headRevisionId) !== String(known.headRevisionId)) reasons.push('The remote head revision changed.');
      if (known.remoteMd5 && meta.md5Checksum && String(meta.md5Checksum) !== String(known.remoteMd5)) reasons.push('The remote content checksum changed.');
      if (known.lastSavedAt && Date.parse(meta.modifiedTime || '') > Date.parse(known.lastSavedAt || '') + 1000) reasons.push(`Remote modified time is ${new Date(meta.modifiedTime).toLocaleString()}.`);
      return reasons.length ? { ...meta, reasons } : null;
    } catch (err) {
      return {
        id: fileId,
        unverified: true,
        reasons: [`The remote Drive file could not be verified before saving: ${err?.message || 'unknown metadata error'}.`]
      };
    }
  }
