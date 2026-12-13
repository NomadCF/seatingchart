function recordStorageFailure(storageName, operation, key, error) {
  const message = `${storageName}.${operation} failed for ${String(key || 'unknown key')}: ${error?.message || 'storage unavailable'}`;
  uiState.lastStorageError = message;
  uiState.browserStorageStatus = 'error';
  uiState.storageErrors.push({ storageName, operation, key: String(key || ''), message, at: new Date().toISOString() });
  if (uiState.storageErrors.length > 20) uiState.storageErrors.splice(0, uiState.storageErrors.length - 20);
}
function safeStorageGet(storageName, key) {
  try { return window[storageName]?.getItem(key) || null; }
  catch (err) { recordStorageFailure(storageName, 'getItem', key, err); return null; }
}
function safeStorageSet(storageName, key, value) {
  try { window[storageName]?.setItem(key, value); return true; }
  catch (err) { recordStorageFailure(storageName, 'setItem', key, err); return false; }
}
function safeStorageRemove(storageName, key) {
  try { window[storageName]?.removeItem(key); return true; }
  catch (err) { recordStorageFailure(storageName, 'removeItem', key, err); return false; }
}

const PLANNER_STORAGE_KEY_PREFIXES = Object.freeze([
  'classroom-seating-planner',
  'classroomSeatingPlanner'
]);

function isPlannerStorageKey(key) {
  const value = String(key || '');
  return ['planner-home-v1','planner-review-days','classroom-display-11'].includes(value)||PLANNER_STORAGE_KEY_PREFIXES.some(prefix => value.startsWith(prefix));
}

function clearPlannerWebStorage(storageName) {
  const removed = [];
  const failed = [];
  try {
    const storage = window[storageName];
    if (!storage) return { removed, failed };
    const keys = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (isPlannerStorageKey(key)) keys.push(key);
    }
    keys.forEach(key => {
      if (safeStorageRemove(storageName, key)) removed.push(key);
      else failed.push(key);
    });
  } catch (err) {
    recordStorageFailure(storageName, 'enumerate', 'planner keys', err);
    failed.push('planner keys');
  }
  return { removed, failed };
}
