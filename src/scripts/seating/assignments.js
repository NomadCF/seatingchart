function cleanupInvalidAssignmentsAndAnchors() {
  const studentIds = new Set(state.students.map(student => student.id));
  const groupIds = new Set(state.groups.map(group => group.id));
  const validSeatKeys = new Set(Object.entries(state.cells).filter(([, cell]) => cell.type === 'seat').map(([key]) => key));
  const zoneIds = new Set((state.zones || []).map(zone => zone.id));

  Object.values(state.cells).forEach(cell => {
    if (cell.type !== 'seat') {
      cell.assignedStudentId = null;
      cell.manual = false;
      cell.anchorGroupIds = [];
      cell.zoneIds = (cell.zoneIds || []).filter(id => zoneIds.has(id));
      return;
    }
    if (cell.assignedStudentId && !studentIds.has(cell.assignedStudentId)) {
      cell.assignedStudentId = null;
      cell.manual = false;
    }
    cell.anchorGroupIds = (cell.anchorGroupIds || []).filter(id => groupIds.has(id));
    cell.zoneIds = (cell.zoneIds || []).filter(id => zoneIds.has(id));
  });

  if (state.freeformLayout && Array.isArray(state.freeformLayout.objects)) {
    state.freeformLayout.objects = state.freeformLayout.objects.map((obj, index) => normalizeFreeformObject(obj, index)).filter(Boolean);
    state.freeformLayout.objects.forEach(obj => {
      obj.color = safeColor(obj.color, objectTypeColor(obj.type));
      obj.anchorGroupIds = (obj.anchorGroupIds || []).filter(id => groupIds.has(id));
      obj.zoneIds = (obj.zoneIds || []).filter(id => zoneIds.has(id));
      if (obj.type !== 'seat') {
        obj.assignedStudentId = null;
        obj.manual = false;
        obj.anchorGroupIds = [];
        obj.zoneIds = [];
      } else if (obj.assignedStudentId && !studentIds.has(obj.assignedStudentId)) {
        obj.assignedStudentId = null;
        obj.manual = false;
        obj.locked = false;
      }
    });
  }

  state.groups.forEach((group, index) => {
    group.color = safeColor(group.color, defaultGroupColor(index));
    group.anchorSeats = (group.anchorSeats || []).filter(key => validSeatKeys.has(key));
    if (group.zoneId && !zoneIds.has(String(group.zoneId))) group.zoneId = '';
    group.anchorSeats.forEach(key => {
      const cell = state.cells[key];
      if (cell && cell.type === 'seat') {
        cell.anchorGroupIds = cell.anchorGroupIds || [];
        if (!cell.anchorGroupIds.includes(group.id)) cell.anchorGroupIds.push(group.id);
      }
    });
  });
  state.zones = (state.zones || []).map((zone, index) => normalizeZoneRecord(zone, index)).filter(zone => zoneIds.has(zone.id));
  state.zones.forEach(zone => {
    zone.studentIds = (zone.studentIds || []).map(String).filter(id => studentIds.has(id));
    zone.groupIds = Array.from(new Set([...(zone.groupIds || []).map(String), ...state.groups.filter(group => String(group.zoneId || '') === String(zone.id)).map(group => String(group.id))])).filter(id => groupIds.has(id));
  });
}

function distance(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function seatCells() {
  return Object.values(state.cells).filter(cell => cell.type === 'seat');
}

function assignedSeatForStudent(studentId) {
  return Object.values(state.cells).find(cell => cell.assignedStudentId === studentId) || null;
}

function assignedSeatsByStudent() {
  const seats = new Map();
  Object.values(state.cells).forEach(cell => {
    const studentId = cell.assignedStudentId;
    if (studentId && !seats.has(String(studentId))) seats.set(String(studentId), cell);
  });
  return seats;
}

function assignedStudentIds() {
  const ids = new Set(Object.values(state.cells).map(c => c.assignedStudentId).filter(Boolean).map(String));
  (state.freeformLayout?.objects || []).forEach(obj => {
    if (obj?.type === 'seat' && obj.assignedStudentId) ids.add(String(obj.assignedStudentId));
  });
  return ids;
}

function removeStudentFromCells(studentId) {
  Object.values(state.cells).forEach(cell => {
    if (cell.assignedStudentId === studentId) {
      cell.assignedStudentId = null;
      cell.manual = false;
    }
  });
  if (state.freeformLayout && Array.isArray(state.freeformLayout.objects)) {
    state.freeformLayout.objects.forEach(obj => {
      if (obj.type === 'seat' && obj.assignedStudentId === studentId) {
        obj.assignedStudentId = null;
        obj.manual = false;
        obj.locked = false;
      }
    });
  }
}

function affectedStudentIdsForMove(studentId, targetCellKey) {
  const ids = new Set([studentId]);
  const target = state.cells[targetCellKey];
  const source = assignedSeatForStudent(studentId);
  if (target?.assignedStudentId) ids.add(target.assignedStudentId);
  if (source?.assignedStudentId) ids.add(source.assignedStudentId);
  return [...ids].filter(Boolean);
}

