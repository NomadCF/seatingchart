function renderGrid() {
  ensureGrid();
  if (state.layoutMode === 'freeform') return renderFreeformLayout();
  releaseFreeformCanvasStage();
  const grid = el('seatGrid');
  grid.classList.remove('freeform-canvas');
  grid.style.width = '';
  grid.style.height = '';
  grid.style.backgroundSize = '';
  grid.style.transform = '';
  grid.style.transformOrigin = '';
  const lookups = buildLookupMaps();
  let seatCount = 0;
  const assignedIds = new Set();
  const calculatedCellHeight = uiState.designMode ? designCellHeight() : calculateCellHeight(lookups);
  const baseCellWidth = Number.parseFloat(getComputedStyle(document.body).getPropertyValue('--cell-width')) || 112;
  const scaledCellWidth = uiState.designMode ? designCellWidth() : Math.round(baseCellWidth * gridViewScale());
  grid.style.setProperty('--cell-width', `${scaledCellWidth}px`);
  grid.style.setProperty('--cell-height', `${calculatedCellHeight}px`);
  grid.style.gridTemplateColumns = `repeat(${state.cols}, var(--cell-width))`;
  grid.innerHTML = '';
  const fragment = document.createDocumentFragment();
  for (let r = 1; r <= state.rows; r++) {
    for (let c = 1; c <= state.cols; c++) {
      const cellKey = keyOf(r, c);
      const cell = state.cells[cellKey];
      if (cell.type === 'seat') seatCount++;
      if (cell.assignedStudentId) assignedIds.add(String(cell.assignedStudentId));
      const student = lookups.students.get(String(cell.assignedStudentId || ''));
      const anchors = (cell.anchorGroupIds || []).map(id => lookups.groups.get(String(id))).filter(Boolean);
      const groupsForStudent = student ? (lookups.groupsByStudent.get(String(student.id)) || []) : [];
      const visualGroups = [];
      groupsForStudent.forEach(group => visualGroups.push({ group, kind: 'Student group' }));
      anchors.forEach(group => {
        if (!visualGroups.some(item => item.group.id === group.id)) visualGroups.push({ group, kind: 'Seat reserved for group' });
      });
      const studentGroupTitle = groupsForStudent.length
        ? `Student group colors: ${groupsForStudent.map(b => `${b.name} (${typeLabel(b.type)}, priority ${b.priority})`).join(' | ')}`
        : '';
      const anchorTitle = anchors.length
        ? `Seat reserved for: ${anchors.map(b => `${b.name} (${typeLabel(b.type)}, priority ${b.priority})`).join(' | ')}`
        : '';
      const studentGroupBar = groupsForStudent.length
        ? `<div class="group-color-bar" title="${escapeHtml(studentGroupTitle)}">${groupsForStudent.map(b => `<span style="background:${escapeHtml(b.color)}"></span>`).join('')}</div>`
        : '';
      const anchorGroupBar = anchors.length
        ? `<div class="group-color-bar reserved" title="${escapeHtml(anchorTitle)}">${anchors.map(b => `<span style="background:${escapeHtml(b.color)}"></span>`).join('')}</div>`
        : '';
      const div = document.createElement('div');
      const groupClasses = [visualGroups.length ? 'has-groups' : '', groupsForStudent.length ? 'has-student-groups' : '', anchors.length ? 'has-anchor-groups' : '', isCustomCellType(cell.type) ? 'custom-object' : ''].filter(Boolean).join(' ');
      div.className = `cell ${cell.type}${cell.type === 'seat' && !student ? ' unassigned-seat' : ''}${groupClasses ? ' ' + groupClasses : ''}`;
      if (visualGroups.length) div.style.setProperty('--primary-group-color', safeColor(visualGroups[0].group.color));
      div.dataset.cellKey = cellKey;
      if (uiState.designMode) div.dataset.designTooltip = `Defined as: ${objectLabel(cell.type)}${(cell.zoneIds || []).length ? ' | Zones: ' + (cell.zoneIds || []).map(id => lookups.zones.get(String(id))?.name || id).join(', ') : ''} (row ${r}, column ${c})`;
      if (uiState.selectedCellKeys.has(cellKey)) div.classList.add('multi-selected');
      if (uiState.designMode) {
        const designLabel = objectLabel(cell.type);
        div.innerHTML = `<div class="design-cell-label" title="${escapeHtml(designLabel)} at row ${r}, column ${c}">${escapeHtml(designLabel)}</div>`;
      } else {
        const anchorDots = anchors.map(anchor => `<span class="anchor-dot" style="background:${escapeHtml(anchor.color)}" title="Reserved for ${escapeHtml(anchor.name)}"></span>`).join('');
        div.innerHTML = `
              ${studentGroupBar}${anchorGroupBar}${zoneTagsHtml(cell, lookups.zones)}
              <div class="cell-label">
                <span>${r},${c}</span>
                <span class="cell-status"><span class="cell-type-label">${escapeHtml(objectLabel(cell.type))}</span> ${cell.manual ? '<span class="pill locked" title="This student is locked here and randomize will not move them.">Locked</span>' : ''} ${anchorDots}</span>
              </div>
              ${cell.type === 'seat' ? `
                <div class="seat-person" ${student ? `${eyeModeBlocksSeatEditing() ? '' : 'draggable="true"'} data-seat-student-id="${escapeHtml(student.id)}" data-source-cell="${cellKey}" title="${eyeModeBlocksSeatEditing() ? 'Presentation mode blocks seat moves until it is exited.' : `Drag ${escapeHtml(studentDisplay(student))} to another seat. If the target is occupied, the two students swap.`}"` : ''}>${seatStudentHtml(student)}</div>
                <div class="cell-actions">
                  ${student ? `<button class="tiny ${cell.manual ? 'ghost' : 'secondary'}" data-toggle-seat-lock="${cellKey}" title="${cell.manual ? 'Unlock this student so Generate and Randomize may move them again.' : 'Lock this student to this seat so Generate and Randomize will not move them.'}">${cell.manual ? 'Unlock' : 'Lock'}</button>` : ''}
                  ${student ? `<button class="tiny secondary" data-clear-seat="${cellKey}" title="Remove this student from this seat and return them to the unassigned list.">Clear</button>` : ''}
                  ${anchors.length ? `<button class="tiny secondary" data-clear-anchor-seat="${cellKey}" title="Remove all group reservations from this seat.">Anchors</button>` : ''}
                  <button class="tiny danger" data-block-seat="${cellKey}" title="Turn this seat into a blocked space. Any assignment here is removed first.">Block</button>
                </div>
              ` : `
                <div class="seat-empty">${escapeHtml(objectLabel(cell.type))}${cell.type === 'blocked' ? '<span class="blocked-note">Assignments blocked</span>' : ''}</div>
                <div class="cell-actions">${cell.type === 'blocked' ? `<button class="tiny secondary wide" data-make-seat="${cellKey}" title="Convert this blocked cell back into an assignable seat.">Make Seat</button>` : ''}</div>
              `}
            `;
      }
      if (cell.type === 'seat' && !uiState.designMode) {
        div.title = `${div.title ? `${div.title} · ` : ''}Double-click with a mouse, or double-tap or press and hold on touch, to open seat settings.`;
      }
      fragment.appendChild(div);
    }
  }
  grid.appendChild(fragment);
  el('printStats').textContent = `${printChartMetaLine() || activeClassName()} · ${state.students.length} students · ${seatCount} seats · ${assignedIds.size} assigned`;
  syncSeatDisplayControls();
  requestAnimationFrame(() => {
    normalizeCellHeight(calculatedCellHeight);
    requestAnimationFrame(() => normalizeCellHeight(calculatedCellHeight));
  });
}

function normalizeCellHeight(minHeight) {
  const grid = el('seatGrid');
  if (!grid) return;
  const cells = Array.from(grid.querySelectorAll('.cell'));
  if (!cells.length) return;
  const floor = uiState.designMode ? Math.max(designCellHeight(), Number(minHeight) || designCellHeight()) : Math.max(normalCellFloor(), Number(minHeight) || normalCellFloor());

   
  grid.style.gridAutoRows = 'auto';
  grid.style.setProperty('--cell-height', `${floor}px`);
  cells.forEach(cell => {
    cell.style.minHeight = `${floor}px`;
    cell.style.height = 'auto';
  });

   
  void grid.offsetHeight;
  const tallest = cells.reduce((max, cell) => {
    const rectHeight = cell.getBoundingClientRect().height;
    const scrollHeight = cell.scrollHeight;
    return Math.max(max, rectHeight, scrollHeight);
  }, floor);
  const finalHeight = Math.ceil(Math.max(floor, tallest)) + 4;
  grid.style.setProperty('--cell-height', `${finalHeight}px`);
  grid.style.gridAutoRows = 'var(--cell-height)';
  cells.forEach(cell => {
    cell.style.minHeight = `${finalHeight}px`;
    cell.style.height = `${finalHeight}px`;
  });
}

function objectLabel(type) {
  if (BUILT_IN_OBJECT_LABELS[type]) return BUILT_IN_OBJECT_LABELS[type];
  const custom = customObjectForType(type);
  if (custom) return custom.label;
  if (isCustomCellType(type)) return String(type).replace(/^custom-/, '').replace(/-/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
  return type;
}

