  function renderUndoHistory() {
    const list = el('undoHistoryList');
    if (!list) return;
    const labels = uiState.undoHistoryLabels || [];
    const redo = uiState.redoHistoryLabels || [];
    const rows = [];
    labels.slice(-25).reverse().forEach((item, idx) => rows.push({ type:'Undo', item, idx }));
    redo.slice(-25).reverse().forEach((item, idx) => rows.push({ type:'Redo', item, idx }));
    list.innerHTML = rows.length ? rows.map(row => `<div class="history-row"><div><strong>${escapeHtml(row.type)} checkpoint</strong><div class="muted">${escapeHtml(row.item.reason || 'Change')} · ${escapeHtml(new Date(row.item.at || Date.now()).toLocaleString())}</div></div><span class="pill">${escapeHtml(row.type)}</span></div>`).join('') : '<div class="hint">No undo or redo checkpoints captured yet.</div>';
  }

  function pushUndoSnapshot(reason = 'change') {
    const before = uiState.undoStack.length;
    pushUndoSnapshotCore(reason);
    if (uiState.undoStack.length > before) {
      uiState.undoHistoryLabels = uiState.undoHistoryLabels || [];
      uiState.undoHistoryLabels.push({ reason, at: new Date().toISOString() });
      if (uiState.undoHistoryLabels.length > 60) uiState.undoHistoryLabels.shift();
      uiState.redoHistoryLabels = [];
    }
  }
  function undoLastChange() {
    if(!canReplayPlannerHistory())return;
    const label = (uiState.undoHistoryLabels || []).pop();
    undoLastChangeCore();
    if (label) { uiState.redoHistoryLabels = uiState.redoHistoryLabels || []; uiState.redoHistoryLabels.push({ ...label, reason: `Redo: ${label.reason || 'Change'}`, at: new Date().toISOString() }); }
    renderUndoHistory();
  }
  function redoLastChange() {
    if(!canReplayPlannerHistory())return;
    const label = (uiState.redoHistoryLabels || []).pop();
    redoLastChangeCore();
    if (label) { uiState.undoHistoryLabels = uiState.undoHistoryLabels || []; uiState.undoHistoryLabels.push({ ...label, reason: label.reason || 'Redone change', at: new Date().toISOString() }); }
    renderUndoHistory();
  }

  function importState(json) {
    importStateCore(json);
  }

  async function importStateDirectFromText(text, sourceLabel = 'local save') {
    const { parsed } = await parseSupportedPayloadText(text, sourceLabel, { allowComponents: false });
    importStateCore(JSON.stringify(parsed));
    return parsed;
  }
