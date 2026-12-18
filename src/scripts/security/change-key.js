  async function applySettingsEncryptionKeyChange() {
    const input = el('settingsEncryptionKey');
    const identity=DriveWorkspaces.currentId();
    const allowed=()=>!DriveWorkspaces.isShared()&&!uiState.driveOpening&&!uiState.pageLocked&&!uiState.visibilityMode&&
      !uiState.loggingOut&&identity===DriveWorkspaces.currentId();
    if (!allowed()) {
      if(input)input.value='';
      setLiveStatusMessage('Return to your personal planner before changing its password.');
      return;
    }
    const newKey = String(input?.value || '');
    if (!newKey) { setLiveStatusMessage('Enter a new encryption password before updating the session key.'); input?.focus(); return; }
    const strength = passwordStrengthDetails(newKey);
    updatePasswordStrengthDisplay('settingsEncryptionKey', 'settingsPasswordStrength');
    if (!strength.acceptable) { setLiveStatusMessage(PASSWORD_GUIDANCE); input?.focus(); return; }
    const oldKey = currentSessionEncryptionKey();
    const reencryptSnapshots = !!el('settingsReencryptAllSnapshots')?.checked;
    showInAppConfirm('Update the active encryption password? The current browser save and snapshot index will be re-encrypted with the new password. Older downloaded saves/backups still require the old password used when they were created.', async () => {
      let converted = 0;
      let skipped = 0;
      const preparedSnapshots = [];
      try {
        await ensureAppSnapshotsLoaded({ force: true });
        if (reencryptSnapshots && oldKey) {
          for (const snap of appSnapshots()) {
            try {
              const plain = await snapshotDataForRestore(snap.data);
              preparedSnapshots.push({ snap, plain });
            } catch (err) { skipped++; preparedSnapshots.push({ snap, plain: null }); }
          }
        }
        if(!allowed()||oldKey!==currentSessionEncryptionKey())throw Error('The planner changed. Reopen Settings before changing your password.');
        setSessionEncryptionKey(newKey);
        if (reencryptSnapshots && preparedSnapshots.length) {
          const next = [];
          for (const item of preparedSnapshots) {
            if (item.plain) { next.push({ ...item.snap, data: await snapshotDataForStorage(item.plain), signature: hashString(item.plain) }); converted++; }
            else next.push(item.snap);
          }
          uiState.appSnapshotsCache = next.map(normalizeAppSnapshotRecord).filter(Boolean).slice(0, snapshotRetentionStorageLimit());
          uiState.appSnapshotsLoaded = true;
        }
        if (input) input.value = '';
        updatePasswordStrengthDisplay('settingsEncryptionKey', 'settingsPasswordStrength');
        await persistAppSnapshotsIndexEncrypted();
        await writeLocalBrowserSave({ reason: 'encryption-key-updated', announce: false });
        setLiveStatusMessage(`Session encryption password updated. Current browser save and snapshot index use the new password${reencryptSnapshots ? `; ${converted} snapshot(s) re-encrypted${skipped ? `, ${skipped} skipped` : ''}` : ''}. Older downloaded files still need their original password.`);
        updateSaveHealthPanel();
        updateSecurityStatusPanel();
      } catch (err) {
        setLiveStatusMessage(err.message || 'Could not update encryption password.');
      }
    }, { title:'Update Encryption Password?', confirmText:'Update Password', cancelText:'Cancel' });
  }
