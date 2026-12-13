function classFromCurrentComponentExport(parsed) {

  const source = assertSupportedComponentExport(parsed, 'component export');
  const incoming = source;
  if (source.kind === 'seating-chart-student-data') {
    return normalizeClassRecord({
      id: incoming.activeClassId || uid('import-class'),
      name: source.className || incoming.className || 'Imported Student Data',
      students: Array.isArray(source.students) ? source.students : [],
      groups: [],
      rows: state.rows,
      cols: state.cols,
      cells: {},
      zones: []
    });
  }
  if (source.kind === 'seating-chart-groups-config') {
    return normalizeClassRecord({
      id: incoming.activeClassId || uid('import-class'),
      name: source.className || 'Imported Group Config',
      students: [],
      groups: Array.isArray(source.groups) ? source.groups : [],
      zones: Array.isArray(source.zones) ? source.zones : [],
      rows: state.rows,
      cols: state.cols,
      cells: {}
    });
  }
  if (source.kind === 'seating-chart-room-layouts') {
    const room = source.currentRoom || {};
    return normalizeClassRecord({
      id: incoming.activeClassId || uid('import-class'),
      name: source.className || 'Imported Room Layout',
      students: [],
      groups: [],
      rows: room.rows || incoming.rows || state.rows,
      cols: room.cols || incoming.cols || state.cols,
      cells: room.cells || incoming.cells || {},
      layoutMode: room.layoutMode || incoming.layoutMode || 'grid',
      freeformLayout: room.freeformLayout || incoming.freeformLayout || null,
      customObjects: room.customObjects || incoming.customObjects || [],
      zones: room.zones || incoming.zones || []
    });
  }
  throw unsupportedFormatError('component export', `Unsupported component kind ${String(source.kind || 'missing')}.`);
}

function buildSelectiveRestoreDraft(parsed, sourceLabel = 'file', encrypted = false) {
  const root = parsed && typeof parsed === 'object' ? parsed : {};
  const fullSave = root.format === SAVE_DOCUMENT_FORMAT;
  if (fullSave) assertSupportedSaveDocument(root, sourceLabel);
  else assertSupportedComponentExport(root, sourceLabel);
  const rawClasses = fullSave ? root.classes : [classFromCurrentComponentExport(root)];
  const fullRestoreRecommended = fullSave;
  const classes = rawClasses.map(normalizeClassRecord);
  const activeClassId = fullSave ? root.activeClassId : classes[0]?.id || '';
  const roomTemplates = fullSave ? (root.roomTemplates || []).map(normalizeRoomTemplateRecord) : (root.kind === 'seating-chart-room-layouts' ? (root.roomTemplates || []).map(normalizeRoomTemplateRecord) : []);
  const pageSettings = fullSave ? root.pageSettings || null : null;
  const collaborationAccess = fullSave ? normalizeCollaborationAccess(root.collaborationAccess) : normalizeCollaborationAccess(null);
  const appSnapshotsFromFile = fullSave ? root.appSnapshots || [] : [];
  const preferences = fullSave && root.preferences && typeof root.preferences === 'object' ? root.preferences : null;
  return {
    sourceLabel,
    encrypted,
    parsed: root,
    exportedAt: root.exportedAt || root.createdAt || '',
    classes,
    activeClassId: classes.some(cls => cls.id === activeClassId) ? activeClassId : classes[0]?.id,
    roomTemplates,
    appSnapshots: appSnapshotsFromFile.map(normalizeAppSnapshotRecord).filter(Boolean),
    pageSettings: pageSettings ? mergeImportedPageSettings(pageSettings) : null,
    collaborationAccess,
    preferences,
    fullRestoreRecommended
  };
}

function closeSelectiveRestoreModal() {
  el('selectiveRestoreModal')?.classList.remove('show');
  uiState.restoreImportDraft = null;
}

function openSelectiveRestoreModal(draft) {
  uiState.restoreImportDraft = draft;
  const fullToggle = el('restoreAllClassesToggle');
  if (fullToggle) fullToggle.checked = !!draft.fullRestoreRecommended;
  renderSelectiveRestoreModal();
  el('selectiveRestoreModal')?.classList.add('show');
}

function restoreSourceClass() {
  const draft = uiState.restoreImportDraft;
  if (!draft) return null;
  const select = el('restoreSourceClassSelect');
  const selectedId = select?.value || draft.activeClassId || draft.classes[0]?.id;
  return draft.classes.find(cls => cls.id === selectedId) || draft.classes[0] || null;
}

function restoreItemLabel(kind, item) {
  if (!item) return '';
  if (kind === 'students') return `${studentDisplay(item)}${item.id ? ` (${item.id})` : ''}`;
  if (kind === 'groups') return `${item.name || item.id || 'Group'}${item.type ? ` • ${typeLabel(item.type)}` : ''}`;
  if (kind === 'zones') return item.name || item.id || 'Zone';
  if (kind === 'snapshots') return `${item.name || 'Snapshot'}${item.createdAt ? ` • ${formatSaveDate(item.createdAt)}` : ''}`;
  return item.name || item.id || '';
}

function renderRestoreItemList(kind, items) {
  if (!Array.isArray(items) || !items.length) return '<div class="restore-empty">Nothing in this file for this section.</div>';
  return `<div class="restore-section-actions"><button type="button" class="tiny secondary" data-restore-select-all="${kind}">All</button><button type="button" class="tiny secondary" data-restore-select-none="${kind}">None</button></div><div class="restore-item-list">${items.map(item => `<label class="restore-item"><input type="checkbox" data-restore-item="${kind}" value="${escapeHtml(item.id || item.name || '')}" checked /><span>${escapeHtml(restoreItemLabel(kind, item))}</span></label>`).join('')}</div>`;
}

function renderSelectiveRestoreModal() {
  const draft = uiState.restoreImportDraft;
  if (!draft) return;
  const classSelect = el('restoreSourceClassSelect');
  const priorSelected = classSelect?.value || draft.activeClassId || draft.classes[0]?.id || '';
  if (classSelect) {
    classSelect.innerHTML = draft.classes.map(cls => `<option value="${escapeHtml(cls.id)}" ${cls.id === priorSelected ? 'selected' : ''}>${escapeHtml(cls.name || cls.id)}</option>`).join('');
  }
  const source = restoreSourceClass() || draft.classes[0] || normalizeClassRecord({ name: 'Imported Data' });
  const summary = el('restoreSourceSummary');
  if (summary) {
    const parts = [
          `${draft.sourceLabel || 'File'}${draft.encrypted ? ' • encrypted' : ''}`,
          `${draft.classes.length} class${draft.classes.length === 1 ? '' : 'es'}`,
          `${source.students.length} students`,
          `${source.groups.length} groups`,
          `${source.zones.length} zones`,
          `${(source.snapshots || []).length} class snapshots`,
          `${(draft.appSnapshots || []).length} full-app snapshots`
    ];
    summary.textContent = `${parts.join(' • ')}. Choose full restore, or uncheck it to restore selected pieces into the current class.`;
  }
  const sections = el('restoreSections');
  if (sections) {
    sections.innerHTML = [
          `<section class="restore-section"><h3>Students</h3>${renderRestoreItemList('students', source.students || [])}</section>`,
          `<section class="restore-section"><h3>Groups / Config</h3>${renderRestoreItemList('groups', source.groups || [])}</section>`,
          `<section class="restore-section"><h3>Zones</h3>${renderRestoreItemList('zones', source.zones || [])}</section>`,
          `<section class="restore-section"><h3>Snapshots</h3>${renderRestoreItemList('snapshots', source.snapshots || [])}</section>`,
          `<section class="restore-section"><h3>Room layout</h3><label class="restore-item"><input id="restoreRoomLayoutToggle" type="checkbox" ${Object.keys(source.cells || {}).length ? 'checked' : ''} /><span>Rows, columns, cell types, room objects, reserved group seats, and zone tags. Existing student seat assignments are preserved only where still valid.</span></label></section>`
    ].join('');
  }
  if (el('restoreRoomTemplatesToggle')) el('restoreRoomTemplatesToggle').checked = !!draft.roomTemplates.length;
  if (el('restorePageSettingsToggle')) el('restorePageSettingsToggle').checked = !!draft.pageSettings;
  if (el('restoreAppSnapshotsToggle')) el('restoreAppSnapshotsToggle').checked = !!(draft.appSnapshots || []).length;
  if (el('restoreChartDetailsToggle')) el('restoreChartDetailsToggle').checked = !!Object.keys(source.chartMeta || {}).length;
  updateRestorePartialEnabled();
}

function updateRestorePartialEnabled() {
  const full = !!el('restoreAllClassesToggle')?.checked;
  el('restorePartialPanel')?.classList.toggle('disabled', full);
  const apply = el('applySelectiveRestoreBtn');
  if (apply) apply.textContent = full ? 'Restore Entire File' : 'Restore Selected';
}

function selectedRestoreIds(kind) {
  return Array.from(document.querySelectorAll(`[data-restore-item="${kind}"]:checked`)).map(node => String(node.value));
}

function upsertById(list, incoming, normalizer) {
  const output = Array.isArray(list) ? deepClone(list) : [];
  incoming.forEach(item => {
    const next = normalizer ? normalizer(item) : deepClone(item);
    const id = String(next.id || '');
    const index = output.findIndex(existing => String(existing.id || '') === id);
    if (index >= 0) output[index] = next;
    else output.push(next);
  });
  return output;
}

function layoutOnlyCellsFromImport(sourceCells = {}, existingCells = {}) {
  const output = {};
  Object.entries(sourceCells || {}).forEach(([key, cell]) => {
    const imported = normalizeCellsRecord({ [key]: cell })[key] || { row: 1, col: 1, type: 'seat', anchorGroupIds: [], zoneIds: [] };
    const existing = existingCells[key] || {};
    const assigned = imported.type==='seat' && existing.assignedStudentId && (state.students || []).some(student => String(student.id) === String(existing.assignedStudentId)) ? String(existing.assignedStudentId) : '';
    output[key] = {
      ...imported,
      comment:existing.comment||'',anchorGroupIds:existing.anchorGroupIds||[],
      assignedStudentId: assigned || null,
      manual: Boolean(assigned && existing.manual)
    };
  });
  return output;
}

function layoutOnlyFreeformFromImport(sourceLayout = null, existingLayout = null) {
  const imported = roomOnlyFreeformLayout(sourceLayout);
  const existing = normalizeFreeformLayout(existingLayout);
  const assignedIds=new Set();
  const seatIds=new Set(ClassroomEngine.seats(imported).map(o=>o.id));
  const existingById = new Map((existing.objects || []).map(obj => [String(obj.id), obj]));
  const existingByCell = new Map((existing.objects || []).filter(obj => obj.cellKey).map(obj => [String(obj.cellKey), obj]));
  const validStudents = new Set((state.students || []).map(student => String(student.id)));
  imported.objects = (imported.objects || []).map((obj, index) => {
    const normalized = normalizeFreeformObject(obj, index);
    const prior = existingById.get(String(normalized.id)) || (normalized.cellKey ? existingByCell.get(String(normalized.cellKey)) : null);
    const assigned = seatIds.has(normalized.id)&&!assignedIds.has(prior?.assignedStudentId)&&prior?.assignedStudentId && validStudents.has(String(prior.assignedStudentId)) ? String(prior.assignedStudentId) : null;
    if(assigned)assignedIds.add(assigned);
    return {
      ...normalized,
      comment:prior?.comment||'',anchorGroupIds:prior?.anchorGroupIds||[],
      assignedStudentId: assigned,
      manual: Boolean(assigned && prior?.manual),
      locked: Boolean(assigned && prior?.locked)
    };
  });
  imported.nextZ = Math.max(1, ...(imported.objects || []).map(obj => Number(obj.zIndex) || 1)) + 1;
  return imported;
}

function sanitizeActiveStateReferences() {
  const studentIds = new Set((state.students || []).map(student => String(student.id)));
  const zoneIds = new Set((state.zones || []).map(zone => String(zone.id)));
  const validSeatKeys = new Set(Object.entries(state.cells || {}).filter(([, cell]) => cell?.type === 'seat').map(([key]) => String(key)));
  state.groups = (state.groups || []).map((group, index) => {
    const next = normalizeGroupRecord(group, index);
    next.studentIds = next.studentIds.filter(id => studentIds.has(String(id)));
    next.anchorSeats = next.anchorSeats.filter(key => validSeatKeys.has(String(key)));
    if (next.zoneId && !zoneIds.has(String(next.zoneId))) next.zoneId = '';
    return next;
  });
  const normalizedGroupIds = new Set(state.groups.map(group => String(group.id)));
  state.zones = (state.zones || []).map((zone, index) => {
    const next = normalizeZoneRecord(zone, index);
    next.studentIds = next.studentIds.filter(id => studentIds.has(String(id)));
    next.groupIds = next.groupIds.filter(id => normalizedGroupIds.has(String(id)));
    state.groups.filter(group => String(group.zoneId || '') === String(next.id)).forEach(group => {
      if (!next.groupIds.includes(String(group.id))) next.groupIds.push(String(group.id));
    });
    return next;
  });
  Object.values(state.cells || {}).forEach(cell => {
    if (!cell) return;
    cell.anchorGroupIds = (cell.anchorGroupIds || []).map(String).filter(id => normalizedGroupIds.has(id));
    cell.zoneIds = (cell.zoneIds || []).map(String).filter(id => zoneIds.has(id));
    if (cell.assignedStudentId && !studentIds.has(String(cell.assignedStudentId))) {
      cell.assignedStudentId = null;
      cell.manual = false;
    }
  });
  (state.freeformLayout?.objects || []).forEach(obj => {
    obj.anchorGroupIds = (obj.anchorGroupIds || []).map(String).filter(id => normalizedGroupIds.has(id));
    obj.zoneIds = (obj.zoneIds || []).map(String).filter(id => zoneIds.has(id));
    if (obj.assignedStudentId && !studentIds.has(String(obj.assignedStudentId))) {
      obj.assignedStudentId = null;
      obj.manual = false;
      obj.locked = false;
    }
  });
}

function restoreEntireImportedFile() {
  const draft = uiState.restoreImportDraft;
  if (!draft || draft.parsed?.format !== SAVE_DOCUMENT_FORMAT) throw unsupportedFormatError('restore draft', 'Only a current full save can replace the complete application state.');
  const parsed = assertSupportedSaveDocument(draft.parsed, draft.sourceLabel || 'restore draft');
  uiState.saveIdentity = parsed.saveIdentity || null;
  uiState.previewSaveIdentity = null;
  state.classes = parsed.classes.map(normalizeClassRecord);
  state.activeClassId = parsed.activeClassId;
  state.roomTemplates = (parsed.roomTemplates || []).map(normalizeRoomTemplateRecord);
  state.collaborationAccess = normalizeCollaborationAccess(parsed.collaborationAccess);
  uiState.pageSettings = mergeImportedPageSettings(parsed.pageSettings || {});
  saveAppSnapshots((parsed.appSnapshots || []).map(normalizeAppSnapshotRecord));
  if (parsed.preferences?.dismissedHintKeys) saveDismissedHintKeys(new Set(parsed.preferences.dismissedHintKeys));
  applyClassToState(state.activeClassId);
  applyPageSettings(uiState.pageSettings, { skipRender: true, applyLoadDefaults: true });
  renderAll();
}

function applySelectedRestoreChanges(draft, source) {
  if(el('restoreRoomTemplatesToggle')?.checked&&draft.roomTemplates.some(r=>state.classes.some(c=>c.roomLink===r.id)))
    throw Error('Uncheck room templates to keep rooms linked to existing periods.');
  if(el('restoreRoomLayoutToggle')?.checked){
    ClassroomTeam.assertFree();
    ClassPeriods.validate(layoutOnlyFreeformFromImport(source.freeformLayout,state.freeformLayout));
  }
  const studentIds = new Set(selectedRestoreIds('students'));
  const groupIds = new Set(selectedRestoreIds('groups'));
  const zoneIds = new Set(selectedRestoreIds('zones'));
  const snapshotIds = new Set(selectedRestoreIds('snapshots'));
  state.students = upsertById(state.students, (source.students || []).filter(item => studentIds.has(String(item.id))), normalizeStudent);
  state.groups = upsertById(state.groups, (source.groups || []).filter(item => groupIds.has(String(item.id))), normalizeGroupRecord);
  state.zones = upsertById(state.zones, (source.zones || []).filter(item => zoneIds.has(String(item.id))), normalizeZoneRecord);
  if (el('restoreRoomLayoutToggle')?.checked) {
    state.rows = Number(source.rows) || state.rows || 5;
    state.cols = Number(source.cols) || state.cols || 6;
    state.layoutMode = source.layoutMode === 'freeform' ? 'freeform' : 'grid';
    state.customObjects = Array.isArray(source.customObjects) ? source.customObjects.map(normalizeCustomObject).filter(Boolean) : state.customObjects;
    state.cells = layoutOnlyCellsFromImport(source.cells || {}, state.cells || {});
    state.freeformLayout = layoutOnlyFreeformFromImport(source.freeformLayout, state.freeformLayout);
    ensureGrid();
    ClassPeriods.publish();
  }
  if (el('restoreChartDetailsToggle')?.checked) state.chartMeta = normalizeChartMeta(source.chartMeta || {});
  const selectedSnapshots = (source.snapshots || []).filter(item => snapshotIds.has(String(item.id))).map(normalizeSnapshotRecord);
  if (selectedSnapshots.length) {
    const current = activeClassRecord();
    if (current) current.snapshots = upsertById(current.snapshots || [], selectedSnapshots, normalizeSnapshotRecord);
  }
  if (el('restoreRoomTemplatesToggle')?.checked && draft.roomTemplates.length) {
    state.roomTemplates = upsertById(state.roomTemplates || [], draft.roomTemplates, normalizeRoomTemplateRecord);
  }
  if (el('restoreAppSnapshotsToggle')?.checked && (draft.appSnapshots || []).length) {
    saveAppSnapshots(upsertById(appSnapshots(), draft.appSnapshots, normalizeAppSnapshotRecord));
  }
  if (el('restorePageSettingsToggle')?.checked && draft.pageSettings) {
    uiState.pageSettings = mergePageSettings(draft.pageSettings);
    if (draft.preferences?.dismissedHintKeys) saveDismissedHintKeys(new Set(draft.preferences.dismissedHintKeys));
    applyPageSettings(uiState.pageSettings, { skipRender: true, applyLoadDefaults: true });
  }
  sanitizeActiveStateReferences();
  renderAll();
}

async function applySelectiveRestore() {
  const draft = uiState.restoreImportDraft;
  if (!draft) return;
  const source = restoreSourceClass();
  if (!source) return;
  const rollbackSaveIdentity = uiState.saveIdentity ? deepClone(uiState.saveIdentity) : null;
  const rollbackPreviewSaveIdentity = uiState.previewSaveIdentity ? deepClone(uiState.previewSaveIdentity) : null;
  const rollbackDocument = exportState('all');
  let snapshotCreated = false;
  try {
    pushUndoSnapshot('Before selective file restore');
    snapshotCreated = Boolean(await createAutoLockSnapshot('Before selective file restore'));
    if (el('restoreAllClassesToggle')?.checked) restoreEntireImportedFile();
    else applySelectedRestoreChanges(draft, source);
    closeSelectiveRestoreModal();
    updateSaveHealthPanel();
    setLiveStatusMessage(el('restoreAllClassesToggle')?.checked ? 'Entire file restored.' : 'Selected file contents restored.');
  } catch (error) {
    let rollbackError = null;
    try {
      importStateCore(rollbackDocument);
      uiState.saveIdentity = rollbackSaveIdentity;
      uiState.previewSaveIdentity = rollbackPreviewSaveIdentity;
    } catch (failure) {
      rollbackError = failure;
    }
    const restored = !rollbackError;
    WorkflowRecoveryV62.reportFailure({
      operation: 'Restore Imported Data',
      source: draft.sourceLabel || 'selected save file',
      error: rollbackError || error,
      dataChanged: !restored,
      snapshotCreated,
      remedy: restored
        ? 'The restore was rolled back safely. Review the selected sections and source file, then retry.'
        : 'The automatic rollback also failed. Do not save over existing backups; reload the page and restore the pre-restore snapshot or a downloaded backup.',
      retry: restored ? () => applySelectiveRestore() : null
    });
  }
}


