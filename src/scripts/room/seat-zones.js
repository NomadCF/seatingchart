function zoneById(zoneId) {
  return (state.zones || []).find(zone => String(zone.id) === String(zoneId));
}

function zoneTagsHtml(cell, zoneMap = null) {
  const zones = (cell?.zoneIds || [])
    .map(zoneId => zoneMap ? zoneMap.get(String(zoneId)) : zoneById(zoneId))
    .filter(Boolean);
  if (!zones.length) return '';
  return `<div class="cell-zone-tags">${zones.map(zone => `<span class="zone-tag" title="Zone: ${escapeHtml(zone.name)}" style="border-color:${escapeHtml(zone.color)}"><span class="student-group-dot" style="background:${escapeHtml(zone.color)}"></span>${escapeHtml(zone.name)}</span>`).join('')}</div>`;
}

function renderZoneControls() {
  const select = el('zoneSelect');
  const groupZone = el('groupZoneSelect');
  const zones = Array.isArray(state.zones) ? state.zones : [];
  const html = '<option value="">No zone</option>' + zones.map(zone => `<option value="${escapeHtml(zone.id)}">${escapeHtml(zone.name)}</option>`).join('');
  if (select) select.innerHTML = html;
  if (groupZone) groupZone.innerHTML = html;
}

function saveSelectedCellsAsZone() {
  if (eyeModeBlocksGroupEditing() || eyeModeBlocksRoomEditing()) return blockEyeModeAction(eyeModeBlocksGroupEditing() ? 'group' : 'room');
  const keys = selectedCellKeysArray();
  if (!keys.length) { setLiveStatusMessage('Select one or more cells before saving a zone.'); return; }
  const name = String(el('zoneNameInput')?.value || '').trim() || `Zone ${state.zones.length + 1}`;
  const color = safeColor(el('zoneColorInput')?.value, defaultGroupColor(state.zones.length + 4));
  const zone = normalizeZoneRecord({ id: uid('zone'), name, color });
  state.zones = Array.isArray(state.zones) ? state.zones : [];
  state.zones.push(zone);
  keys.forEach(key => {
    const cell = state.cells[key];
    if (!cell) return;
    cell.zoneIds = Array.from(new Set([...(cell.zoneIds || []), zone.id]));
  });
  if (el('zoneNameInput')) el('zoneNameInput').value = '';
  renderAll();
  setLiveStatusMessage(`Saved zone "${zone.name}" for ${keys.length} cell(s).`);
}

function applyZoneToSelectedCells() {
  if (eyeModeBlocksGroupEditing() || eyeModeBlocksRoomEditing()) return blockEyeModeAction(eyeModeBlocksGroupEditing() ? 'group' : 'room');
  const zoneId = String(el('zoneSelect')?.value || '');
  const keys = selectedCellKeysArray();
  if (!zoneId || !keys.length) { setLiveStatusMessage('Choose a zone and select cells first.'); return; }
  keys.forEach(key => {
    const cell = state.cells[key];
    if (!cell) return;
    cell.zoneIds = Array.from(new Set([...(cell.zoneIds || []), zoneId]));
  });
  renderAll();
  setLiveStatusMessage(`Applied zone to ${keys.length} selected cell(s).`);
}

function clearZonesFromSelectedCells() {
  if (eyeModeBlocksGroupEditing() || eyeModeBlocksRoomEditing()) return blockEyeModeAction(eyeModeBlocksGroupEditing() ? 'group' : 'room');
  const keys = selectedCellKeysArray();
  if (!keys.length) { setLiveStatusMessage('Select cells first.'); return; }
  keys.forEach(key => { if (state.cells[key]) state.cells[key].zoneIds = []; });
  renderAll();
  setLiveStatusMessage(`Cleared zones from ${keys.length} selected cell(s).`);
}

