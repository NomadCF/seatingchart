function slugifyCustomObjectName(name) {
  const base = String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  return base || `object-${Date.now().toString(36)}`;
}

function normalizeCustomObject(item) {
  const label = String(item?.label || item?.name || '').trim().slice(0, 28);
  if (!label) return null;
  let type = String(item?.type || '').trim().toLowerCase();
  if (!type.startsWith('custom-')) type = `custom-${slugifyCustomObjectName(label)}`;
  type = type.replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 42);
  return { type, label, ...(item.design?{design:ItemDesigner.recipe(item.design)}:{}) };
}

function isCustomCellType(type) {
  return String(type || '').startsWith('custom-');
}

function customObjectForType(type) {
  return (state.customObjects || []).find(item => item.type === type) || null;
}

function addCustomObject(label) {
  const normalized = normalizeCustomObject({ label });
  if (!normalized) {
    setLiveStatusMessage('Enter a custom object name first.');
    return;
  }
  state.customObjects = Array.isArray(state.customObjects) ? state.customObjects : [];
  const exists = state.customObjects.some(item => item.type === normalized.type || item.label.toLowerCase() === normalized.label.toLowerCase());
  if (exists) {
    setLiveStatusMessage('That custom object already exists in the menu.');
    return;
  }
  state.customObjects.push(normalized);
  renderAll();
}

