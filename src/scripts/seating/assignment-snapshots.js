function snapshotAssignments() {
  const snapshot = {};
  Object.entries(state.cells).forEach(([key, cell]) => {
    snapshot[key] = { assignedStudentId: cell.assignedStudentId || null, manual: Boolean(cell.manual) };
  });
  snapshot.__freeform = (state.freeformLayout?.objects || []).filter(obj => obj.type === 'seat').map(obj => ({ id: obj.id, assignedStudentId: obj.assignedStudentId || null, manual: Boolean(obj.manual), locked: Boolean(obj.locked) }));
  return snapshot;
}

function restoreAssignments(snapshot) {
  Object.entries(state.cells).forEach(([key, cell]) => {
    const saved = snapshot[key] || {};
    cell.assignedStudentId = saved.assignedStudentId || null;
    cell.manual = Boolean(saved.manual);
  });
  const freeformById = new Map(Array.isArray(snapshot.__freeform) ? snapshot.__freeform.map(item => [String(item.id), item]) : []);
  (state.freeformLayout?.objects || []).forEach(obj => {
    if (obj.type !== 'seat') return;
    const saved = freeformById.get(String(obj.id));
    if (!saved) return;
    obj.assignedStudentId = saved.assignedStudentId || null;
    obj.manual = Boolean(saved.manual);
    obj.locked = Boolean(saved.locked);
  });
}











