function renderStatus() {
  // Grid cells also hold a mirror of Freeform assignments. Only count the active
  // floor plan, including seats that have no corresponding cell in a small grid.
  const freeform = state.layoutMode === 'freeform';
  const seats = freeform ? freeformObjectsSorted(state.freeformLayout.objects.filter(o=>o.type==='seat')) : seatCells();
  const lookups = buildLookupMaps();
  const groupsByStudent = lookups.groupsByStudent;
  const assignedSeats = new Map();
  seats.forEach((seat,index)=>{
    const id=freeform ? freeformObjectStudent(seat,lookups)?.id : seat.assignedStudentId;
    if(!id || assignedSeats.has(String(id)))return;
    const cell=freeform && freeformSeatFallbackCell(seat);
    assignedSeats.set(String(id),freeform ? {
      row:cell?.row||index+1,col:cell?.col||1,manual:!!(seat.manual||seat.locked),
      name:seat.label||('Seat '+(index+1))
    } : seat);
  });
  const placed = assignedSeats.size;
  el('statStudents').textContent = state.students.length;
  el('statSeats').textContent = seats.length;
  el('statPlaced').textContent = placed;

  const assignedList = el('assignedList');
  const unassignedList = el('unassignedList');
  const assigned = [];
  const unassigned = [];
  state.students.forEach(student => {
    const seat = assignedSeats.get(String(student.id)) || null;
    if (seat) assigned.push({ student, seat });
    else unassigned.push(student);
  });
  assigned.sort((a,b) => a.seat.row - b.seat.row || a.seat.col - b.seat.col);
  assignedList.innerHTML = assigned.length ? assigned.map(({student, seat}) => `
        <div class="student-card assigned" draggable="true" data-student-id="${escapeHtml(student.id)}">
          <div class="student-name">
            <span class="student-name-main">${studentGroupDots(student.id, groupsByStudent.get(String(student.id)) || [])}<span class="student-name-text">${escapeHtml(studentDisplay(student))}</span></span>
            <span class="card-actions">
              <button class="tiny secondary icon-button" type="button" data-edit-student-notes="${escapeHtml(student.id)}" aria-label="Open notes" title="Open categorized notes for this student.">📝</button>
              <button class="tiny secondary student-edit-action" type="button" data-edit-student-id="${escapeHtml(student.id)}" title="Edit this student's first name, last name, nickname, grade, or ID.">Edit</button>
              <button class="tiny ${seat.manual ? 'ghost' : 'secondary'}" data-toggle-student-lock="${escapeHtml(student.id)}">${seat.manual ? 'Unlock' : 'Lock'}</button>
              <button class="tiny secondary" data-clear-student-assignment="${escapeHtml(student.id)}">Unassign</button>
            </span>
          </div>
          <div class="student-meta">${freeform ? escapeHtml(seat.name) : 'Seat '+seat.row+','+seat.col}${seat.manual ? ' · locked for generate/randomize' : ''}</div>
        </div>
      `).join('') : '<div class="hint">No assigned students yet.</div>';
  unassigned.sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
  unassignedList.innerHTML = unassigned.length ? unassigned.map(student => `
        <div class="student-card unassigned" draggable="true" data-student-id="${escapeHtml(student.id)}">
          <div class="student-name">
            <span class="student-name-main">${studentGroupDots(student.id, groupsByStudent.get(String(student.id)) || [])}<span class="student-name-text">${escapeHtml(studentDisplay(student))}</span></span>
            <span class="card-actions"><button class="tiny secondary icon-button" type="button" data-edit-student-notes="${escapeHtml(student.id)}" aria-label="Open notes" title="Open categorized notes for this student.">📝</button><button class="tiny secondary student-edit-action" type="button" data-edit-student-id="${escapeHtml(student.id)}" title="Edit this student's first name, last name, nickname, grade, or ID.">Edit</button></span>
          </div>
          <div class="student-meta">${escapeHtml(studentMetaText(student))}</div>
        </div>
      `).join('') : state.students.length ? '<div class="successbox">Everyone is assigned.</div>' : '<div class="hint">Add students to start assigning seats.</div>';

  const blocked = Object.values(state.cells).filter(cell => cell.type === 'blocked').length;
  const openSeats = Math.max(seats.length - placed, 0);
  el('liveUpdateNote').textContent = `${unassigned.length} unassigned · ${openSeats} open seats · ${blocked} blocked cells · updated ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}`;

  renderRuleReport();
}

function setLiveStatusMessage(message) {
  const note = el('liveUpdateNote');
  if (!note) return;
  note.textContent = message;
  note.classList.remove('analysis-flash');
  void note.offsetWidth;
  note.classList.add('analysis-flash');
}

function runAnalyzeReport() {
  renderRuleReport();
  setLiveStatusMessage(`Analysis refreshed ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}. Rule report is current.`);
}

// Lists can include group rules. Counts used for personal edits must
// include only the settings on this student's record.
function seatingNeedLabels(student,groups=[]) {
  const r=effectiveStudentRequirements(student||{});
  const quantity=(n,word)=>n?n+' '+word+(n===1?'':'s'):'';
  return [
    r.front==='require'?'Front required':r.front==='prefer'?'Prefer front':'',
    r.side==='left'?'Left side':r.side==='right'?'Right side':'',
    r.nearTeacher?'Near teacher':'',r.aisle?'Aisle':'',r.ada?'Accessible':'',
    r.surface==='high'?'High top':r.surface==='standard'?'Standard height':'',
    r.awayDoor?'Away from door':'',r.awayWindow?'Away from window':'',
    quantity(r.preferredZoneIds.length,'preferred zone'),quantity(r.excludedZoneIds.length,'excluded zone'),
    r.preferredStudentIds.length?'Prefer nearby · '+quantity(r.preferredStudentIds.length,'classmate'):'',
    r.minDistanceStudentIds.length?'Keep apart · '+quantity(r.minDistanceStudentIds.length,'classmate'):'',
    ...groups.map(g=>g.name+' ('+typeLabel(g.type)+')')
  ].filter(Boolean);
}

function seatingNeedCount(student) {
  return seatingNeedLabels(student).length;
}

function hasSeatingNeeds(student) {
  return seatingNeedCount(student) > 0;
}

function renderRuleReport() {
  const report = el('ruleReport');
  const findings = analyzeRules();
  const hasNeeds = state.students.some(hasSeatingNeeds);
  const hasZoneLinks = (state.zones || []).some(zone => (zone.studentIds || []).length || (zone.groupIds || []).length);
  if (!state.groups.length && !hasNeeds && !hasZoneLinks) {
    const duplicates = duplicateStudentFindings();
    report.innerHTML = duplicates.length
      ? duplicates.map(item => `<div class="warningbox">${escapeHtml(item.message)}</div>`).join('')
      : '<div class="hint">No group rules, zone links, or individual seating needs are configured yet.</div>';
    return;
  }
  if (!findings.length) {
    report.innerHTML = '<div class="successbox">No obvious group, zone, room-object, or individual-needs problems were found in the current chart.</div>';
    return;
  }
  report.innerHTML = findings.map(item => `<div class="${item.severity === 'warn' ? 'warningbox' : 'violation'}">${escapeHtml(item.message)}</div>`).join('');
}

function analyzeRules() {
  const findings = [...evaluateCurrentRuleViolations({ includeUnseated: true }), ...duplicateStudentFindings()];
  const seen = new Set();
  return findings.filter(item => {
    const key = item.id || item.message;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 48);
}


