  function requirementOptions(studentId = '') {
    const zoneOptions = [...(state.zones || [])].sort((a,b) => a.name.localeCompare(b.name));
    const studentOptions = ClassroomState.roster('roll').filter(student => String(student.id) !== String(studentId)).sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
    return { zoneOptions, studentOptions };
  }

  function setMultiSelectValues(select, values) {
    const wanted = new Set((values || []).map(String));
    Array.from(select?.options || []).forEach(option => { option.selected = wanted.has(String(option.value)); });
  }

  function populateStudentRequirements(student) {
    const requirements = PeerRules.current(normalizeStudent(student || {}));
    const { zoneOptions, studentOptions } = requirementOptions(student?.id || '');
    const preferred = el('editRequirementPreferredZones');
    const excluded = el('editRequirementExcludedZones');
    const distance = el('editRequirementDistanceStudents');
    const zoneHtml = zoneOptions.map(zone => `<option value="${escapeHtml(zone.id)}">${escapeHtml(zone.name)}</option>`).join('');
    if (preferred) preferred.innerHTML = zoneHtml;
    if (excluded) excluded.innerHTML = zoneHtml;
    if (distance) distance.innerHTML = studentOptions.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(studentDisplay(item))}</option>`).join('');
    if (el('editRequirementFront')) el('editRequirementFront').value = requirements.front || 'none';
    if (el('editRequirementSide')) el('editRequirementSide').value = requirements.side || 'none';
    if (el('editRequirementNearTeacher')) el('editRequirementNearTeacher').checked = Boolean(requirements.nearTeacher);
    if (el('editRequirementAisle')) el('editRequirementAisle').checked = Boolean(requirements.aisle);
    if (el('editRequirementSurface')) el('editRequirementSurface').value = requirements.surface;
    if (el('editRequirementAda')) el('editRequirementAda').checked = Boolean(requirements.ada);
    if (el('editRequirementAwayDoor')) el('editRequirementAwayDoor').checked = Boolean(requirements.awayDoor);
    if (el('editRequirementAwayWindow')) el('editRequirementAwayWindow').checked = Boolean(requirements.awayWindow);
    setMultiSelectValues(preferred, requirements.preferredZoneIds);
    setMultiSelectValues(excluded, requirements.excludedZoneIds);
    setMultiSelectValues(distance, requirements.minDistanceStudentIds);
  }

  function readStudentRequirements(studentId = '') {
    return {
      front: el('editRequirementFront')?.value || 'none',
      side: el('editRequirementSide')?.value || 'none',
      nearTeacher: Boolean(el('editRequirementNearTeacher')?.checked),
      aisle: Boolean(el('editRequirementAisle')?.checked),
      surface: el('editRequirementSurface')?.value || 'any',
      ada: Boolean(el('editRequirementAda')?.checked),
      awayDoor: Boolean(el('editRequirementAwayDoor')?.checked),
      awayWindow: Boolean(el('editRequirementAwayWindow')?.checked),
      preferredZoneIds: selectedOptionValues(el('editRequirementPreferredZones')),
      excludedZoneIds: selectedOptionValues(el('editRequirementExcludedZones')),
      preferredStudentIds:(getStudent(studentId)?.requirements?.preferredStudentIds||[])
        .filter(id=>!selectedOptionValues(el('editRequirementDistanceStudents')).includes(id)),
      minDistanceStudentIds: selectedOptionValues(el('editRequirementDistanceStudents')).filter(id => id !== String(studentId))
    };
  }

  function requirementCount(student) {
    const r = normalizeStudent(student || {}).requirements;
    return [r.front !== 'none', r.side !== 'none', r.nearTeacher, r.aisle, r.ada, r.surface!=='any', r.awayDoor, r.awayWindow, r.preferredZoneIds.length, r.excludedZoneIds.length, r.minDistanceStudentIds.length, r.preferredStudentIds.length].reduce((sum, value) => sum + (value ? 1 : 0), 0);
  }

  function studentRequirementPills(student) {
    const count = requirementCount(student);
    return count ? `<span class="pill special" title="${count} individual seating requirement${count === 1 ? '' : 's'}">${count} requirement${count === 1 ? '' : 's'}</span>` : '';
  }
