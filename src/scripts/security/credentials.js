function getLockCredential() {
  return getHashedCredential(PAGE_LOCK_CREDENTIAL_KEY);
}

function timingSafeEqual(a, b) {
  const left = String(a || '');
  const right = String(b || '');
  let mismatch = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    mismatch |= left.charCodeAt(i % Math.max(left.length, 1)) ^ right.charCodeAt(i % Math.max(right.length, 1));
  }
  return mismatch === 0;
}

async function hashPageLockSecret(secret, saltBytes, iterations = 180000) {
  if (!window.crypto || !crypto.subtle) throw new Error('This browser does not support secure page locking.');
  const iterationCount = validatedPbkdf2IterationCount(iterations, 'stored lock credential', 180000);
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(String(secret || '')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: iterationCount, hash: 'SHA-256' },
    baseKey,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

async function savePageLockCredential(secret) {
  return saveHashedCredential(
    PAGE_LOCK_CREDENTIAL_KEY,
    secret,
    'The Lock PIN/password could not be stored in this browser. Check storage permissions or available space.'
  );
}

async function verifyPageLockSecret(secret) {
  return verifyHashedCredential(PAGE_LOCK_CREDENTIAL_KEY, secret);
}

function getHashedCredential(storageKey) {
  try {
    const raw = safeStorageGet('localStorage', storageKey);
    if (!raw || raw.length > 4096) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1 || parsed?.algorithm !== 'PBKDF2-SHA-256') throw new Error('Unsupported stored credential format.');
    const iterations = validatedPbkdf2IterationCount(parsed.iterations, 'stored lock credential', 180000);
    if (typeof parsed.salt !== 'string' || parsed.salt.length > 64 || typeof parsed.hash !== 'string' || parsed.hash.length > 128) {
      throw new Error('Invalid stored credential encoding.');
    }
    const salt = base64ToBytes(parsed.salt);
    const hash = base64ToBytes(parsed.hash);
    if (salt.length !== 16 || hash.length !== 32) throw new Error('Invalid stored credential length.');
    return { ...parsed, iterations };
  } catch (error) {
    safeStorageRemove('localStorage', storageKey);
    return null;
  }
}

function newLocalCredentialValidationMessage(secret, label = 'PIN/password') {
  const value = String(secret || '');
  if (/^\d+$/.test(value)) {
    if (value.length < MIN_LOCAL_CREDENTIAL_LENGTH) return `Use at least ${MIN_LOCAL_CREDENTIAL_LENGTH} digits for a PIN.`;
  } else if (Array.from(value).length < MIN_PASSWORD_LENGTH) {
    return PASSWORD_GUIDANCE;
  }
  if (value.length > MAX_LOCAL_CREDENTIAL_LENGTH) return `Use no more than ${MAX_LOCAL_CREDENTIAL_LENGTH} characters for the ${label}.`;
  return '';
}

async function saveHashedCredential(storageKey, secret, storageErrorMessage = 'The credential could not be stored in this browser. Check storage permissions or available space.') {
  const validationMessage = newLocalCredentialValidationMessage(secret);
  if (validationMessage) throw new Error(validationMessage);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = encryptionIterationsForNewData();
  const hash = await hashPageLockSecret(secret, salt, iterations);
  const saved = safeStorageSet('localStorage', storageKey, JSON.stringify({
    version: 1,
    algorithm: 'PBKDF2-SHA-256',
    iterations,
    salt: bytesToBase64(salt),
    hash,
    createdAt: new Date().toISOString()
  }));
  if (!saved) throw new Error(storageErrorMessage);
}

async function verifyHashedCredential(storageKey, secret) {
  const value = String(secret || '');
  if (!value || value.length > MAX_LOCAL_CREDENTIAL_LENGTH) return false;
  const credential = getHashedCredential(storageKey);
  if (!credential) return false;
  const salt = base64ToBytes(credential.salt);
  const testHash = await hashPageLockSecret(value, salt, Number(credential.iterations) || 180000);
  return timingSafeEqual(testHash, credential.hash);
}

const getVisibilityCredential = () => getHashedCredential(VISIBILITY_CREDENTIAL_KEY);
const saveVisibilityCredential = (secret) => saveHashedCredential(VISIBILITY_CREDENTIAL_KEY, secret);

async function visibilitySecretSource(secret, allowEncryptionKey = true) {
  const value = String(secret || '');
  if (!value) return '';
  if (getVisibilityCredential() && await verifyHashedCredential(VISIBILITY_CREDENTIAL_KEY, value)) return 'eye-pin';
  if (getLockCredential() && await verifyPageLockSecret(value)) return 'lock-pin';
  if (allowEncryptionKey && currentSessionEncryptionKey() && value === currentSessionEncryptionKey()) return 'encryption-key';
  return '';
}


function hasAnyVisibilityExitSecret() {
  return Boolean(getVisibilityCredential() || getLockCredential() || currentSessionEncryptionKey());
}

function updateVisibilityCredentialNote() {
  const target = el('visibilityCredentialNote');
  if (!target) return;
  if (getVisibilityCredential()) target.textContent = 'Presentation Mode has its own exit PIN set.';
  else if (getLockCredential()) target.textContent = 'No Presentation PIN is set, so Presentation Mode will use the Lock/Unlock PIN as a fallback.';
  else if (currentSessionEncryptionKey()) target.textContent = 'No Presentation PIN is set, so Presentation Mode can be exited with the current session encryption key.';
  else target.textContent = 'No exit secret is set. The first time presentation mode is used, the app will ask for a Presentation PIN.';
}

