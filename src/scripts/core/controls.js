const el = (id) => document.getElementById(id);

function selectedOptionValues(select) {
  return Array.from(select?.selectedOptions || []).map(option => String(option.value));
}
function setControlValue(id, value) {
  const control = el(id);
  if (control) control.value = String(value ?? '');
}

function setControlChecked(id, value) {
  const control = el(id);
  if (control) control.checked = Boolean(value);
}

function notifyPlacementCompletion(completion, placed, reason = '') {
  if (typeof completion?.onComplete === 'function') completion.onComplete(Boolean(placed), reason);
}

function optionalColumnIndex(value) {
  return value === '' ? -1 : Number(value);
}

function cloneJsonValue(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

