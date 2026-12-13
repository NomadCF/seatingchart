function addGroupAnchorWithoutRender(groupId, cellKey) {
  if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return false;
  const group = getGroup(groupId);
  const cell = state.cells[cellKey];
  if (!group || !cell || cell.type !== 'seat') return false;
  group.anchorSeats = group.anchorSeats || [];
  if (!group.anchorSeats.includes(cellKey)) group.anchorSeats.push(cellKey);
  cell.anchorGroupIds = cell.anchorGroupIds || [];
  if (!cell.anchorGroupIds.includes(groupId)) cell.anchorGroupIds.push(groupId);
  return true;
}


function removeAnchorFromCell(groupId, cellKey) {
  if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
  const group = getGroup(groupId);
  const cell = state.cells[cellKey];
  if (!cell) return;
  cell.anchorGroupIds = (cell.anchorGroupIds || []).filter(id => id !== groupId);
  if (group) group.anchorSeats = (group.anchorSeats || []).filter(key => key !== cellKey);
  renderAll();
}

function addStudentToZone(zoneId, studentId, shouldRender = true) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group') && false;
  const zone = zoneById(zoneId);
  const student = getStudent(studentId);
  if (!zone || !student) return false;
  zone.studentIds = Array.from(new Set([...(zone.studentIds || []).map(String), String(student.id)]));
  if (shouldRender) {
    renderAll();
    setLiveStatusMessage(`Added ${studentDisplay(student)} to zone "${zone.name}".`);
  }
  return true;
}

function removeStudentFromZone(zoneId, studentId, shouldRender = true) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group') && false;
  const zone = zoneById(zoneId);
  if (!zone) return false;
  zone.studentIds = (zone.studentIds || []).map(String).filter(id => id !== String(studentId));
  if (shouldRender) {
    renderAll();
    const student = getStudent(studentId);
    setLiveStatusMessage(`Removed ${student ? studentDisplay(student) : studentId} from zone "${zone.name}".`);
  }
  return true;
}

function attachGroupToZone(groupId, zoneId, shouldRender = true) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group') && false;
  const group = getGroup(groupId);
  const zone = zoneById(zoneId);
  if (!group || !zone) return false;
  group.zoneId = String(zone.id);
  zone.groupIds = Array.from(new Set([...(zone.groupIds || []).map(String), String(group.id)]));
  if (shouldRender) {
    renderAll();
    setLiveStatusMessage(`Attached group "${group.name}" to zone "${zone.name}".`);
  }
  return true;
}

function detachGroupFromZone(groupId, zoneId = null, shouldRender = true) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group') && false;
  const group = getGroup(groupId);
  const targetZoneId = String(zoneId || group?.zoneId || '');
  if (group && (!targetZoneId || String(group.zoneId || '') === targetZoneId)) group.zoneId = '';
  state.zones.forEach(zone => {
    if (!targetZoneId || String(zone.id) === targetZoneId) zone.groupIds = (zone.groupIds || []).map(String).filter(id => id !== String(groupId));
  });
  if (shouldRender) {
    renderAll();
    setLiveStatusMessage('Group detached from zone.');
  }
  return true;
}

function renameZone(zoneId) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  const zone = zoneById(zoneId);
  if (!zone) return;
  openTextInputModal({
    title: 'Rename Zone',
    label: 'Zone name',
    value: zone.name,
    confirmText: 'Save Zone',
    onConfirm: value => {
      zone.name = String(value || zone.name).trim().slice(0, 32) || zone.name;
      renderAll();
      setLiveStatusMessage(`Renamed zone to "${zone.name}".`);
    }
  });
}

function deleteZone(zoneId) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  const zone = zoneById(zoneId);
  if (!zone) return;
  showInAppConfirm(`Delete zone "${zone.name}" and remove it from all seats and groups?`, () => {
    state.zones = (state.zones || []).filter(item => String(item.id) !== String(zoneId));
    Object.values(state.cells).forEach(cell => { cell.zoneIds = (cell.zoneIds || []).filter(id => String(id) !== String(zoneId)); });
    (state.freeformLayout?.objects || []).forEach(obj => { obj.zoneIds = (obj.zoneIds || []).filter(id => String(id) !== String(zoneId)); });
    state.groups.forEach(group => { if (String(group.zoneId || '') === String(zoneId)) group.zoneId = ''; });
    renderAll();
    setLiveStatusMessage(`Deleted zone "${zone.name}".`);
  }, { title: 'Delete Zone?', confirmText: 'Delete Zone', cancelText: 'Cancel' });
}

