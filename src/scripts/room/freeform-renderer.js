function freeformObjectStudent(obj, lookups) {
  if (!obj || obj.type !== 'seat') return null;
  let studentId = obj.assignedStudentId || '';
  if (!studentId) {
    const cell = freeformSeatFallbackCell(obj);
    studentId = cell?.assignedStudentId || '';
  }
  return lookups.students.get(String(studentId || '')) || null;
}

function freeformObjectGroupDisplay(obj, student, lookups) {
  const cell = freeformSeatFallbackCell(obj);
  const studentGroups = student ? (lookups.groupsByStudent.get(String(student.id)) || []) : [];
  const anchorIds = Array.from(new Set([...(obj.anchorGroupIds || []), ...((!obj.anchorGroupIds || !obj.anchorGroupIds.length) ? (cell?.anchorGroupIds || []) : [])].map(String)));
  const anchors = anchorIds.map(id => lookups.groups.get(String(id))).filter(Boolean);
  const zoneIds = Array.from(new Set([...(obj.zoneIds || []), ...((!obj.zoneIds || !obj.zoneIds.length) ? (cell?.zoneIds || []) : [])].map(String)));
  const pseudoCell = { zoneIds };
  const studentGroupTitle = studentGroups.length
    ? `Student group colors: ${studentGroups.map(b => `${b.name} (${typeLabel(b.type)}, priority ${b.priority})`).join(' | ')}`
    : '';
  const anchorTitle = anchors.length
    ? `Seat reserved for: ${anchors.map(b => `${b.name} (${typeLabel(b.type)}, priority ${b.priority})`).join(' | ')}`
    : '';
  const primaryGroup = studentGroups[0] || anchors[0] || null;
  const chips = [
    ...studentGroups.map(b => `<span class="freeform-group-chip" title="Student group: ${escapeHtml(b.name)}"><span class="freeform-group-dot" style="background:${escapeHtml(b.color)}"></span>${escapeHtml(b.name)}</span>`),
    ...anchors.filter(anchor => !studentGroups.some(b => String(b.id) === String(anchor.id))).map(b => `<span class="freeform-group-chip reserved" title="Reserved for group: ${escapeHtml(b.name)}"><span class="freeform-group-dot" style="background:${escapeHtml(b.color)}"></span>${escapeHtml(b.name)}</span>`)
  ];
  return {
    studentGroups,
    anchors,
    zones: zoneIds.map(id => lookups.zones.get(String(id))).filter(Boolean),
    bars: '',
    primaryColor: primaryGroup ? safeColor(primaryGroup.color) : '',
    chipsHtml: chips.length ? `<div class="freeform-group-summary">${chips.join('')}</div>` : '',
    zonesHtml: zoneIds.length ? zoneTagsHtml(pseudoCell, lookups.zones) : '',
    titleText: [studentGroupTitle, anchorTitle, zoneIds.length ? `Zones: ${zoneIds.map(id => lookups.zones.get(String(id))?.name || id).join(', ')}` : ''].filter(Boolean).join(' | ')
  };
}

function freeformObjectLabel(obj, lookups) {
  if (!obj) return '';
  if (obj.type === 'seat') {
    const student = freeformObjectStudent(obj, lookups);
    return student ? studentDisplay(student) : (obj.label ? `${obj.label} · Unassigned seat` : 'Unassigned seat');
  }
  return obj.label || objectLabel(obj.type);
}

function freeformObjectInnerHtml(obj, lookups) {
  const student = freeformObjectStudent(obj, lookups);
  const locked = obj.locked || obj.manual;
  if (obj.type === 'seat') {
    const groupDisplay = freeformObjectGroupDisplay(obj, student, lookups);
    const seatLabel = String(obj.label || '').trim();
    const seatLabelHtml = seatLabel && !/^seat$/i.test(seatLabel) ? `<span class="pill subtle" title="${escapeHtml(seatLabel)}">${escapeHtml(seatLabel)}</span>` : '';
    return `
          ${groupDisplay.bars}
          <div class="freeform-object-title${student ? '' : ' placeholder'}">${student ? seatStudentHtml(student) : 'Unassigned'}</div>
          <div class="freeform-object-meta"><span class="pill freeform-type-pill">Seat</span>${seatLabelHtml}${groupDisplay.studentGroups.length ? `<span class="pill" title="${escapeHtml(groupDisplay.titleText)}">${groupDisplay.studentGroups.length} group${groupDisplay.studentGroups.length === 1 ? '' : 's'}</span>` : ''}${groupDisplay.anchors.length ? `<span class="pill" title="${escapeHtml(groupDisplay.titleText)}">${groupDisplay.anchors.length} reserved</span>` : ''}</div>
          ${groupDisplay.chipsHtml}
          ${groupDisplay.zonesHtml}
          <div class="freeform-object-actions no-print">
            ${student ? `<button class="tiny secondary" data-freeform-clear-seat="${escapeHtml(obj.id)}" title="Clear this student from the freeform seat." aria-label="Clear student from this freeform seat">Clear</button>` : ''}
            <button class="tiny secondary" data-freeform-lock="${escapeHtml(obj.id)}" title="${locked ? 'Unlock this freeform seat' : 'Lock this freeform seat'}" aria-label="${locked ? 'Unlock this freeform seat' : 'Lock this freeform seat'}">${locked ? 'Unlock' : 'Lock'}</button>
          </div>`;
  }
  return `
        <div class="freeform-object-title">${escapeHtml(obj.label || objectLabel(obj.type))}</div>
        <div class="freeform-object-meta"><span class="pill subtle freeform-type-pill">${escapeHtml(objectLabel(obj.type))}</span></div>
        <div class="freeform-object-actions no-print">
          <button class="tiny secondary" data-freeform-lock="${escapeHtml(obj.id)}" title="${locked ? 'Unlock this freeform object' : 'Lock this freeform object'}" aria-label="${locked ? 'Unlock this freeform object' : 'Lock this freeform object'}">${locked ? 'Unlock' : 'Lock'}</button>
        </div>`;
}

function syncFreeformToolbarState() {
  const selectedIds = uiState.freeformSelectedObjectIds || new Set();
  const selected = (state.freeformLayout?.objects || []).filter(obj => selectedIds.has(obj.id));
  const count = selected.length;
  const primary = selected[0] || null;
  const allLocked = count > 0 && selected.every(obj => obj.locked || obj.manual);
  const selectionStatus = el('freeformSelectionStatus');
  if (selectionStatus) {
    if (!count) selectionStatus.textContent = 'No object selected';
    else if (count>1&&selected.filter(o=>o.type==='table').length===1&&
      StudioModel.units({objects:selected}).length===1){
      const table=selected.find(o=>o.type==='table');
      selectionStatus.textContent=(table.label||'Table')+' · '+(count-1)+' attached';
    }
    else if (count === 1) selectionStatus.textContent = `${freeformObjectLabel(primary, buildLookupMaps())} selected`;
    else selectionStatus.textContent = `${count} selected`;
  }
  const lockBtn = el('lockFreeformObjectBtn');
  if (lockBtn) {
    lockBtn.disabled = !count;
    lockBtn.textContent = !count ? 'Lock' : count > 1 ? (allLocked ? 'Unlock Selected' : 'Lock / Unlock') : (primary?.locked || primary?.manual ? 'Unlock' : 'Lock');
    lockBtn.title = !count ? 'Select an object first.' : count > 1 ? 'Lock or unlock the current selection.' : (primary?.locked || primary?.manual ? 'Unlock the selected object.' : 'Lock the selected object.');
    lockBtn.setAttribute('aria-label', lockBtn.title);
  }
  const duplicateBtn = el('duplicateFreeformObjectBtn');
  const locked=StudioModel.locked(state.freeformLayout,selected);
  const unavailable=!count || locked || eyeModeBlocksRoomEditing();
  if (duplicateBtn) {
    duplicateBtn.disabled=unavailable;
    duplicateBtn.title=!count?'Select an object first':locked?'Unlock the selection first':'Copy furniture without student assignments';
  }
  const deleteBtn = el('deleteFreeformObjectBtn');
  if (deleteBtn) deleteBtn.disabled = unavailable;
  const rotateBtn = el('rotateFreeformObjectBtn');
  if (rotateBtn) {
    rotateBtn.disabled = unavailable;
    rotateBtn.title = count>1?'Rotate the whole selection 15 degrees':'Rotate 15 degrees';
  }
  ['toggleFreeformMinimapBtn','toggleFreeformMinimapInlineBtn'].forEach(id => {
    const minimapBtn = el(id);
    if (minimapBtn) {
      const visible = state.freeformLayout?.canvas?.showMinimap !== false;
      minimapBtn.textContent = visible ? 'Hide Minimap' : 'Show Minimap';
      minimapBtn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    }
  });
  const cleanViewBtn = el('toggleFreeformCleanViewBtn');
  if (cleanViewBtn) {
    const active = !!pageSettings().freeformCleanView;
    cleanViewBtn.textContent = active ? 'Exit Clean View' : 'Clean View';
    cleanViewBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function renderFreeformLayout() {
  restoreFreeformGeometryFromCache({ seedIfEmpty: true });
  const freeformRenderSnapshot = captureFreeformObjectStateSnapshot();
  ensureFreeformLayout();
  restoreFreeformGeometryFromCache();
  restoreFreeformObjectStateSnapshot(freeformRenderSnapshot, { includeAssignments: false });
  restoreFreeformGeometryFromCache();
  repairFreeformMissingAssignmentDetailsFromGrid();
  restoreFreeformObjectStateSnapshot(freeformRenderSnapshot, { includeAssignments: false });
  const grid = el('seatGrid');
  if (!grid) return;
  const layout = state.freeformLayout;
  const lookups = buildLookupMaps();
  const assignedIds = new Set();
  const seatCount = layout.objects.filter(obj => obj.type === 'seat').length;
  layout.objects.forEach(obj => {
    const student = freeformObjectStudent(obj, lookups);
    if (student) assignedIds.add(String(student.id));
  });
  grid.classList.add('freeform-canvas');
  grid.style.gridTemplateColumns = '';
  grid.style.gridAutoRows = '';
  grid.style.setProperty('--cell-height', 'auto');
  grid.style.width = `${layout.canvas.width}px`;
  grid.style.height = `${layout.canvas.height}px`;
  grid.style.backgroundSize = `${layout.canvas.gridSize}px ${layout.canvas.gridSize}px`;
  grid.style.transform = `scale(${freeformCanvasZoom(layout)})`;
  grid.style.transformOrigin = 'top left';
  syncFreeformCanvasStage(layout);
  const frontSide = freeformRoomFrontSide();
  grid.innerHTML = `<div class="freeform-room-marker front side-${frontSide}" aria-hidden="true">Front of Room</div>`;
  const fragment = document.createDocumentFragment();
  [...layout.objects].sort((a, b) => (Number(a.zIndex) || 1) - (Number(b.zIndex) || 1)).forEach(obj => {
    const node = document.createElement('div');
    const student = freeformObjectStudent(obj, lookups);
    const groupDisplay = obj.type === 'seat' ? freeformObjectGroupDisplay(obj, student, lookups) : null;
    const seatStateClass = obj.type === 'seat' ? (student ? ' assigned' : ' unassigned') : '';
    const groupClasses = groupDisplay ? [groupDisplay.studentGroups.length || groupDisplay.anchors.length ? 'has-groups' : '', groupDisplay.zones.length ? 'has-zones' : ''].filter(Boolean).join(' ') : '';
    node.className = `freeform-object ${obj.type}${seatStateClass}${obj.locked ? ' locked' : ''}${obj.groupId ? ' grouped' : ''}${uiState.freeformAuditObjectIds?.has?.(obj.id) ? ' audit-highlight' : ''}${groupClasses ? ' ' + groupClasses : ''}`;
    node.dataset.objectId = obj.id;
    node.dataset.type = obj.type;
    const degrees = ((Number(obj.rotation) || 0) % 360 + 360) % 360;
    node.classList.toggle('reverse-label', degrees > 90 && degrees < 270);
    node.style.setProperty('--desk-turn', -degrees+'deg');
    node.dataset.groupId = obj.groupId || '';
    node.style.left = `${obj.x}px`;
    node.style.top = `${obj.y}px`;
    node.style.width = `${obj.width}px`;
    node.style.height = `${obj.height}px`;
    node.style.zIndex = String(obj.zIndex || 1);
    node.style.background = obj.color || objectTypeColor(obj.type);
    if (groupDisplay?.primaryColor) node.style.borderColor = groupDisplay.primaryColor;
    node.style.transform = `rotate(${Number(obj.rotation) || 0}deg)`;
    node.title = `${freeformObjectLabel(obj, lookups)} · x ${Math.round(obj.x)}, y ${Math.round(obj.y)}${obj.rotation ? ` · ${obj.rotation}°` : ''}${groupDisplay?.titleText ? ` · ${groupDisplay.titleText}` : ''}`;
    node.innerHTML = `${freeformObjectInnerHtml(obj, lookups)}<button type="button" class="freeform-rotate-handle freeform-rotate-counterclockwise no-print" data-freeform-rotate="${escapeHtml(obj.id)}" data-freeform-rotate-direction="-1" aria-label="Rotate counterclockwise. Click for 15 degrees or drag for free rotation." title="Rotate counterclockwise 15°; drag for free rotation">⟲</button><button type="button" class="freeform-rotate-handle freeform-rotate-clockwise no-print" data-freeform-rotate="${escapeHtml(obj.id)}" data-freeform-rotate-direction="1" aria-label="Rotate clockwise. Click for 15 degrees or drag for free rotation." title="Rotate clockwise 15°; drag for free rotation">⟳</button><span class="freeform-resize-handle no-print" data-freeform-resize="${escapeHtml(obj.id)}" title="Resize"></span>`;
    if (obj.type === 'seat') {
      node.title += ' · Double-click with a mouse, or double-tap or press and hold on touch, to open seat settings.';
    }
    fragment.appendChild(node);
  });
  grid.appendChild(fragment);
  StudioDrawing.decorate(grid,layout);
  installFreeformEventDelegation(grid);
  grid.onclick = event => { if (uiState.suppressFreeformCanvasClick) { uiState.suppressFreeformCanvasClick = false; return; } if (!event.target.closest('.freeform-object')) selectFreeformObject(null); };
  grid.ondragover = event => { if (state.layoutMode === 'freeform') event.preventDefault(); };
  grid.ondrop = event => {
    if (state.layoutMode !== 'freeform') return;
    event.preventDefault();
    let data;
    try { data = JSON.parse(event.dataTransfer.getData('application/json')); } catch { return; }
    if (data.type === 'student') {
      setLiveStatusMessage('Drop students directly onto an existing freeform seat. Blank canvas drops do not create seats; use Add Object > Seat when you need another seat.');
    }
  };
  el('printStats').textContent = `${printChartMetaLine() || activeClassName()} · Classroom · ${state.students.length} students · ${seatCount} seats · ${assignedIds.size} assigned`;
  syncSeatDisplayControls();
  updateFreeformSelectionVisuals();
  document.querySelectorAll('.freeform-object[data-object-id]').forEach(node => node.classList.toggle('keyboard-freeform-selected', uiState.freeformSelectedObjectIds?.has(node.dataset.objectId)));
  syncFreeformToolbarState();
  ModernizationSuite?.enhanceRenderedWorkspace?.();
}

