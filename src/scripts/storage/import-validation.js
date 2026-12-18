function assertImportTextWithinLimits(text, sourceLabel = 'file/local save', limit = IMPORT_LIMITS.saveBytes) {
  const bytes = utf8ByteLength(text);
  if (bytes > limit) throw new Error(`The selected ${sourceLabel} is ${Math.ceil(bytes / 1048576)} MB. The safety limit is ${Math.floor(limit / 1048576)} MB.`);
  return bytes;
}

function assertImportByteLengthWithinLimits(byteLength, sourceLabel = 'file/local save', limit = IMPORT_LIMITS.saveBytes) {
  const bytes = Number(byteLength);
  if (Number.isFinite(bytes) && bytes > limit) throw new Error(`The selected ${sourceLabel} is ${Math.ceil(bytes / 1048576)} MB. The safety limit is ${Math.floor(limit / 1048576)} MB.`);
  return Number.isFinite(bytes) ? bytes : 0;
}

async function readTextFileWithinLimits(file, sourceLabel = 'file/local save', limit = IMPORT_LIMITS.saveBytes) {
  if (!file || typeof file.text !== 'function') throw new Error(`The selected ${sourceLabel} is unavailable or unreadable.`);
  assertImportByteLengthWithinLimits(file.size, sourceLabel, limit);
  const text = await file.text();
  assertImportTextWithinLimits(text, sourceLabel, limit);
  return text;
}

async function readResponseTextWithinLimits(response, sourceLabel = 'network file', limit = IMPORT_LIMITS.saveBytes) {
  if (!response || typeof response.text !== 'function') throw new Error(`The ${sourceLabel} response is unavailable or unreadable.`);
  const contentLength = response.headers?.get?.('content-length');
  if (contentLength) assertImportByteLengthWithinLimits(Number(contentLength), sourceLabel, limit);
  const text = await response.text();
  assertImportTextWithinLimits(text, sourceLabel, limit);
  return text;
}

function validateImportStructure(root, sourceLabel = 'file/local save') {
  const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
  let nodes = 0;
  const stack = [{ value: root, depth: 0, path: '$' }];
  while (stack.length) {
    const current = stack.pop();
    nodes += 1;
    if (nodes > IMPORT_LIMITS.maxNodes) throw new Error(`The selected ${sourceLabel} contains too many nested values to import safely.`);
    if (current.depth > IMPORT_LIMITS.maxDepth) throw new Error(`The selected ${sourceLabel} is nested too deeply to import safely.`);
    if (typeof current.value === 'string') {
      if (current.value.length > IMPORT_LIMITS.maxStringLength) throw new Error(`The selected ${sourceLabel} contains an unexpectedly large text value at ${current.path}.`);
      continue;
    }
    if (!current.value || typeof current.value !== 'object') continue;
    for (const key of Object.keys(current.value)) {
      if (forbidden.has(key)) throw new Error(`The selected ${sourceLabel} contains a prohibited property (${key}).`);
      stack.push({ value: current.value[key], depth: current.depth + 1, path: `${current.path}.${key}` });
    }
  }
  return nodes;
}

function validateImportRecordLimits(document, sourceLabel = 'file/local save') {
  let classes = [];
  if (document?.format === SAVE_DOCUMENT_FORMAT) classes = Array.isArray(document.classes) ? document.classes : [];
  else if (document?.format === COMPONENT_EXPORT_FORMAT) {
    if (document.kind === 'seating-chart-student-data') classes = [{ name: document.className, students: document.students || [], cells: {}, freeformLayout: { objects: [] } }];
    if (document.kind === 'seating-chart-groups-config') classes = [{ name: document.className, students: [], cells: {}, freeformLayout: { objects: [] } }];
    if (document.kind === 'seating-chart-room-layouts') classes = [{ name: document.className, students: [], cells: document.currentRoom?.cells || {}, freeformLayout: document.currentRoom?.freeformLayout || { objects: [] } }];
  }
  if (classes.length > IMPORT_LIMITS.maxClasses) throw new Error(`The selected ${sourceLabel} contains ${classes.length} classes; the safety limit is ${IMPORT_LIMITS.maxClasses}.`);
  classes.forEach((cls, index) => {
    const label = String(cls?.name || `Class ${index + 1}`);
    if ((cls?.students || []).length > IMPORT_LIMITS.maxStudentsPerClass) throw new Error(`${label} contains more than ${IMPORT_LIMITS.maxStudentsPerClass} students.`);
    if (Object.keys(cls?.cells || {}).length > IMPORT_LIMITS.maxCellsPerClass) throw new Error(`${label} contains more than ${IMPORT_LIMITS.maxCellsPerClass} room cells.`);
    if ((cls?.freeformLayout?.objects || []).length > IMPORT_LIMITS.maxFreeformObjectsPerClass) throw new Error(`${label} contains more than ${IMPORT_LIMITS.maxFreeformObjectsPerClass} Freeform objects.`);
  });
  const snapshots = document?.format === SAVE_DOCUMENT_FORMAT ? document.appSnapshots || [] : [];
  if (snapshots.length > IMPORT_LIMITS.maxSnapshots) throw new Error(`The selected ${sourceLabel} contains more than ${IMPORT_LIMITS.maxSnapshots} snapshots.`);
  return true;
}

function validateImportDocument(document, sourceLabel = 'file/local save') {
  validateImportStructure(document, sourceLabel);
  validateImportRecordLimits(document, sourceLabel);
  return document;
}

function supportedFormatRequirement() {
  return `${APP_NAME} data schema ${DATA_SCHEMA_VERSION}, or a generation-6 schema ${LEGACY_GROUP_SCHEMA_VERSION} save that can be migrated`;
}

function unsupportedFormatError(sourceLabel, detail = '') {
  const suffix = detail ? ` ${detail}` : '';
  return new Error(`The selected ${sourceLabel} is not a supported ${supportedFormatRequirement()} document.${suffix}`);
}

function readSchemaCompatibility(document, sourceLabel = 'file/local save') {
  const schemaVersion = Number(document?.dataSchemaVersion);
  if (!Number.isInteger(schemaVersion)) throw unsupportedFormatError(sourceLabel, 'A numeric dataSchemaVersion is required.');
  const isLegacyGroupSchema = schemaVersion === LEGACY_GROUP_SCHEMA_VERSION;
  if (schemaVersion < MIN_SUPPORTED_DATA_SCHEMA_VERSION && !isLegacyGroupSchema) {
    throw unsupportedFormatError(sourceLabel, `Schema ${schemaVersion} is older than the minimum supported schema ${MIN_SUPPORTED_DATA_SCHEMA_VERSION}.`);
  }
  const declaredMinimum = document?.minimumReaderSchemaVersion;
  let minimumReaderSchemaVersion;
  if (declaredMinimum === undefined || declaredMinimum === null || declaredMinimum === '') {
    if (isLegacyGroupSchema) minimumReaderSchemaVersion = LEGACY_GROUP_SCHEMA_VERSION;
    else if (schemaVersion !== MIN_SUPPORTED_DATA_SCHEMA_VERSION) {
      throw unsupportedFormatError(sourceLabel, `Schema ${schemaVersion} must declare minimumReaderSchemaVersion before an older reader can open it.`);
    } else minimumReaderSchemaVersion = MIN_SUPPORTED_DATA_SCHEMA_VERSION;
  } else {
    minimumReaderSchemaVersion = Number(declaredMinimum);
  }
  if (!Number.isInteger(minimumReaderSchemaVersion) || minimumReaderSchemaVersion < 1 || minimumReaderSchemaVersion > schemaVersion) {
    throw unsupportedFormatError(sourceLabel, 'minimumReaderSchemaVersion must be a positive integer no greater than dataSchemaVersion.');
  }
  if (minimumReaderSchemaVersion > DATA_SCHEMA_VERSION) {
    throw unsupportedFormatError(sourceLabel, `Schema ${schemaVersion} requires reader schema ${minimumReaderSchemaVersion}, but this application reads through schema ${DATA_SCHEMA_VERSION}.`);
  }
  return { schemaVersion, minimumReaderSchemaVersion, isFutureSchema: schemaVersion > DATA_SCHEMA_VERSION };
}

function assertEnvelopePayloadCompatibility(envelope, payload, sourceLabel = 'encrypted data') {
  if (!envelope || !payload) throw unsupportedFormatError(sourceLabel, 'The encrypted wrapper or decrypted payload is missing.');
  if (String(envelope.version || '') !== String(payload.version || '')) {
    throw unsupportedFormatError(sourceLabel, 'The encrypted wrapper application version does not match the decrypted payload.');
  }
  const outer = readSchemaCompatibility(envelope, `${sourceLabel} envelope`);
  const inner = readSchemaCompatibility(payload, `${sourceLabel} payload`);
  if (outer.schemaVersion !== inner.schemaVersion || outer.minimumReaderSchemaVersion !== inner.minimumReaderSchemaVersion) {
    throw unsupportedFormatError(sourceLabel, 'The encrypted wrapper schema compatibility metadata does not match the decrypted payload.');
  }
  return payload;
}

function assertSupportedPayloadMetadata(document, sourceLabel = 'file/local save', expectedFormat = '') {
  if (!document || typeof document !== 'object' || Array.isArray(document)) throw unsupportedFormatError(sourceLabel, 'The document root must be an object.');
  if (expectedFormat && document.format !== expectedFormat) throw unsupportedFormatError(sourceLabel, `Expected format ${expectedFormat}.`);
  if (document.app !== APP_NAME) throw unsupportedFormatError(sourceLabel, `Expected application name “${APP_NAME}”.`);
  if (!String(document.version || '').trim()) throw unsupportedFormatError(sourceLabel, 'The producing application version is missing.');
  readSchemaCompatibility(document, sourceLabel);
  if (Number(document.encryptionEnvelopeVersion) !== ENCRYPTION_ENVELOPE_VERSION) throw unsupportedFormatError(sourceLabel, `Expected encryption envelope ${ENCRYPTION_ENVELOPE_VERSION}, received ${String(document.encryptionEnvelopeVersion ?? 'missing')}.`);
  return document;
}

function isSupportedBrowserStorageMarker(document, expectedKey = '') {
  try {
    if (!(document
          && document.format === BROWSER_STORAGE_MARKER_FORMAT
          && document.app === APP_NAME
          && String(document.version || '').trim()
          && document.indexedDb === true
          && document.database === APP_DATABASE_NAME
          && (!expectedKey || document.key === expectedKey))) return false;
    readSchemaCompatibility(document, 'browser storage marker');
    return true;
  } catch (error) {
    return false;
  }
}

function supportedStoredPayloadIsEncrypted(rawValue, expectedKey = '', expectedPayloadKind = '') {
  const raw = String(rawValue || '');
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    if (isSupportedBrowserStorageMarker(parsed, expectedKey)) {
      if (expectedKey === APP_SNAPSHOT_INDEX_KEY) return parsed.encrypted === true && parsed.snapshotIndexEncrypted === true;
      return parsed.encrypted === true;
    }
    assertSupportedEncryptedEnvelope(parsed, expectedKey === APP_SNAPSHOT_INDEX_KEY ? 'snapshot index' : 'browser save', expectedPayloadKind);
    return true;
  } catch (_) {
    return false;
  }
}

function assertRequiredSupportedFields(record, fields, sourceLabel) {
  const missing = fields.filter(field => !Object.prototype.hasOwnProperty.call(record, field));
  if (missing.length) throw unsupportedFormatError(sourceLabel, `Missing required current field${missing.length === 1 ? '' : 's'}: ${missing.join(', ')}.`);
  return record;
}

function assertSupportedClassRecord(record, sourceLabel = 'class record') {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw unsupportedFormatError(sourceLabel, 'The class record must be an object.');
  assertRequiredSupportedFields(record, [
    'id','name','students','groups','rows','cols','cells','layoutMode','freeformLayout','customObjects','zones','snapshots',
    'chartMeta','rosterArchive','todaySession','seatingPlans','importProfiles','archived','academicYear','term','createdAt','updatedAt'
  ], sourceLabel);
  if (!String(record.id || '').trim() || !String(record.name || '').trim()) throw unsupportedFormatError(sourceLabel, 'The class ID and name are required.');
  for (const field of ['students','groups','customObjects','zones','snapshots','rosterArchive','seatingPlans','importProfiles']) {
    if (!Array.isArray(record[field])) throw unsupportedFormatError(sourceLabel, `${field} must be an array.`);
  }
  if (!Number.isInteger(Number(record.rows)) || !Number.isInteger(Number(record.cols))) throw unsupportedFormatError(sourceLabel, 'Room rows and columns must be integers.');
  if (!record.cells || typeof record.cells !== 'object' || Array.isArray(record.cells)) throw unsupportedFormatError(sourceLabel, 'Room cells must be an object.');
  if (!['grid','freeform'].includes(record.layoutMode)) throw unsupportedFormatError(sourceLabel, 'layoutMode must be grid or freeform.');
  if (!record.freeformLayout || typeof record.freeformLayout !== 'object' || Array.isArray(record.freeformLayout)) throw unsupportedFormatError(sourceLabel, 'freeformLayout must be a current layout object.');
  if (!record.chartMeta || typeof record.chartMeta !== 'object' || Array.isArray(record.chartMeta)) throw unsupportedFormatError(sourceLabel, 'chartMeta must be an object.');
  if (!record.todaySession || typeof record.todaySession !== 'object' || Array.isArray(record.todaySession)) throw unsupportedFormatError(sourceLabel, 'todaySession must be an object.');
  const internalKeys=new Set();
  record.students.forEach((student, index) => {
    if (!student || typeof student !== 'object' || Array.isArray(student) || !String(student.id || '').trim()) throw unsupportedFormatError(sourceLabel, `Student ${index + 1} is missing a current student record and ID.`);
    const key=String(student.id).trim();
    if(internalKeys.has(key))throw unsupportedFormatError(sourceLabel,'Duplicate internal student key. Restore a previous copy.');
    internalKeys.add(key);
  });
  return record;
}

function assertSupportedClassSnapshot(snapshot, sourceLabel = 'class snapshot') {
  assertSupportedPayloadMetadata(snapshot, sourceLabel, CLASS_SNAPSHOT_FORMAT);
  if (!snapshot.id || !snapshot.data || typeof snapshot.data !== 'object' || Array.isArray(snapshot.data)) throw unsupportedFormatError(sourceLabel, 'The class snapshot record is incomplete.');
  return snapshot;
}

function assertSupportedAppSnapshotRecord(snapshot, sourceLabel = 'snapshot') {
  assertSupportedPayloadMetadata(snapshot, sourceLabel, SNAPSHOT_RECORD_FORMAT);
  if (!snapshot.id || typeof snapshot.data !== 'string' || !snapshot.data) throw unsupportedFormatError(sourceLabel, 'The snapshot record is incomplete.');
  let inner;
  try {
    inner = JSON.parse(snapshot.data);
  } catch (error) {
    throw unsupportedFormatError(sourceLabel, 'The snapshot payload is not valid JSON.');
  }
  if (inner?.encrypted) assertSupportedEncryptedEnvelope(inner, `${sourceLabel} payload`, 'snapshot');
  else {
    migrateLegacyGroupTerminologyDocument(inner);
    snapshot.data = JSON.stringify(inner);
    assertSupportedSnapshotDocument(inner, `${sourceLabel} payload`);
  }
  return snapshot;
}

function assertSupportedSnapshotDocument(document, sourceLabel = 'snapshot') {
  assertSupportedPayloadMetadata(document, sourceLabel, SNAPSHOT_DOCUMENT_FORMAT);
  assertRequiredSupportedFields(document, ['createdAt','classes','activeClassId','roomTemplates','pageSettings','ui'], sourceLabel);
  if (!Array.isArray(document.classes) || !document.classes.length) throw unsupportedFormatError(sourceLabel, 'The snapshot contains no classes.');
  document.classes.forEach((record, index) => assertSupportedClassRecord(record, `${sourceLabel}, class ${index + 1}`));
  if (!document.classes.some(record => String(record.id) === String(document.activeClassId))) throw unsupportedFormatError(sourceLabel, 'The snapshot active class reference is invalid.');
  if (!Array.isArray(document.roomTemplates)) throw unsupportedFormatError(sourceLabel, 'The snapshot roomTemplates field must be an array.');
  return document;
}

function assertSupportedSnapshotIndex(document, sourceLabel = 'snapshot index') {
  assertSupportedPayloadMetadata(document, sourceLabel, SNAPSHOT_INDEX_FORMAT);
  if (!Array.isArray(document.snapshots)) throw unsupportedFormatError(sourceLabel, 'The snapshot index is incomplete.');
  document.snapshots.forEach((snapshot, index) => assertSupportedAppSnapshotRecord(snapshot, `${sourceLabel} item ${index + 1}`));
  return document;
}

function validateEncryptionEnvelopeParameters(encryption, sourceLabel = 'encrypted data') {
  if (!encryption || typeof encryption !== 'object' || Array.isArray(encryption)) throw unsupportedFormatError(sourceLabel, 'The encryption parameters are missing.');
  if (encryption.algorithm !== 'AES-GCM' || encryption.kdf !== 'PBKDF2-SHA-256') throw unsupportedFormatError(sourceLabel, 'The encryption algorithm or key derivation is not current.');
  validatedPbkdf2IterationCount(encryption.iterations, sourceLabel, DEFAULT_PAGE_SETTINGS.pbkdf2Iterations);
  for (const [field, maximumLength] of [['salt', 64], ['iv', 64], ['ciphertext', Math.ceil(IMPORT_LIMITS.saveBytes * 4 / 3) + 16]]) {
    if (typeof encryption[field] !== 'string' || !encryption[field] || encryption[field].length > maximumLength) {
      throw encryptionEnvelopeError(`The ${sourceLabel} contains invalid ${field} data.`);
    }
  }
  let salt;
  let iv;
  let ciphertext;
  try {
    salt = base64ToBytes(encryption.salt);
    iv = base64ToBytes(encryption.iv);
    ciphertext = base64ToBytes(encryption.ciphertext);
  } catch (error) {
    throw encryptionEnvelopeError(`The ${sourceLabel} contains damaged Base64 encryption data.`, 'INVALID_ENCRYPTION_ENVELOPE', error);
  }
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 17 || ciphertext.length > IMPORT_LIMITS.saveBytes) {
    throw encryptionEnvelopeError(`The ${sourceLabel} contains incomplete or oversized encryption data.`);
  }
  return { salt, iv, ciphertext };
}

function assertSupportedEncryptedEnvelope(document, sourceLabel = 'encrypted data', expectedPayloadKind = '') {
  assertSupportedPayloadMetadata(document, sourceLabel, ENCRYPTED_ENVELOPE_FORMAT);
  assertRequiredSupportedFields(document, ['exportedAt','encrypted','exportScope','payloadKind','encryption'], sourceLabel);
  if (document.encrypted !== true || !document.encryption || typeof document.encryption !== 'object' || Array.isArray(document.encryption)) throw unsupportedFormatError(sourceLabel, 'The encryption envelope is incomplete.');
  assertRequiredSupportedFields(document.encryption, ['algorithm','kdf','iterations','salt','iv','ciphertext'], sourceLabel);
  validateEncryptionEnvelopeParameters(document.encryption, sourceLabel);
  if (expectedPayloadKind && document.payloadKind !== expectedPayloadKind) throw unsupportedFormatError(sourceLabel, `Expected encrypted payload kind ${expectedPayloadKind}.`);
  return document;
}

function assertSupportedComponentExport(document, sourceLabel = 'component export') {
  assertSupportedPayloadMetadata(document, sourceLabel, COMPONENT_EXPORT_FORMAT);
  assertRequiredSupportedFields(document, ['kind','className','exportedAt'], sourceLabel);
  const supportedKinds = new Set(['seating-chart-student-data', 'seating-chart-groups-config', 'seating-chart-room-layouts']);
  if (!supportedKinds.has(document.kind)) throw unsupportedFormatError(sourceLabel, `Unsupported component kind ${String(document.kind || 'missing')}.`);
  if (document.kind === 'seating-chart-student-data' && !Array.isArray(document.students)) throw unsupportedFormatError(sourceLabel, 'Current student-data exports require a students array.');
  if (document.kind === 'seating-chart-groups-config' && (!Array.isArray(document.groups) || !Array.isArray(document.zones))) throw unsupportedFormatError(sourceLabel, 'Current group exports require groups and zones arrays.');
  if (document.kind === 'seating-chart-room-layouts' && (!document.currentRoom || typeof document.currentRoom !== 'object' || !Array.isArray(document.roomTemplates))) throw unsupportedFormatError(sourceLabel, 'Current room exports require currentRoom and roomTemplates data.');
  return document;
}

function assertSupportedSaveDocument(document, sourceLabel = 'save or backup') {
  validateImportDocument(document, sourceLabel);
  assertSupportedPayloadMetadata(document, sourceLabel, SAVE_DOCUMENT_FORMAT);
  assertRequiredSupportedFields(document, ['exportedAt','exportScope','saveIdentity','activeClassId','classes','roomTemplates','appSnapshots','pageSettings','preferences'], sourceLabel);
  if (!Array.isArray(document.classes) || !document.classes.length) throw unsupportedFormatError(sourceLabel, 'The save contains no classes.');
  if (!document.activeClassId || !document.classes.some(cls => String(cls?.id || '') === String(document.activeClassId))) throw unsupportedFormatError(sourceLabel, 'The active class reference is missing or invalid.');
  if (!Array.isArray(document.roomTemplates) || !Array.isArray(document.appSnapshots)) throw unsupportedFormatError(sourceLabel, 'roomTemplates and appSnapshots must be arrays.');
  if (!document.pageSettings || typeof document.pageSettings !== 'object' || Array.isArray(document.pageSettings)) throw unsupportedFormatError(sourceLabel, 'pageSettings must be an object.');
  if (!document.preferences || typeof document.preferences !== 'object' || Array.isArray(document.preferences)) throw unsupportedFormatError(sourceLabel, 'preferences must be an object.');
  if (!document.saveIdentity || typeof document.saveIdentity !== 'object' || Array.isArray(document.saveIdentity)) throw unsupportedFormatError(sourceLabel, 'saveIdentity must be an object.');
  assertRequiredSupportedFields(document.saveIdentity, ['saveId','revisionNumber','parentRevision','deviceId','createdAt','modifiedAt','contentHash'], `${sourceLabel} saveIdentity`);
  if(new Set(document.classes.map(c=>String(c?.id).trim())).size!==document.classes.length)throw unsupportedFormatError(sourceLabel,'Duplicate classroom key.');
  document.classes.forEach((cls, classIndex) => {
    assertSupportedClassRecord(cls, `${sourceLabel}, class ${classIndex + 1}`);
    cls.snapshots.forEach((snapshot, snapshotIndex) => assertSupportedClassSnapshot(snapshot, `${sourceLabel}, class ${classIndex + 1}, snapshot ${snapshotIndex + 1}`));
  });
  document.appSnapshots.forEach((snapshot, index) => assertSupportedAppSnapshotRecord(snapshot, `${sourceLabel}, full-app snapshot ${index + 1}`));
  return document;
}

async function parseSupportedPayloadText(text, sourceLabel = 'file/local save', { allowComponents = false, onKey, initialKey } = {}) {
  assertImportTextWithinLimits(text, sourceLabel);
  let parsed = JSON.parse(text);
  let encrypted = false;
  let envelope = null;
  if (parsed?.encrypted) {
    envelope = assertSupportedEncryptedEnvelope(parsed, sourceLabel);
    const decryptedText = await decryptEncryptedPayloadUsingActiveKeyFirst(parsed, sourceLabel, onKey, initialKey);
    assertImportTextWithinLimits(decryptedText, `${sourceLabel} after decryption`);
    parsed = JSON.parse(decryptedText);
    encrypted = true;
  }
  const isSave = parsed?.format === SAVE_DOCUMENT_FORMAT;
  const isComponent = allowComponents && parsed?.format === COMPONENT_EXPORT_FORMAT;
  if (!isSave && !isComponent) {
    throw unsupportedFormatError(sourceLabel, allowComponents ? 'Expected a supported full save or supported component export.' : 'Expected a supported full save.');
  }
  validateImportDocument(parsed, sourceLabel);
  if (envelope) assertEnvelopePayloadCompatibility(envelope, parsed, sourceLabel);
  await verifyBackupManifest(parsed, sourceLabel);
  migrateLegacyGroupTerminologyDocument(parsed);
  if (isSave) assertSupportedSaveDocument(parsed, sourceLabel);
  else assertSupportedComponentExport(parsed, sourceLabel);
  return { parsed, encrypted };
}

