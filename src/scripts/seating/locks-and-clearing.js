function unassignStudent(studentId) {
  removeStudentFromCells(studentId);
  renderAll();
}

function toggleSeatLock(cellKey) {
  if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
  const cell = state.cells[cellKey];
  if (!cell || cell.type !== 'seat' || !cell.assignedStudentId) return;
  cell.manual = !cell.manual;
  mirrorLinkedFreeformSeatsFromGrid(cellKey);
  renderAll();
}

function toggleStudentLock(studentId) {
  if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
  const entry = gridSeatEntryForStudent(studentId);
  if (!entry) return;
  const [cellKey, cell] = entry;
  cell.manual = !cell.manual;
  mirrorLinkedFreeformSeatsFromGrid(cellKey);
  renderAll();
}

function clearAssignments(keepManual = false) {
  if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
  Object.values(state.cells).forEach(cell => {
    if (!keepManual || !cell.manual) {
      cell.assignedStudentId = null;
      cell.manual = false;
    }
  });
  if (state.freeformLayout && Array.isArray(state.freeformLayout.objects)) {
    state.freeformLayout.objects.forEach(obj => {
      if (obj.type === 'seat' && (!keepManual || !obj.locked)) {
        obj.assignedStudentId = null;
        obj.manual = false;
        obj.locked = false;
      }
    });
  }
}

function clearAnchors() {
  if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
  Object.values(state.cells).forEach(cell => cell.anchorGroupIds = []);
  if (state.freeformLayout && Array.isArray(state.freeformLayout.objects)) {
    state.freeformLayout.objects.forEach(obj => { if (obj.type === 'seat') obj.anchorGroupIds = []; });
  }
  state.groups.forEach(b => b.anchorSeats = []);
}

