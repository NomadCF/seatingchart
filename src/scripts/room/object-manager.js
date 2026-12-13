function renderCustomObjectManager() {
  const list = el('customObjectManagerList');
  if (!list) return;
  state.customObjects = Array.isArray(state.customObjects) ? state.customObjects.map(normalizeCustomObject).filter(Boolean) : [];
  if (!state.customObjects.length) {
    list.innerHTML = '<div class="hint">No custom right-click objects yet.</div>';
    return;
  }
  list.innerHTML = state.customObjects.map(item => `
        <div class="settings-object-row">
          <input value="${escapeHtml(item.label)}" data-custom-object-label="${escapeHtml(item.type)}" maxlength="28" aria-label="Custom object label" />
          <button type="button" class="tiny secondary" data-rename-custom-object="${escapeHtml(item.type)}">Save</button>
          <button type="button" class="tiny danger icon-button" data-delete-custom-object="${escapeHtml(item.type)}" aria-label="Delete custom object" title="Delete this custom object">🗑</button>
        </div>
      `).join('');
  applyTooltips(list);
}

function renameCustomObject(type, newLabel) {
  const item = state.customObjects.find(obj => obj.type === type);
  if (!item) return;
  const label = String(newLabel || '').trim().slice(0, 28);
  if (!label) {
    setLiveStatusMessage('Custom object name cannot be blank.');
    renderCustomObjectManager();
    return;
  }
  const duplicate = state.customObjects.some(obj => obj.type !== type && obj.label.toLowerCase() === label.toLowerCase());
  if (duplicate) {
    setLiveStatusMessage('Another custom object already uses that name.');
    renderCustomObjectManager();
    return;
  }
  item.label = label;
  renderAll();
  renderCustomObjectManager();
  setLiveStatusMessage(`Renamed custom object to ${label}.`);
}

function deleteCustomObject(type) {
  const item = state.customObjects.find(obj => obj.type === type);
  if (!item) return;
  showInAppConfirm(`Delete custom object "${item.label}"? Any cells using it will become empty space. An encrypted recovery snapshot will be kept.`, async () => {
    try{
      ClassroomTeam.assertFree();
      await Recycle.before('design');
      if(!state.customObjects.includes(item))return;
      ClassroomTeam.assertFree();
    }catch(err){setLiveStatusMessage(err.message);return;}
    pushUndoSnapshot('Delete custom object');
    state.customObjects = state.customObjects.filter(obj => obj.type !== type);
    Object.values(state.cells).forEach(cell => {
      if (cell.type === type) {
        cell.type = 'empty';
        cell.assignedStudentId = null;
        cell.manual = false;
        cell.anchorGroupIds = [];
      }
    });
    renderAll();
    renderCustomObjectManager();
    scheduleLinkedAutoSave();
    setLiveStatusMessage(`Deleted custom object ${item.label}.`);
  }, {
    title: 'Delete Custom Object?',
    confirmText: 'Delete Object',
    cancelText: 'Cancel'
  });
}

