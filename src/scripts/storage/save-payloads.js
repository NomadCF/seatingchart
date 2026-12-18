async function snapshotDataForStorage(plainText) {
  const plain = String(plainText || '');
  if (!currentSessionEncryptionKey()) return plain;
  return encryptTextWithSecret(plain, currentSessionEncryptionKey(), 'snapshot', {
    payloadKind: 'snapshot',
    snapshotEncrypted: true
  });
}

async function snapshotDataForRestore(data) {
  const text = String(data || '');
  if (!text) return text;
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return text;
  }
  if (!parsed?.encrypted) {
    assertSupportedSnapshotDocument(parsed, 'snapshot');
    return text;
  }
  const envelope = assertSupportedEncryptedEnvelope(parsed, 'snapshot', 'snapshot');
  let key = currentSessionEncryptionKey();
  if (!key) {
    key = await requestEncryptionKey('This snapshot is encrypted and there is no active session key. Enter the encryption key to restore it.');
  }
  if (!key) throw new Error('Encrypted snapshot restore canceled.');
  const decrypted = await decryptTextEnvelopeAndTrustKey(parsed, key);
  const snapshot = assertSupportedSnapshotDocument(JSON.parse(decrypted), 'snapshot');
  assertEnvelopePayloadCompatibility(envelope, snapshot, 'snapshot');
  return decrypted;
}

async function prepareExportPayload(scope = 'all') {
  const secret=DriveWorkspaces.fileKey();
  const baseIdentity = uiState.saveIdentity || uiState.previewSaveIdentity ? deepClone(uiState.saveIdentity || uiState.previewSaveIdentity) : null;
  const plain = await addBackupManifest(exportState(scope, {
    workspace: true,
    advanceRevision: true,
    saveIdentityBase: baseIdentity,
    commitIdentity: false
  }), scope);
  if (!secret) {
    throw new Error('A session encryption password is required before saving or exporting app data. Use the Welcome screen or Settings > Saving to set it.');
  }
  const document = JSON.parse(plain);
  return {
    payload: await encryptTextWithSecret(plain,secret,scope),
    saveIdentity: deepClone(document.saveIdentity),
    baseIdentity,
    document
  };
}

function commitPreparedSave(prepared) {
  if (!prepared?.saveIdentity) return false;
  const proposed = prepared.saveIdentity;
  const current = uiState.saveIdentity;
  const proposedRevision = Math.max(0, Number(proposed.revisionNumber || 0));
  const currentRevision = Math.max(0, Number(current?.revisionNumber || 0));
  if (current && proposedRevision < currentRevision) return false;
  if (current && proposedRevision === currentRevision && String(current.contentHash || '') !== String(proposed.contentHash || '')) return false;
  uiState.saveIdentity = deepClone(proposed);
  uiState.previewSaveIdentity = null;
  return true;
}

async function exportPayload(scope = 'all') {
  const prepared = await prepareExportPayload(scope);
  if(scope!=='current')commitPreparedSave(prepared);
  return prepared.payload;
}

async function decryptEncryptedPayloadUsingActiveKeyFirst(parsed, sourceLabel = 'encrypted data', onKey = DriveWorkspaces.isShared() ? ()=>{} : setSessionEncryptionKey, initialKey = DriveWorkspaces.fileKey()) {
  async function unlock(key){
    const result=await decryptTextEnvelopeWithDetails(parsed,key);
    onKey(result.secret);
    return result.plainText;
  }
  const activeKey = initialKey;
  if (activeKey) {
    try {
      return await unlock(activeKey);
    } catch (err) {
    }
  }
  let attempt = 0;
  while (true) {
    const prompt = attempt === 0
      ? `This ${sourceLabel} is encrypted. Enter the password used when that save was created.`
      : `That password did not unlock this ${sourceLabel}. Check capitalization and spacing, then try again or cancel.`;
    const key = await requestEncryptionKey(prompt);
    if (!key) throw new Error('Encrypted load canceled.');
    try {
      return await unlock(key);
    } catch (err) {
      if (err?.code === 'INVALID_ENCRYPTION_ENVELOPE') throw err;
      attempt += 1;
    }
  }
}

async function importStateFromText(text, sourceLabel = 'file/local save') {
  const { parsed, encrypted } = await parseSupportedPayloadText(text, sourceLabel, { allowComponents: true });
  const draft = buildSelectiveRestoreDraft(parsed, sourceLabel, encrypted);
  openSelectiveRestoreModal(draft);
  setLiveStatusMessage('Schema-compatible file loaded. Choose what to restore.');
}


