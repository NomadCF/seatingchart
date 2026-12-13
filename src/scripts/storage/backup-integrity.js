function hashString(value) {
  let hash = 0;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  return Math.abs(hash).toString(36);
}


function utf8ByteLength(value) {
  return new TextEncoder().encode(String(value || '')).byteLength;
}

async function sha256Hex(value) {
  if (!window.crypto?.subtle) throw new Error('SHA-256 verification requires Web Crypto support.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value || '')));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function stableJsonStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(item => stableJsonStringify(item)).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJsonStringify(value[key])}`).join(',')}}`;
}

async function addBackupManifest(jsonText, scope = 'all') {
  const document = JSON.parse(String(jsonText || ''));
  if (!document || typeof document !== 'object' || Array.isArray(document)) throw new Error('Backup manifest creation requires an object-based save document.');
  delete document.backupManifest;
  const canonical = stableJsonStringify(document);
  document.backupManifest = {
    format: 'classroom-seating-planner-backup-v6',
    algorithm: 'SHA-256',
    contentHash: await sha256Hex(canonical),
    canonicalBytes: utf8ByteLength(canonical),
    createdAt: new Date().toISOString(),
    appVersion: String(document.version || APP_REVISION),
    dataSchemaVersion: Number(document.dataSchemaVersion || DATA_SCHEMA_VERSION),
    minimumReaderSchemaVersion: Number(document.minimumReaderSchemaVersion || MIN_SUPPORTED_DATA_SCHEMA_VERSION),
    scope: scope === 'current' ? 'current-class' : String(scope || 'all-classes')
  };
  return JSON.stringify(document, null, 2);
}

async function verifyBackupManifest(document, sourceLabel = 'save or backup') {
  const manifest = document?.backupManifest;
  if (!manifest) throw unsupportedFormatError(sourceLabel, 'A current SHA-256 backup manifest is required.');
  if (manifest.format !== 'classroom-seating-planner-backup-v6' || manifest.algorithm !== 'SHA-256' || !manifest.contentHash) {
    throw unsupportedFormatError(sourceLabel, 'The backup manifest is unsupported or incomplete.');
  }
  const documentSchema = readSchemaCompatibility(document, sourceLabel);
  const manifestSchema = readSchemaCompatibility(manifest, `${sourceLabel} manifest`);
  if (!String(manifest.appVersion || '').trim() || manifest.appVersion !== document.version) {
    throw unsupportedFormatError(sourceLabel, 'The manifest application version must match the producing version recorded by the document.');
  }
  if (manifestSchema.schemaVersion !== documentSchema.schemaVersion || manifestSchema.minimumReaderSchemaVersion !== documentSchema.minimumReaderSchemaVersion) {
    throw unsupportedFormatError(sourceLabel, 'The manifest schema compatibility metadata does not match the document.');
  }
  const copy = JSON.parse(JSON.stringify(document));
  delete copy.backupManifest;
  const canonical = stableJsonStringify(copy);
  const actual = await sha256Hex(canonical);
  if (actual !== String(manifest.contentHash)) throw new Error(`The ${sourceLabel} failed SHA-256 integrity verification. It may be incomplete, damaged, or modified.`);
  if (Number(manifest.canonicalBytes) !== utf8ByteLength(canonical)) throw new Error(`The ${sourceLabel} byte-length manifest does not match its contents.`);
  return { present: true, verified: true, algorithm: 'SHA-256', contentHash: actual, canonicalBytes: utf8ByteLength(canonical) };
}

