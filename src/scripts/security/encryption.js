function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(String(base64 || ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function validatedPbkdf2IterationCount(iterations, label = 'encrypted data', fallback = DEFAULT_PAGE_SETTINGS.pbkdf2Iterations) {
  const candidate = iterations === null || iterations === undefined || iterations === '' ? fallback : Number(iterations);
  if (!Number.isInteger(candidate) || candidate < PBKDF2_MIN_ITERATIONS || candidate > PBKDF2_MAX_ITERATIONS) {
    throw encryptionEnvelopeError(`${label} contains a PBKDF2 iteration count outside the supported ${PBKDF2_MIN_ITERATIONS.toLocaleString()}-${PBKDF2_MAX_ITERATIONS.toLocaleString()} range.`);
  }
  return candidate;
}

function encryptionIterationsForNewData() {
  return validatedPbkdf2IterationCount(pageSettings().pbkdf2Iterations, 'encryption settings', DEFAULT_PAGE_SETTINGS.pbkdf2Iterations);
}

function encryptionEnvelopeError(message, code = 'INVALID_ENCRYPTION_ENVELOPE', cause = null) {
  const error = new Error(message);
  error.code = code;
  if (cause) error.cause = cause;
  return error;
}

function encryptionIterationCount(iterations = null) {
  return validatedPbkdf2IterationCount(iterations, 'The encrypted save', encryptionIterationsForNewData());
}

async function deriveEncryptionKey(secret, salt, iterations = null) {
  const encoder = new TextEncoder();
  const count = encryptionIterationCount(iterations);
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: count, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptTextWithSecret(plainText, secret, scope = 'all', extra = {}) {
  if (!window.crypto || !crypto.subtle) throw new Error('This browser does not support Web Crypto encryption.');
  if (!String(secret || '')) throw new Error('An encryption key or PIN/password is required.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterationCount = encryptionIterationsForNewData();
  const key = await deriveEncryptionKey(String(secret || ''), salt, iterationCount);
  const cipherBytes = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plainText)));
  return JSON.stringify({
    format: ENCRYPTED_ENVELOPE_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    license: appLicenseMetadata(),
    exportedAt: new Date().toISOString(),
    encrypted: true,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    exportScope: scope === 'current' ? 'current-class' : scope === 'locked-session' ? 'locked-session' : 'all-classes',
    payloadKind: String(extra.payloadKind || scope || 'data'),
    ...extra,
    encryption: {
      algorithm: 'AES-GCM',
      kdf: 'PBKDF2-SHA-256',
      iterations: iterationCount,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(cipherBytes)
    }
  }, null, 2);
}

async function encryptText(plainText, scope = 'all') {
  return encryptTextWithSecret(plainText, currentSessionEncryptionKey(), scope);
}

function requestEncryptionKey(message = 'This file/local save is encrypted. Enter the encryption key to continue.') {
  return new Promise(resolve => {
    const modal = el('encryptionKeyModal');
    const input = el('encryptionKeyPromptInput');
    const messageBox = el('encryptionKeyModalMessage');
    const errorBox = el('encryptionKeyPromptError');
    const continueBtn = el('encryptionKeyContinueBtn');
    const cancelBtn = el('encryptionKeyCancelBtn');
    const topCancelBtn = el('encryptionKeyCancelTopBtn');
    if (!modal || !input || !continueBtn || !cancelBtn) {
      resolve(currentSessionEncryptionKey());
      return;
    }
    messageBox.textContent = currentSessionEncryptionKey() ? `${message} You can leave the field blank and press Continue to use the active session key.` : message;
    input.value = '';
    input.placeholder = currentSessionEncryptionKey() ? 'Leave blank to use active session key' : '';
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.style.display = 'none';
    }
    const close = value => {
      modal.classList.remove('show');
      continueBtn.onclick = null;
      cancelBtn.onclick = null;
      if (topCancelBtn) topCancelBtn.onclick = null;
      input.onkeydown = null;
      modal.onclick = null;
      resolve(value);
    };
    continueBtn.onclick = () => {
      const enteredKey = String(input.value || '');
      const key = enteredKey || currentSessionEncryptionKey();
      if (!key) {
        if (errorBox) {
          errorBox.textContent = 'Enter the encryption key to continue.';
          errorBox.style.display = 'block';
        }
        input.focus();
        return;
      }
      close(key);
    };
    cancelBtn.onclick = () => close(null);
    if (topCancelBtn) topCancelBtn.onclick = () => close(null);
    input.onkeydown = event => {
      if (event.key === 'Enter') continueBtn.click();
      if (event.key === 'Escape') close(null);
    };
    modal.onclick = event => {
      if (event.target === modal) close(null);
    };
    modal.classList.add('show');
    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  });
}

async function decryptTextEnvelopeWithDetails(parsed, keyOverride = '') {
  assertSupportedEncryptedEnvelope(parsed, 'encrypted data');
  const supplied = String(keyOverride || currentSessionEncryptionKey() || '');
  if (!supplied) throw new Error('This encrypted data requires the current release encryption password.');
  if (!window.crypto || !crypto.subtle) throw new Error('This browser does not support Web Crypto decryption.');
  const encryption = parsed.encryption;
  if (encryption.algorithm !== 'AES-GCM') throw encryptionEnvelopeError(`This data uses unsupported encryption algorithm ${String(encryption.algorithm || 'missing')}.`);
  if (encryption.kdf !== 'PBKDF2-SHA-256') throw encryptionEnvelopeError(`This data uses unsupported key derivation ${String(encryption.kdf || 'missing')}.`);
  const validated = validateEncryptionEnvelopeParameters(encryption, 'encrypted data');
  const salt = validated.salt;
  const iv = validated.iv;
  const cipherBytes = validated.ciphertext;
  const iterations = encryptionIterationCount(encryption.iterations);
  try {
    const key = await deriveEncryptionKey(supplied, salt, iterations);
    const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
    return { plainText: new TextDecoder().decode(plainBuffer), secret: supplied, iterations };
  } catch (error) {
    throw encryptionEnvelopeError('Could not decrypt. Check the encryption password and try again. The data may also be damaged.', 'DECRYPT_FAILED', error);
  }
}

async function decryptTextEnvelope(parsed, keyOverride = '') {
  const result = await decryptTextEnvelopeWithDetails(parsed, keyOverride);
  return result?.plainText ?? null;
}

async function decryptTextEnvelopeAndTrustKey(parsed, keyOverride = '') {
  const result = await decryptTextEnvelopeWithDetails(parsed, keyOverride);
  if (result?.secret) setSessionEncryptionKey(result.secret);
  return result?.plainText ?? null;
}

function currentSessionEncryptionKey() {
  return String(uiState.encryptionKey || '');
}

function savePayloadWillEncrypt() {
  return Boolean(currentSessionEncryptionKey());
}

function setSessionEncryptionKey(value) {
  const key = String(value || '');
  uiState.encryptionKey = key;
  if (key) uiState.encryptionEnabled = true;
  const settingsInput = el('settingsEncryptionKey');
  if (settingsInput && document.activeElement !== settingsInput) settingsInput.value = '';
  const settingsEnabled = el('settingsEncryptionEnabled');
  if (settingsEnabled) settingsEnabled.checked = !!uiState.encryptionEnabled;
  updateVisibilityCredentialNote();
  updateSaveHealthPanel();
  schedulePageSettingsPersistence('settings');
  updateSecurityStatusPanel();
  syncSameTabReloadKeyForSettings(pageSettings());
  void ensureAppSnapshotsLoaded({ force: false });
}

function clearSessionEncryptionKeyFromMemory() {
  uiState.encryptionKey = '';
  uiState.encryptionEnabled = true;
  const settingsInput = el('settingsEncryptionKey');
  if (settingsInput) settingsInput.value = '';
  const settingsEnabled = el('settingsEncryptionEnabled');
  if (settingsEnabled) settingsEnabled.checked = true;
  updateVisibilityCredentialNote();
  updateSaveHealthPanel();
  schedulePageSettingsPersistence('settings');
  updateSecurityStatusPanel();
  clearSameTabReloadSessionKey();
}

function wrappedKeyStorageForMode(mode) {
  return mode === 'visibility' ? VISIBILITY_WRAPPED_KEY_SESSION_KEY : PAGE_LOCK_WRAPPED_KEY_SESSION_KEY;
}

async function wrapSessionEncryptionKeyValue(keyValue, protectorSecret, mode, source = 'pin') {
  const keyText = String(keyValue || '');
  const protector = String(protectorSecret || '');
  if (!keyText || !protector) return '';
  return encryptTextWithSecret(keyText, protector, `wrapped-encryption-key-${mode}`, {
    wrappedKind: 'session-encryption-key',
    wrappedFor: mode,
    wrappedBy: source
  });
}

async function protectSessionEncryptionKeyForMode(mode, protectorSecret, source = 'pin') {
  const keyText = currentSessionEncryptionKey();
  if (!keyText) return '';
  const wrapped = await wrapSessionEncryptionKeyValue(keyText, protectorSecret, mode, source);
  if (wrapped) {
    safeStorageSet('sessionStorage', wrappedKeyStorageForMode(mode), wrapped);
    clearSessionEncryptionKeyFromMemory();
  }
  return wrapped;
}

async function restoreProtectedSessionEncryptionKey(mode, protectorSecret) {
  const stored = safeStorageGet('sessionStorage', wrappedKeyStorageForMode(mode));
  if (!stored) return '';
  const parsed = JSON.parse(stored);
  if (!parsed || parsed.wrappedKind !== 'session-encryption-key') return '';
  const restored = await decryptTextEnvelope(parsed, protectorSecret);
  if (restored) {
    setSessionEncryptionKey(restored);
    safeStorageRemove('sessionStorage', wrappedKeyStorageForMode(mode));
  }
  return restored;
}

function clearWrappedSessionEncryptionKeys() {
  safeStorageRemove('sessionStorage', PAGE_LOCK_WRAPPED_KEY_SESSION_KEY);
  safeStorageRemove('sessionStorage', VISIBILITY_WRAPPED_KEY_SESSION_KEY);
  safeStorageRemove('sessionStorage', VISIBILITY_DATA_SESSION_KEY);
  clearSameTabReloadSessionKey();
}


