function normalizeAppSnapshotRecord(snapshot, index = 0) {
  const source = snapshot && typeof snapshot === 'object' ? snapshot : {};
  const rawData = typeof source.data === 'string' ? source.data : '';
  if (!rawData) return null;
  const record = {
    format: SNAPSHOT_RECORD_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    id: source.id || uid('snapshot'),
    name: String(source.name || `Snapshot ${index + 1}`).trim().slice(0, 60) || `Snapshot ${index + 1}`,
    createdAt: source.createdAt || new Date().toISOString(),
    automatic: !!source.automatic,
    reason: String(source.reason || ''),
    data: rawData
  };
  record.signature = source.signature || hashString(record.data);
  return record;
}

function snapshotIndexStorageIsEncrypted() {
  return supportedStoredPayloadIsEncrypted(
    safeStorageGet('localStorage', LOCAL_AUTOSAVE_SNAPSHOT_KEY),
    APP_SNAPSHOT_INDEX_KEY,
    'snapshot-index'
  );
}

function snapshotRetentionStorageLimit() {
  return clampNumber(pageSettings().snapshotRetention || 50, 5, 200);
}

async function ensureAppSnapshotsLoaded(options = {}) {
  if(DriveWorkspaces.isShared())return appSnapshots();
  const force = !!options.force;
  if (uiState.appSnapshotsLoaded && !force) return uiState.appSnapshotsCache || [];
  const raw = await BrowserDataStore.getSnapshotIndex();
  if (!raw) {
    uiState.appSnapshotsCache = [];
    uiState.appSnapshotsLoaded = true;
    return uiState.appSnapshotsCache;
  }
  try {
    const envelope = assertSupportedEncryptedEnvelope(JSON.parse(raw), 'snapshot index', 'snapshot-index');
    if (!currentSessionEncryptionKey()) {
      uiState.appSnapshotsCache = [];
      uiState.appSnapshotsLoaded = false;
      return [];
    }
    const plain = await decryptTextEnvelope(envelope, currentSessionEncryptionKey());
    const inner = assertSupportedSnapshotIndex(JSON.parse(plain), 'snapshot index');
    uiState.appSnapshotsCache = inner.snapshots.map(normalizeAppSnapshotRecord).filter(Boolean).slice(0, snapshotRetentionStorageLimit());
    uiState.appSnapshotsLoaded = true;
  } catch (err) {
    uiState.appSnapshotsCache = [];
    uiState.appSnapshotsLoaded = true;
    setLiveStatusMessage(`Snapshot index rejected: ${err.message || err}`);
  }
  return uiState.appSnapshotsCache || [];
}

function appSnapshots() {
  return Array.isArray(uiState.appSnapshotsCache) ? uiState.appSnapshotsCache.filter(item => item && item.id && item.data) : [];
}

async function persistAppSnapshotsIndexEncrypted() {
  // Shared file snapshots stay in this tab and never replace the personal index.
  if(DriveWorkspaces.isShared())return true;
  const token = ++uiState.snapshotIndexPersistToken;
  const items = (uiState.appSnapshotsCache || []).map(normalizeAppSnapshotRecord).filter(Boolean).slice(0, snapshotRetentionStorageLimit());
  const key = currentSessionEncryptionKey();
  if (!key) {
    if (!items.length) {
      await BrowserDataStore.removeSnapshotIndex();
    } else {
      setLiveStatusMessage('Snapshot index was updated in memory but cannot be written until the session encryption password is active.');
    }
    updateSecurityStatusPanel();
    return;
  }
  const plain = JSON.stringify({ format: SNAPSHOT_INDEX_FORMAT, app: APP_NAME, version: APP_REVISION, dataSchemaVersion: DATA_SCHEMA_VERSION, minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION, encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION, snapshots: items });
  const encrypted = await encryptTextWithSecret(plain, key, 'snapshot-index', { payloadKind: 'snapshot-index', snapshotIndexEncrypted: true });
  if (token === uiState.snapshotIndexPersistToken && !await BrowserDataStore.setSnapshotIndex(encrypted)) {
    setLiveStatusMessage('Snapshot index could not be stored in this browser. Check storage permissions or available space.');
    updateSecurityStatusPanel();
    return false;
  }
  updateSecurityStatusPanel();
  return true;
}


function openSnapshotModal() {
  const modal = el('snapshotModal');
  if (modal) modal.classList.add('show');
  void ensureAppSnapshotsLoaded().then(renderSnapshotList);
}

function closeSnapshotModal() {
  const modal = el('snapshotModal');
  if (modal) modal.classList.remove('show');
}

async function createAppSnapshotWithName(name, options = {}) {
  const snapshotName = String(name || '').trim() || `Snapshot ${new Date().toLocaleString()}`;
  const record = {
    format: SNAPSHOT_RECORD_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    id: uid(options.automatic ? 'autosnapshot' : 'snapshot'),
    name: snapshotName,
    createdAt: new Date().toISOString(),
    automatic: !!options.automatic,
    reason: options.reason || '',
    data: await snapshotDataForStorage(createHistorySnapshot())
  };
  await ensureAppSnapshotsLoaded();
  const items = appSnapshots();
  const signature = hashString(record.data);
  if (options.automatic && items[0]?.signature === signature) return null;
  record.signature = signature;
  items.unshift(record);
  saveAppSnapshots(items);
  if (!options.silent) {
    renderSnapshotList();
    setLiveStatusMessage(`Snapshot saved: ${snapshotName}.`);
  }
  return record;
}

async function saveClassSnapshot() {
  const name = String(el('snapshotNameInput')?.value || '').trim() || `Snapshot ${new Date().toLocaleString()}`;
  const record = await createAppSnapshotWithName(name);
  if (record && el('snapshotNameInput')) el('snapshotNameInput').value = '';
}

async function quickSnapshotAndOpenList() {
  const button = el('snapshotQuickBtn');
  if (button?.disabled) return;
  if (button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.title = 'Saving snapshot…';
  }
  try {
    const record = await createAppSnapshotWithName(`Snapshot ${new Date().toLocaleString()}`);
    openSnapshotModal();
    if (record) {
      button?.classList.add('snapshot-saved');
      setLiveStatusMessage(`Snapshot saved: ${record.name}.`);
      window.setTimeout(() => button?.classList.remove('snapshot-saved'), 900);
    }
  } catch (error) {
    setLiveStatusMessage(error?.message || 'Could not create the snapshot.');
  } finally {
    if (button) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.title = 'Take a full-app snapshot and open the snapshot list';
    }
  }
}

async function createAutoLockSnapshot(reason = 'Auto-lock') {
  const label = String(reason || 'Auto-lock').trim() || 'Auto-lock';
  return createAppSnapshotWithName(`${label} ${new Date().toLocaleString()}`, { silent: true, automatic: true, reason: 'auto-lock' });
}

async function createAutosaveSnapshot(reason = 'Auto-save') {
  return createAppSnapshotWithName(`${reason} ${new Date().toLocaleString()}`, { silent: true, automatic: true, reason: 'autosave' });
}

async function createBeforeRestoreSnapshot(targetName = '') {
  const cleanedTarget = String(targetName || 'snapshot').trim().slice(0, 48) || 'snapshot';
  const label = `Return point before restoring ${cleanedTarget} - ${new Date().toLocaleString()}`;
  return createAppSnapshotWithName(label, { silent: true, automatic: false, reason: 'before-restore' });
}


async function restoreClassSnapshot(snapshotId) {
  await ensureAppSnapshotsLoaded();
  const snap = appSnapshots().find(item => item.id === snapshotId);
  if (!snap) return;
  const warning = `Restore full app snapshot "${snap.name}"?

This will replace the current classes, settings, room templates, and active layout with the snapshot contents. Before the restore runs, the app will save a new return-point snapshot of your current work so you can roll forward again.`;
  showInAppConfirm(warning, async () => {
    try {
      const snapshotText = await snapshotDataForRestore(snap.data);
      const returnPoint = await createBeforeRestoreSnapshot(snap.name);
      pushUndoSnapshot('Before restoring snapshot');
      restoreHistorySnapshot(snapshotText);
      setLiveStatusMessage(`Restored snapshot: ${snap.name}. Return point saved${returnPoint ? `: ${returnPoint.name}` : ''}.`);
      closeSnapshotModal();
    } catch (err) {
      setLiveStatusMessage(err.message || 'Could not restore snapshot.');
      renderSnapshotList();
    }
  }, { title: 'Restore Full App Snapshot?', confirmText: 'Restore Snapshot', cancelText: 'Cancel' });
}

async function deleteClassSnapshot(snapshotId) {
  await ensureAppSnapshotsLoaded();
  saveAppSnapshots(appSnapshots().filter(item => item.id !== snapshotId));
  renderSnapshotList();
  setLiveStatusMessage('Snapshot deleted.');
}

