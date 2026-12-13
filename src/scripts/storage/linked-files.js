async function writeLinkedSaveFile(options = {}) {
  if (!autosaveRequestStillCurrent(options)) return false;
  if (!CrossTabCoordinator.canWrite({ announce: options.announce !== false })) return false;
  const reason = options.reason || 'manual';
  const announce = options.announce !== false;
  if (pageSettings().preferredStorage === 'googleDrive' && googleDriveConfigured()) return writeGoogleDriveSaveFile(options);
  if (!uiState.linkedSaveHandle) {
    if (reason === 'auto') return writeLocalBrowserSave({ reason: 'auto', announce: false, autosaveGeneration: options.autosaveGeneration });
    const proceed = await offerEncryptionBeforeFirstSave();
    if (!proceed) return false;
    if (!linkedSaveApiSupported()) return writeLocalBrowserSave({ reason: 'manual', announce: true });
    const picked = await chooseLinkedSaveFile();
    if (!picked) return writeLocalBrowserSave({ reason: 'manual', announce: true });
  }
  if (uiState.linkedSaveBusy) {
    uiState.linkedSavePending = true;
    return false;
  }
  uiState.linkedSaveBusy = true;
  let preparedSave = null;
  document.body.classList.add('linked-save-busy');
  updateSaveHealthPanel('Saving linked file...');
  try {
    const allowed = await ensureLinkedSavePermission(uiState.linkedSaveHandle, 'readwrite');
    if (!allowed) throw new Error('Permission to write this linked file was not granted.');
    if (!options.forceOverwrite && await ModernizationSuite.linkedFileConflict(uiState.linkedSaveHandle)) {
      uiState.linkedSaveBusy = false;
      document.body.classList.remove('linked-save-busy');
      return ModernizationSuite.saveConflict('The linked save file changed outside this tab after it was opened. Review or preserve both versions before replacing it.', {
        overwrite: () => writeLinkedSaveFile({ ...options, forceOverwrite: true, announce: true }),
        copy: async () => { await forgetLinkedSaveFile(); await chooseLinkedSaveFile(); },
        cancel: () => setLiveStatusMessage('Linked-file save canceled. The external version was not overwritten.')
      });
    }
    preparedSave = await prepareExportPayload('all');
    if (!autosaveRequestStillCurrent(options)) return false;
    const writable = await uiState.linkedSaveHandle.createWritable();
    await writable.write(new Blob([preparedSave.payload], { type: 'application/json' }));
    await writable.close();
    if (!autosaveRequestStillCurrent(options)) return false;
    commitPreparedSave(preparedSave);
    try { uiState.linkedFileLastModified = Number((await uiState.linkedSaveHandle.getFile()).lastModified || Date.now()); }
    catch (err) { uiState.linkedFileLastModified = Date.now(); }
    const now = new Date().toISOString();
    uiState.linkedSaveFileName = uiState.linkedSaveHandle.name || uiState.linkedSaveFileName || 'Linked save file';
    uiState.linkedSaveLastSignature = currentSaveSignature();
    completeAutosaveCycle();
    uiState.linkedSaveStatus = reason === 'auto' ? 'Auto-saved to linked file.' : 'Saved to linked file.';
    clearSaveFallbackWarning();
    updateSaveMeta({ linkedFileName: uiState.linkedSaveFileName, linkedLastSavedAt: now });
    if (announce) setLiveStatusMessage(reason === 'auto' ? 'Auto-saved to linked file.' : `Saved to linked file: ${uiState.linkedSaveFileName}.`);
    updateSaveSetupDismissed(true);
    updateSaveHealthPanel();
    return true;
  } catch (err) {
    uiState.linkedSaveStatus = `Linked save failed: ${err.message}`;
    const fallbackMessage = `Linked save failed: ${err.message}. Saved an encrypted browser fallback for now. The warning will clear after the next successful linked-file save.`;
    await writeLocalBrowserSave({ reason: 'linked-file-fallback', announce: false, preserveFallbackWarning: true, preparedSave, autosaveGeneration: options.autosaveGeneration });
    setSaveFallbackWarning(fallbackMessage);
    if (announce || reason !== 'auto') setLiveStatusMessage(fallbackMessage);
    updateSaveHealthPanel();
    return false;
  } finally {
    uiState.linkedSaveBusy = false;
    document.body.classList.remove('linked-save-busy');
    if (uiState.linkedSavePending) {
      uiState.linkedSavePending = false;
      scheduleLinkedAutoSave('pending-save');
    }
  }
}

async function loadFromLinkedSaveFile() {
  let handle = uiState.linkedSaveHandle;
  if (!handle) handle = await chooseLinkedLoadFile();
  if (!handle) return false;
  const load = async () => {
    try {
      const allowed = await ensureLinkedSavePermission(handle, 'read');
      if (!allowed) throw new Error('Permission to read this linked file was not granted.');
      const file = await handle.getFile();
      const text = await readTextFileWithinLimits(file, 'linked save file', IMPORT_LIMITS.saveBytes);
      await importStateFromText(text, 'linked save file');
      await setLinkedSaveHandle(handle);
      uiState.linkedSaveStatus = `Restore options opened for ${handle.name || 'linked save file'}.`;
      updateSaveMeta({ linkedFileName: handle.name || '' });
      updateSaveSetupDismissed(true);
      updateSaveHealthPanel();
      setLiveStatusMessage(`Review restore options for ${handle.name || 'selected file'}.`);
      return true;
    } catch (err) {
      setLiveStatusMessage(`Could not load linked file: ${err.message}`);
      uiState.linkedSaveStatus = `Linked load failed: ${err.message}`;
      updateSaveHealthPanel();
      return false;
    }
  };
  showInAppConfirm('Load from the linked save file? You will choose whether to restore everything or only selected parts of the file.', () => { load(); }, {
    title: 'Load Linked File?',
    confirmText: 'Review Restore Options',
    cancelText: 'Cancel'
  });
  return true;
}

