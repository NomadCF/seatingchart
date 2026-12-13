function renderCustomObjectMenus() {
  state.customObjects = Array.isArray(state.customObjects) ? state.customObjects.map(normalizeCustomObject).filter(Boolean) : [];
  const layoutTool = el('layoutTool');
  if (layoutTool) {
    const selectedValue = layoutTool.value;
    Array.from(layoutTool.querySelectorAll('option[data-custom-object-option]')).forEach(option => option.remove());
    state.customObjects.forEach(item => {
      const option = document.createElement('option');
      option.value = item.type;
      option.textContent = item.label;
      option.dataset.customObjectOption = 'true';
      layoutTool.appendChild(option);
    });
    if (Array.from(layoutTool.options).some(option => option.value === selectedValue)) layoutTool.value = selectedValue;
  }
  const container = el('customContextMenuItems');
  if (container) {
    if (!state.customObjects.length) {
      container.innerHTML = '<div class="context-menu-separator"></div><div class="context-menu-empty-note">Add custom room objects from Settings.</div>';
    } else {
      container.innerHTML = `<div class="context-menu-separator"></div>${state.customObjects.map(item => `<button type="button" data-menu-cell-type="${escapeHtml(item.type)}">${escapeHtml(item.label)}</button>`).join('')}`;
    }
  }
}

function showStudentGroupContextMenu(studentId, x, y) {
  const menu = el('studentGroupContextMenu');
  const title = el('studentGroupContextTitle');
  const items = el('studentGroupContextItems');
  const student = getStudent(studentId);
  if (!menu || !items || !student) return;
  const targetId = String(student.id);
  menu.dataset.studentId = targetId;
  title.textContent = studentDisplay(student);
  const editButton = `<button type="button" data-edit-student-id="${escapeHtml(targetId)}" title="Edit this student's first name, last name, nickname, grade, or ID.">Edit Student Information...</button><button type="button" data-edit-student-notes="${escapeHtml(targetId)}" title="Open categorized notes for this student.">📝 Student Notes...</button><div class="context-menu-separator"></div>`;
  if (eyeModeBlocksGroupEditing()) {
    items.innerHTML = editButton + '<div class="context-menu-empty-note">Group membership editing is disabled in the current Presentation Mode.</div>';
  } else if (!state.groups.length) {
    items.innerHTML = editButton + '<div class="context-menu-empty-note">No groups exist yet. Create a group first, then assign students here.</div>';
  } else {
    items.innerHTML = editButton + state.groups
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(group => {
        const inGroup = (group.studentIds || []).map(String).includes(targetId);
        const action = inGroup ? 'Remove from' : 'Add to';
        const check = inGroup ? '✓ ' : '';
        return `<button type="button" data-toggle-student-group="${escapeHtml(group.id)}" data-menu-student-id="${escapeHtml(targetId)}" title="${escapeHtml(action)} ${escapeHtml(studentDisplay(student))} ${inGroup ? 'from' : 'to'} ${escapeHtml(group.name)}."><span class="group-swatch" style="background:${escapeHtml(safeColor(group.color))}"></span><span>${check}${action} ${escapeHtml(group.name)}</span></button>`;
      })
      .join('');
  }
  applyTooltips(menu);
  menu.classList.add('show');
  const menuWidth = 285;
  const menuHeight = Math.min(menu.scrollHeight || 440, window.innerHeight - 20);
  const left = Math.min(x, window.innerWidth - menuWidth - 10);
  const top = Math.min(y, window.innerHeight - menuHeight - 10);
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;
}

function hideStudentGroupContextMenu() {
  const menu = el('studentGroupContextMenu');
  if (menu) menu.classList.remove('show');
}

function showCellContextMenu(cellKey, x, y) {
  const menu = el('cellContextMenu');
  const cell = state.cells[cellKey];
  if (!menu || !cell) return;
  menu.dataset.cellKey = cellKey;
  delete menu.dataset.freeformObjectId;
  const batchKeys = contextCellKeys(cellKey);
  const selectedTypes = batchKeys.map(key => state.cells[key]?.type).filter(Boolean);
  const sameSelectedType = selectedTypes.length && selectedTypes.every(type => type === selectedTypes[0]);
  const activeType = batchKeys.length > 1 ? (sameSelectedType ? selectedTypes[0] : '') : cell.type;
  el('cellContextTitle').textContent = batchKeys.length > 1 ? `${batchKeys.length} selected cells` : `Cell ${cell.row},${cell.col}`;
  const selectionNote = el('cellContextSelectionNote');
  if (selectionNote) {
    selectionNote.style.display = batchKeys.length > 1 ? 'block' : 'none';
    selectionNote.textContent = batchKeys.length > 1
      ? `${sameSelectedType ? `Current type: ${objectLabel(activeType)}. ` : 'Selected cells have mixed types. '}Chosen object applies to all selected cells.`
      : '';
  }
  renderCustomObjectMenus();
  menu.querySelectorAll('[data-menu-cell-type]').forEach(button => {
    const isCurrent = activeType && button.dataset.menuCellType === activeType;
    button.classList.toggle('current-selection', !!isCurrent);
    if (isCurrent) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  applyTooltips(menu);
  menu.classList.add('show');
  const menuWidth = 250;
  const menuHeight = Math.min(menu.scrollHeight || 560, window.innerHeight - 20);
  const left = Math.min(x, window.innerWidth - menuWidth - 10);
  const top = Math.min(y, window.innerHeight - menuHeight - 10);
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;
}

function hideCellContextMenu() {
  const menu = el('cellContextMenu');
  if (menu) {
    menu.classList.remove('show');
    delete menu.dataset.freeformObjectId;
  }
}

function showFreeformObjectContextMenu(objectId, x, y) {
  const menu = el('cellContextMenu');
  const obj = (state.freeformLayout?.objects || []).find(item => item.id === objectId);
  if (!menu || !obj) return;
  menu.dataset.freeformObjectId = objectId;
  menu.dataset.cellKey = '';
  const title = el('cellContextTitle');
  if (title) title.textContent = `Freeform ${objectLabel(obj.type)}`;
  const selectionNote = el('cellContextSelectionNote');
  if (selectionNote) {
    selectionNote.style.display = 'block';
    selectionNote.textContent = obj.type === 'seat' && obj.assignedStudentId
      ? 'Changing this freeform seat to another object will clear the student assignment for that object.'
      : 'Chosen object applies to this freeform item.';
  }
  renderCustomObjectMenus();
  menu.querySelectorAll('[data-menu-cell-type]').forEach(button => {
    const isCurrent = button.dataset.menuCellType === obj.type;
    button.classList.toggle('current-selection', !!isCurrent);
    if (isCurrent) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  applyTooltips(menu);
  menu.classList.add('show');
  const menuWidth = 250;
  const menuHeight = Math.min(menu.scrollHeight || 560, window.innerHeight - 20);
  const left = Math.min(x, window.innerWidth - menuWidth - 10);
  const top = Math.min(y, window.innerHeight - menuHeight - 10);
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;
}

function setFreeformObjectType(objectId, type) {
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  restoreFreeformGeometryFromCache();
  const obj = (state.freeformLayout?.objects || []).find(item => item.id === objectId);
  if (!obj) return false;
  if (obj.locked) return blockLockedSeatEditAction() && false;
  const nextType = String(type || 'empty');
  const wasSeat = obj.type === 'seat';
  obj.type = nextType;
  obj.label = nextType === 'seat' ? '' : objectLabel(nextType);
  obj.color = objectTypeColor(nextType);
  if (nextType !== 'seat') {
    const oldCellKey = obj.cellKey || '';
    obj.assignedStudentId = null;
    obj.manual = false;
    obj.anchorGroupIds = [];
    obj.zoneIds = [];
    obj.locked = false;
    if (oldCellKey && state.cells[oldCellKey]) applyCellTypeWithoutRender(oldCellKey, nextType);
  } else if (!wasSeat) {
    obj.width = Math.max(Number(obj.width) || DEFAULT_FREEFORM_SEAT_WIDTH, DEFAULT_FREEFORM_SEAT_WIDTH);
    obj.height = Math.max(Number(obj.height) || DEFAULT_FREEFORM_SEAT_HEIGHT, DEFAULT_FREEFORM_SEAT_HEIGHT);
    obj.anchorGroupIds = obj.anchorGroupIds || [];
    positionFreeformObjectWithoutOverlap(obj, { startX: obj.x, startY: obj.y });
    mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates: false });
  } else {
    mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates: false });
  }
  state.freeformLayout.objects = state.freeformLayout.objects.map((item, index) => item.id === obj.id ? normalizeFreeformObject(obj, index) : item);
  rememberFreeformGeometry(state.freeformLayout.objects || []);
  commitFreeformLayoutChange('freeform-context-type', { render: true, syncToGrid: false });
  setLiveStatusMessage(`Changed freeform object to ${objectLabel(nextType)}.`);
  return true;
}


