function openRoomTemplateModal() {
  renderRoomTemplateList();
  const modal = el('roomTemplateModal');
  if (modal) modal.classList.add('show');
}

function closeRoomTemplateModal() {
  const modal = el('roomTemplateModal');
  if (modal) modal.classList.remove('show');
}

function roomOnlyFreeformLayout(layout = null) {
  const cleaned = normalizeFreeformLayout(layout);
  cleaned.roomHistory=[];
  cleaned.activityLayouts=cleaned.testingMode=cleaned.stationRotations=null;
  cleaned.objects = (cleaned.objects || []).map((obj, index) => ({
    ...normalizeFreeformObject(obj, index),
    comment:'',assignedStudentId: null,
    manual: false,
    locked: false,
    anchorGroupIds: [],
    zoneIds: Array.isArray(obj.zoneIds) ? [...obj.zoneIds] : []
  }));
  cleaned.nextZ = Math.max(1, ...(cleaned.objects || []).map(obj => Number(obj.zIndex) || 1)) + 1;
  return cleaned;
}

function geometryZones(zones){
  return (zones||[]).map((z,index)=>normalizeZoneRecord({id:z.id,name:z.name,color:z.color},index));
}
function geometryTemplate(template){
  const x=normalizeRoomTemplateRecord(template);
  return normalizeRoomTemplateRecord({id:x.id,name:x.name,rows:x.rows,cols:x.cols,layoutMode:x.layoutMode,
    cells:Object.fromEntries(Object.entries(x.cells).map(([key,v])=>[key,{type:v.type,row:v.row,col:v.col,zoneIds:v.zoneIds}])),
    freeformLayout:roomOnlyFreeformLayout(x.freeformLayout),customObjects:x.customObjects,zones:geometryZones(x.zones)});
}

function saveRoomTemplate() {
  const name = String(el('roomTemplateNameInput')?.value || '').trim() || `Room Template ${new Date().toLocaleDateString()}`;
  const cleanedCells = {};
  Object.entries(state.cells || {}).forEach(([key, cell]) => {
    cleanedCells[key] = { row: cell.row, col: cell.col, type: cell.type, assignedStudentId: null, manual: false, anchorGroupIds: [], zoneIds: Array.isArray(cell.zoneIds) ? [...cell.zoneIds] : [] };
  });
  state.roomTemplates = Array.isArray(state.roomTemplates) ? state.roomTemplates : [];
  state.roomTemplates.unshift(normalizeRoomTemplateRecord({ id: uid('room-template'), name, rows: state.rows, cols: state.cols, cells: cleanedCells, layoutMode: state.layoutMode, freeformLayout: roomOnlyFreeformLayout(state.freeformLayout), zones: geometryZones(state.zones), customObjects: state.customObjects }));
  const linked=new Set(state.classes.map(c=>c.roomLink));
  state.roomTemplates=state.roomTemplates.filter((r,i)=>i<40||linked.has(r.id));
  if (el('roomTemplateNameInput')) el('roomTemplateNameInput').value = '';
  renderRoomTemplateList();
  setLiveStatusMessage(`Room template saved: ${name}.`);
}

function renderRoomTemplateList() {
  const list = el('roomTemplateList');
  if (!list) return;
  const items = Array.isArray(state.roomTemplates) ? state.roomTemplates : [];
  if (!items.length) {
    list.innerHTML = '<div class="hint">No room templates saved yet.</div>';
    return;
  }
  list.innerHTML = items.map(item => `
        <div class="settings-list-row">
          <div class="settings-list-main"><strong>${escapeHtml(item.name)}</strong><div class="muted">${item.layoutMode === 'freeform' ? 'room' : `${item.rows} rows x ${item.cols} columns`}</div></div>
          <div class="button-row"><button class="tiny secondary" data-apply-room-template="${escapeHtml(item.id)}" type="button">Apply</button><button class="tiny danger icon-button" data-delete-room-template="${escapeHtml(item.id)}" type="button" aria-label="Delete room template" title="Delete this room template">🗑</button></div>
        </div>
      `).join('');
}

function applyRoomTemplate(templateId) {
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  const template = (state.roomTemplates || []).find(item => item.id === templateId);
  if (!template) return;
  const layout=roomOnlyFreeformLayout(template.freeformLayout);
  try { ClassroomTeam.assertFree();ClassPeriods.validate(layout); }
  catch(e){setLiveStatusMessage(e.message);return;}
  pushUndoSnapshot('Before applying room template');
  state.rows = template.rows;
  state.cols = template.cols;
  state.layoutMode = template.layoutMode === 'freeform' ? 'freeform' : 'grid';
  state.customObjects = [...new Map([...deepClone(template.customObjects||[]),...state.customObjects].map(o=>[o.type,o])).values()];
  state.zones = geometryZones(template.zones);
  state.cells = normalizeCellsRecord(template.cells || {});
  state.freeformLayout = layout;
  Object.values(state.cells).forEach(cell => { cell.assignedStudentId = null; cell.manual = false; cell.anchorGroupIds = []; });
  state.groups.forEach(group => group.anchorSeats = []);
  resetFreeformGeometryCache();
  ensureGrid();
  ClassPeriods.publish();
  renderAll();
  closeRoomTemplateModal();
  setLiveStatusMessage(`Applied room template: ${template.name}.`);
}

function deleteRoomTemplate(templateId) {
  if(state.classes.some(c=>c.roomLink===templateId)){setLiveStatusMessage('Unlink periods before deleting their room.');return;}
  pushUndoSnapshot('Before deleting a room template');
  state.roomTemplates = (state.roomTemplates || []).filter(item => item.id !== templateId);
  renderRoomTemplateList();
}

