  function placementExplanation(studentId, cellKey) {
    const student = getStudent(studentId);
    const cell = state.cells[cellKey];
    if (!student || !cell) return { summary: 'Placement information is unavailable.', items: [] };
    const details = [];
    requirementScore(studentId, cell, details);
    const groups = studentGroups(studentId);
    groups.forEach(group => {
      const members = (group.studentIds || []).filter(id => String(id) !== String(studentId)).map(assignedSeatForStudent).filter(Boolean);
      const priority = Number(group.priority || 1);
      if (group.type === 'together' && members.length) {
        const d = Math.min(...members.map(other => distance(cell, other)));
        details.push({ kind: d <= 2 ? 'good' : 'warn', text: `${group.name}: the nearest group member is ${d <= 2 ? 'nearby' : 'farther away than preferred'} (priority ${priority}).` });
      } else if (['avoid','spread'].includes(group.type) && members.length) {
        const d = Math.min(...members.map(other => distance(cell, other)));
        details.push({ kind: d >= 3 ? 'good' : 'bad', text: `${group.name}: the nearest separated member is ${d >= 3 ? 'far enough away' : describeRuleSeparation(d)} (priority ${priority}).` });
      } else if (group.type === 'zone' && group.zoneId) {
        const inZone = (cell.zoneIds || []).includes(String(group.zoneId));
        details.push({ kind: inZone ? 'good' : 'warn', text: `${group.name}: ${inZone ? 'inside' : 'outside'} preferred zone ${zoneById(group.zoneId)?.name || group.zoneId}.` });
      } else {
        details.push({ kind: 'neutral', text: `${group.name}: ${typeLabel(group.type)} rule with priority ${priority}.` });
      }
    });
    if (cell.manual) details.unshift({ kind: 'good', text: 'This seat is manually locked, so generation preserves it.' });
    if ((cell.anchorGroupIds || []).length) details.unshift({ kind: 'good', text: `This seat is reserved for ${(cell.anchorGroupIds || []).map(id => getGroup(id)?.name || id).join(', ')}.` });
    if (!details.length) details.push({ kind: 'neutral', text: 'No individual requirements or group rules affect this placement.' });
    return { summary: `${studentDisplay(student)} is in Seat ${cell.row},${cell.col}.`, items: details };
  }

  function openPlacementWhy(studentId, cellKey) {
    const result = placementExplanation(studentId, cellKey);
    if (el('placementWhySummary')) el('placementWhySummary').textContent = result.summary;
    if (el('placementWhyList')) el('placementWhyList').innerHTML = result.items.map(item => `<li class="${escapeHtml(item.kind || 'neutral')}">${escapeHtml(item.text)}</li>`).join('');
    el('placementWhyModal')?.classList.add('show');
  }

  function enhanceSeatExplanations() {
    document.querySelectorAll('.cell[data-cell-key]').forEach(node => {
      const key = node.dataset.cellKey;
      const cell = state.cells[key];
      if (!cell?.assignedStudentId) return;
      const actions = node.querySelector('.cell-actions');
      if (!actions || actions.querySelector('[data-placement-why]')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tiny ghost seat-why-btn no-print';
      button.dataset.placementWhy = cell.assignedStudentId;
      button.dataset.cellKey = key;
      button.textContent = 'Why?';
      button.title = 'Explain the rules and requirements affecting this placement.';
      actions.appendChild(button);
    });
    document.querySelectorAll('.freeform-object[data-object-id]').forEach(node => {
      const obj = (state.freeformLayout?.objects || []).find(item => item.id === node.dataset.objectId);
      if (!obj?.assignedStudentId || !obj.cellKey) return;
      const actions = node.querySelector('.freeform-object-actions');
      if (!actions || actions.querySelector('[data-placement-why]')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tiny ghost seat-why-btn no-print';
      button.dataset.placementWhy = obj.assignedStudentId;
      button.dataset.cellKey = obj.cellKey;
      button.textContent = 'Why?';
      actions.appendChild(button);
    });
  }
