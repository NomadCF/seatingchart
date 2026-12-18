const ClassroomWorkflowV53 = (() => {
  let installed = false;
  let marquee = null;
  let marqueeMode = false;
  const JOURNAL_KEY = 'classroomSeatingPlannerJournalV6';
  const PRESETS = [
    {
      id: 'pod-4', name: 'Four-seat pod', description: 'A shared table with four seats around it.', width: 520, height: 420,
      objects: [
        { type:'table', label:'Pod Table', x:150, y:120, width:220, height:150 },
        { type:'seat', x:170, y:0 }, { type:'seat', x:170, y:290 }, { type:'seat', x:0, y:135 }, { type:'seat', x:340, y:135 }
      ]
    },
    {
      id: 'testing-row', name: 'Testing row', description: 'Six evenly spaced seats in a straight row.', width: 1250, height: 150,
      objects: Array.from({length:6}, (_,index)=>({ type:'seat', x:index*210, y:0 }))
    },
    {
      id: 'teacher-station', name: 'Teacher station', description: 'Teacher desk, board, and projector arranged as a group.', width: 760, height: 350,
      objects: [
        { type:'board', label:'Front Board', x:80, y:0, width:600, height:55 },
        { type:'teacher', label:'Teacher Desk', x:260, y:150, width:240, height:120 },
        { type:'projector', label:'Projector', x:560, y:135, width:130, height:90 }
      ]
    },
    {
      id: 'lab-stations', name: 'Lab stations', description: 'Three tables with paired seats for a lab or makerspace.', width: 1000, height: 520,
      objects: [0,1,2].flatMap(index => {
        const x=index*330;
        return [
          { type:'table', label:`Lab ${index+1}`, x:x+55, y:125, width:220, height:130 },
          { type:'seat', x:x+75, y:0 }, { type:'seat', x:x+75, y:310 }
        ];
      })
    },
    {
      id: 'meeting-area', name: 'Meeting area', description: 'A carpet area with six seats around it.', width: 760, height: 650,
      objects: [
        { type:'carpet', label:'Meeting Area', x:170, y:150, width:420, height:310 },
        { type:'seat', x:0, y:220 }, { type:'seat', x:590, y:220 },
        { type:'seat', x:110, y:0 }, { type:'seat', x:450, y:0 },
        { type:'seat', x:110, y:500 }, { type:'seat', x:450, y:500 }
      ]
    },
    {
      id: 'ada-path', name: 'Accessible pathway', description: 'A clear central walkway with ADA spaces on both ends.', width: 850, height: 600,
      objects: [
        { type:'walkway', label:'Accessible Path', x:300, y:0, width:200, height:600 },
        { type:'ada', label:'ADA Space', x:20, y:180, width:220, height:180 },
        { type:'ada', label:'ADA Space', x:610, y:180, width:220, height:180 }
      ]
    }
  ];

  function activeToday() {
    state.todaySession = normalizeTodaySession(state.todaySession);
    return state.todaySession;
  }

  function clearAssignmentsForStudent(studentId) {
    const id = String(studentId || '');
    Object.values(state.cells || {}).forEach(cell => {
      if (String(cell.assignedStudentId || '') === id) {
        cell.assignedStudentId = null;
        cell.manual = false;
      }
    });
    (state.freeformLayout?.objects || []).forEach(obj => {
      if (obj.type === 'seat' && String(obj.assignedStudentId || '') === id) {
        obj.assignedStudentId = null;
        obj.manual = false;
      }
    });
  }

  function attendanceSummary(message = '') {
    const modal = el('todayModeModal');
    const checked = el('todayModeActiveToggle').checked;
    const roster = [...modal.querySelectorAll('[data-today-absent-id]')];
    const absent = roster.filter(box => box.checked).length;
    const guests = state.todaySession.guestStudentIds.length;
    const present = roster.length - absent + guests;
    const saved = state.todaySession;
    el('saveTodayModeBtn').textContent = saved.active && !checked ? 'Pause attendance' : 'Save attendance';
    const priorDay = saved.active && saved.date !== classroomDay();
    el('todayModeStatus').textContent = checked
      ? `${present} present · ${absent} absent · ${guests} guest${guests === 1 ? '' : 's'}`
      : `${roster.length} on roster · Attendance off`;
    el('todayDate').textContent = new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
    el('todayEarlier').textContent = priorDay
      ? `Attendance from ${saved.date} is from a previous day. End that day to start fresh, or save these marks for today.` : '';
    el('todayFeedback').textContent = message;
    el('restoreMasterFromTodayBtn').disabled = !saved.active || !saved.masterAssignments;
    el('clearTodayModeBtn').disabled = !(saved.active || saved.guestStudentIds.length || saved.absentStudentIds.length || saved.note);
    el('todayAllPresent').disabled = !absent;
    el('generateTodayBtn').disabled = present === 0;
    el('todayAddStudents').hidden = roster.length > 0;
    el('todayFilters').hidden = roster.length === 0;
    el('todayGenerateHint').textContent = !present ? 'Mark someone present or add a guest to generate seating.' : '';
  }

  function filterAttendance() {
    const query = el('todaySearch').value.trim().toLowerCase();
    const grade = query.match(/^(?:grade\s+(.+)|(\d+))$/);
    let matches = 0;
    const rows = el('todayAttendanceList').querySelectorAll('.today-attendance-row');
    for (const row of rows) {
      row.hidden = grade ? row.dataset.grade !== (grade[1] || grade[2])
        : !row.querySelector('.today-person').textContent.toLowerCase().includes(query);
      if (!row.hidden) matches++;
    }
    el('todayNoMatch').hidden = !rows.length || matches > 0;
  }

  function renderTodayModal(message = '') {
    const today = activeToday();
    el('todayModeActiveToggle').checked = today.active;
    const guests = new Set(today.guestStudentIds);
    const absent = new Set(today.absentStudentIds);
    const roster = state.students.filter(s => !s.archived && !guests.has(String(s.id)))
      .sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
    const list = el('todayAttendanceList');
    const scroll = list.scrollTop;
    list.innerHTML = roster.map(s => `
      <label class="today-attendance-row" data-grade="${escapeHtml(String(s.grade || '').toLowerCase())}">
        <span class="today-person"><strong>${escapeHtml(studentDisplay(s))}</strong>${s.grade ? ` <small>Grade ${escapeHtml(s.grade)}</small>` : ''}</span>
        <span class="checkline"><input type="checkbox" data-today-absent-id="${escapeHtml(s.id)}" ${absent.has(String(s.id)) ? 'checked' : ''} /> Absent</span>
      </label>`).join('');
    filterAttendance();
    list.scrollTop = scroll;
    el('todayGuestList').innerHTML = state.students.filter(s => guests.has(String(s.id))).map(s =>
      `<div class="settings-list-row"><span>${escapeHtml(studentDisplay(s))}</span><button class="tiny danger" type="button" data-remove-today-guest="${escapeHtml(s.id)}" aria-label="Remove ${escapeHtml(studentDisplay(s))}">Remove</button></div>`
    ).join('');
    el('todayNoteInput').value = today.note;
    attendanceSummary(message);
  }

  function startFreshDay(){
    const old=state.todaySession;
    if(!old?.date||old.date===classroomDay())return false;
    if(!SharedDriveCollaborationV64.currentUserCanEdit('attendance')||uiState.pageLocked||uiState.visibilityMode)throw Error('Return to teacher mode to start attendance.');
    pushUndoSnapshot('End previous attendance');
    const warning=old.masterAssignments?restoreUsualSeats(old.masterAssignments):'';
    removeGuests(new Set([...old.guestStudentIds,...state.students.filter(s=>s.todayGuest).map(s=>s.id)]));
    state.todaySession=normalizeTodaySession(null);
    renderAll();scheduleLinkedAutoSave('today-reset');return warning||true;
  }
  function mayRecord(){
    return !uiState.pageLocked&&!uiState.visibilityMode&&CrossTabCoordinator.canWrite({announce:false})&&SharedDriveCollaborationV64.currentUserCanEdit('attendance');
  }
  function openTodayMode() {
    if(SharedDriveCollaborationV64.currentInterfaceMode('attendance')==='none')return setLiveStatusMessage('Attendance unavailable for this role.');
    const fresh=mayRecord()&&startFreshDay();
    el('todaySearch').value = el('todayGuestNameInput').value = '';
    renderTodayModal(typeof fresh==='string'?fresh:fresh?'New day. Previous marks cleared. Review attendance before saving.':'');
    el('todayAttendanceList').scrollTop = 0;
    const modal = el('todayModeModal');
    modal.classList.add('show');
    modal.querySelector('.modal-body').scrollTop = 0;
  }

  function attendanceChanged() {
    el('todayModeActiveToggle').checked = true;
    attendanceSummary('Save attendance to keep these changes.');
  }

  function saveTodayMode(message = '') {
    if(!mayRecord())return setLiveStatusMessage('Attendance editing unavailable.');
    if(startFreshDay())return renderTodayModal('Date changed. Review attendance again.');
    const today = activeToday();
    pushUndoSnapshot('Update attendance');
    const enabled = el('todayModeActiveToggle').checked;
    const previouslyAbsent = new Set(today.absentStudentIds);
    // Capture once before clearing any seat. activeToday() creates a normalized copy.
    if (enabled && !today.masterAssignments) {
      today.masterAssignments = snapshotAssignments();
      today.startedAt = new Date().toISOString();
    }
    today.absentStudentIds = [...el('todayAttendanceList').querySelectorAll('[data-today-absent-id]:checked')].map(box => box.dataset.todayAbsentId);
    today.note = el('todayNoteInput').value.trim().slice(0,1000);
    today.date = classroomDay();
    today.updatedAt = new Date().toISOString();
    if (enabled) {
      today.absentStudentIds.forEach(clearAssignmentsForStudent);
      // A student who arrives late gets their usual seat if it is still open.
      const returned = [...previouslyAbsent].filter(id => !today.absentStudentIds.includes(id) && getStudent(id));
      if(returned.length){
        const warning=restoreUsualSeats(today.masterAssignments,{refill:new Set(returned),returning:false});
        if(warning)message='Attendance saved. '+warning;
      }
    } else if (today.active && today.masterAssignments) {
      const warning=restoreUsualSeats(today.masterAssignments);
      if(warning)message='Attendance paused. '+warning;
      today.masterAssignments = null;
      today.startedAt = '';
    }
    today.active = enabled;
    state.todaySession = today;
    if(enabled)DailyClass.recordAttendance(today);
    const feedback = message || (enabled ? 'Attendance saved. Absent students are excluded from seating.' : 'Attendance paused. Saved marks are kept until you end the day.');
    renderAll();
    renderTodayModal(feedback);
    scheduleLinkedAutoSave('today-mode');
    setLiveStatusMessage(feedback);
  }

  function addTodayGuest() {
    if(!mayRecord())return setLiveStatusMessage('Attendance editing unavailable.');
    if(startFreshDay())return renderTodayModal('Date changed. Review attendance again.');
    const input = el('todayGuestNameInput');
    const name = input.value.trim();
    if (!name) {
      attendanceSummary('Enter a guest name first.');
      return input.focus();
    }
    const parts = name.split(/\s+/);
    const student = normalizeStudent({ id:uid('guest'), firstName:parts.shift(), lastName:parts.join(' '), todayGuest:true });
    state.students.push(student);
    state.todaySession.guestStudentIds.push(String(student.id));
    el('todayModeActiveToggle').checked = true;
    input.value = '';
    saveTodayMode(`${name} added for today. Attendance saved.`);
  }

  function removeGuests(ids) {
    ids.forEach(clearAssignmentsForStudent);
    state.students = state.students.filter(s => !ids.has(String(s.id)));
    for (const item of [...state.groups, ...state.zones]) {
      item.studentIds = (item.studentIds || []).filter(id => !ids.has(String(id)));
    }
    state.todaySession.guestStudentIds = state.todaySession.guestStudentIds.filter(id => !ids.has(String(id)));
  }

  function removeTodayGuest(id) {
    if(!mayRecord())return setLiveStatusMessage('Attendance editing unavailable.');
    if (!state.todaySession.guestStudentIds.includes(String(id))) return;
    removeGuests(new Set([String(id)]));
    saveTodayMode('Guest removed. Attendance saved.');
  }

  function usualSeatDraft(snapshot,{refill=null,returning=true}={}){
    const E=ClassroomEngine,room=deepClone(state.freeformLayout);
    const source=new Map((snapshot.__freeform||[]).map(o=>[o.id,o]));
    const available=new Set(ClassroomState.roster(returning?'enrolled':'present').map(s=>s.id));
    const seats=E.seats(room);
    const occupied=new Set(seats.map(o=>o.assignedStudentId));
    for(const seat of seats){
      const saved=source.size?source.get(seat.id):snapshot[seat.cellKey];
      if(!saved)continue;
      const student=saved.assignedStudentId;
      if(refill&&(seat.assignedStudentId||!refill.has(student)||occupied.has(student)))continue;
      seat.assignedStudentId=available.has(student)?student:null;
      seat.manual=!!(seat.assignedStudentId&&saved.manual);
    }
    ClassroomState.validateRoom(room,false,{returning});
    return room;
  }

  function restoreUsualSeats(snapshot,options){
    try{
      const room=usualSeatDraft(snapshot,options);
      const assignments=new Map(ClassroomEngine.seats(room).map(o=>[o.id,o]));
      for(const seat of ClassroomEngine.seats(state.freeformLayout)){
        const {assignedStudentId,manual}=assignments.get(seat.id);
        Object.assign(seat,{assignedStudentId,manual});
      }
      syncFreeformAssignmentsToGridByPosition();
      return '';
    }catch(error){
      return 'Review seating. Usual seats could not be restored. '+error.message;
    }
  }

  function restoreTodayMaster() {
    if(!mayRecord())return setLiveStatusMessage('Attendance editing unavailable.');
    const snapshot = state.todaySession.masterAssignments;
    if (!snapshot) return;
    try{usualSeatDraft(snapshot,{returning:false});}catch(error){return attendanceSummary(error.message);}
    pushUndoSnapshot('Restore usual seats');
    const warning=restoreUsualSeats(snapshot,{returning:false});
    if(warning)return attendanceSummary(warning);
    saveTodayMode('Usual seats restored for students who are here. Attendance saved.');
  }

  function endTodayMode() {
    if(!mayRecord())return setLiveStatusMessage('Attendance editing unavailable.');
    const version=ClassroomState.stamp(),master=state.todaySession.masterAssignments;
    let impact='';
    try{if(master)impact=ClassroomState.impact(usualSeatDraft(master))+' · ';}
    catch(error){impact='Usual seats cannot be restored. '+error.message+' Current placements stay. ';}
    showInAppConfirm(impact+'End attendance and clear temporary guests, absences and notes for this class?', () => {
      try{ClassroomState.assertCurrent(version,'attendance');}catch(error){return attendanceSummary(error.message);}
      pushUndoSnapshot('End attendance');
      const today = activeToday();
      const message=due=>due?'Day ended. '+due:'Day ended. Usual seating restored.';
      const feedback=message(today.masterAssignments?restoreUsualSeats(today.masterAssignments):'');
      removeGuests(new Set(today.guestStudentIds));
      state.todaySession = normalizeTodaySession(null);
      el('todaySearch').value = el('todayGuestNameInput').value = '';
      renderAll();
      renderTodayModal(feedback);
      scheduleLinkedAutoSave('today-end');
      setLiveStatusMessage(feedback);
    }, { title:'End attendance for the day?', confirmText:'End day', cancelText:'Keep attendance' });
  }

  function generateToday() {
    if(!mayRecord()||!SharedDriveCollaborationV64.currentUserCanEdit('seating'))return setLiveStatusMessage('Seating and attendance access required.');
    el('todayModeActiveToggle').checked = true;
    saveTodayMode();
    el('todayModeModal').classList.remove('show');
    if (!window.Classroom?.dailyAction('generate')) el('generateBtn')?.click();
  }

  function installAttendance() {
    el('todayModeBtn').addEventListener('click',openTodayMode);
    el('closeTodayModeBtn').addEventListener('click',()=>{
      const today = state.todaySession;
      const absent = new Set(today.absentStudentIds);
      const dirty = el('todayModeActiveToggle').checked !== today.active ||
        el('todayNoteInput').value.trim() !== today.note ||
        [...el('todayAttendanceList').querySelectorAll('input')].some(box=>box.checked !== absent.has(box.dataset.todayAbsentId));
      const close = () => el('todayModeModal').classList.remove('show');
      if (!dirty) return close();
      showInAppConfirm('Discard the attendance changes since your last save?',close,
        {title:'Unsaved attendance',confirmText:'Discard changes',cancelText:'Keep editing'});
    });
    el('saveTodayModeBtn').addEventListener('click',()=>{
      if (!state.todaySession.active) el('todayModeActiveToggle').checked = true;
      saveTodayMode();
    });
    el('todayModeActiveToggle').addEventListener('change',()=>attendanceSummary('Save attendance to apply this change.'));
    el('todayAttendanceList').addEventListener('change',attendanceChanged);
    el('todayNoteInput').addEventListener('input',attendanceChanged);
    el('todaySearch').addEventListener('input',filterAttendance);
    el('todayAllPresent').addEventListener('click',()=>{
      el('todayAttendanceList').querySelectorAll('input').forEach(box=>box.checked=false);
      attendanceChanged();
    });
    el('todayAddStudents').addEventListener('click',()=>{
      el('todayModeModal').classList.remove('show');
      if (!window.Classroom?.dailyAction('add')) ProductExperience.setWorkflow('setup');
    });
    el('addTodayGuestBtn').addEventListener('click',addTodayGuest);
    el('todayGuestNameInput').addEventListener('keydown',e=>{
      if (e.key === 'Enter') { e.preventDefault(); addTodayGuest(); }
    });
    el('generateTodayBtn').addEventListener('click',generateToday);
    el('printTodayBtn').addEventListener('click',()=>{
      el('todayModeActiveToggle').checked = true;
      saveTodayMode();
      el('todayModeModal').classList.remove('show');
      if (!window.Classroom?.dailyAction('printOptions')) el('printBtn').click();
    });
    el('restoreMasterFromTodayBtn').addEventListener('click',restoreTodayMaster);
    el('clearTodayModeBtn').addEventListener('click',endTodayMode);
    el('todayGuestList').addEventListener('click',event=>{
      const btn = event.target.closest('[data-remove-today-guest]');
      if (btn) removeTodayGuest(btn.dataset.removeTodayGuest);
    });
  }


  function saveSeatingPlan() {
    if (state.seatingPlans.length >= 60) return planFeedback('All 60 plan slots are full. Delete an old plan before saving another.');
    const base = el('seatingPlanNameInput').value.trim() || `Plan ${new Date().toLocaleDateString()}`;
    let name = base;
    for (let i=2; state.seatingPlans.some(plan=>plan.name.toLowerCase()===name.toLowerCase()); i++) {
      name = `${base.slice(0,75)} (${i})`;
    }
    state.seatingPlans = (state.seatingPlans || []).map(plan => ({...plan,status:plan.status==='current'?'previous':plan.status}));
    const plan = normalizeSeatingPlan({
      id:uid('seating-plan'), name,
      reason:String(el('seatingPlanReasonInput')?.value || '').trim(),
      notes:String(el('seatingPlanNotesInput')?.value || '').trim(),
      status:'current', createdAt:new Date().toISOString(), layoutMode:state.layoutMode,
      rows:state.rows, cols:state.cols, cells:deepClone(state.cells), freeformLayout:deepClone(state.freeformLayout)
    }, state.seatingPlans.length);
    state.seatingPlans.unshift(plan);
    persistActiveClass();
    scheduleLinkedAutoSave('seating-plan');
    ['seatingPlanNameInput','seatingPlanReasonInput','seatingPlanNotesInput'].forEach(id=>{if(el(id))el(id).value='';});
    renderSeatingPlans();
    planFeedback(`Saved “${name}”.`);
    setLiveStatusMessage(`Saved named seating plan “${plan.name}”.`);
  }

  function planById(id) { return state.seatingPlans.find(plan => String(plan.id) === String(id)); }

  function planFeedback(message) {
    el('seatingPlanFeedback').textContent = message;
  }

  function planSeats(plan) {
    if (plan.layoutMode === 'freeform') {
      return (plan.freeformLayout?.objects || []).filter(o => o.type === 'seat').map((seat,i) =>
        ({seat, key:seat.cellKey, id:seat.id, name:seat.label || `Seat ${i+1}`}));
    }
    return Object.entries(plan.cells).filter(([,cell]) => cell.type === 'seat').map(([key,seat]) =>
      ({seat, key, id:key, name:`Row ${seat.row}, seat ${seat.col}`}));
  }

  function finishPlanRestore(message) {
    renderAll();
    scheduleLinkedAutoSave('restore-plan');
    renderSeatingPlans();
    planFeedback(message);
    setLiveStatusMessage(message);
    if (document.body.classList.contains('cp-live')) {
      el('seatingPlansModal').classList.remove('show');
      window.Classroom.dailyAction('nav-chart', message);
    }
  }

  function restorePlanAssignments(id) {
    const plan = planById(id);
    if (!plan) return;
    const saved = planSeats(plan);
    const byId = new Map(saved.map(row => [row.id,row.seat]));
    const byCell = new Map(saved.filter(row => row.key).map(row => [row.key,row.seat]));
    const targets = planSeats(state);
    const available = new Set(seatingStudents().map(s=>String(s.id)));
    const matched = new Map();
    // Prefer physical seat IDs. A changed grid mapping must not place anyone twice.
    for (const {seat,id} of targets) {
      if (state.layoutMode === plan.layoutMode && byId.has(id)) matched.set(seat,byId.get(id));
    }
    const used = new Set(matched.values());
    for (const {seat,key} of targets) {
      const source = byCell.get(key);
      if (!matched.has(seat) && source && !used.has(source)) {
        matched.set(seat,source);
        used.add(source);
      }
    }
    if (!matched.size || (saved.some(({seat})=>seat.assignedStudentId) &&
        ![...matched.values()].some(seat=>available.has(String(seat.assignedStudentId))))) {
      planFeedback('No current seats and students match this plan. To bring back its room, choose Restore room and seats.');
      return;
    }
    const proposed=new Map();
    const present=new Set(available);
    for(const {seat} of targets){
      const source=matched.get(seat),id=source?.assignedStudentId;
      const next=id&&present.delete(String(id))?id:null;
      proposed.set(seat.id,{assignedStudentId:next,manual:!!(next&&source.manual)});
    }
    try{
      const layout=deepClone(state.freeformLayout);
      for(const o of layout.objects)if(proposed.has(o.id))Object.assign(o,proposed.get(o.id));
      ClassroomState.validateRoom(layout,false);
    }catch(error){return planFeedback(error.message);}
    pushUndoSnapshot('Before restoring named plan assignments');
    for (const {seat} of targets) {
      const source = matched.get(seat);
      const studentId = source?.assignedStudentId;
      seat.assignedStudentId = studentId && available.delete(String(studentId)) ? studentId : null;
      seat.manual = Boolean(seat.assignedStudentId && source.manual);
    }
    if (state.layoutMode === 'freeform') syncFreeformAssignmentsToGridByPosition();
    finishPlanRestore(`Restored seats from “${plan.name}”.${available.size ? ` ${available.size} students waiting.` : ''}`);
  }

  function restoreFullPlan(id) {
    const plan = planById(id);
    if (!plan) return;
    const proposedLayout=normalizeFreeformLayout(plan.freeformLayout);
    const present=new Set(seatingStudents().map(s=>s.id));
    for(const seat of proposedLayout.objects)if(seat.assignedStudentId&&!present.has(seat.assignedStudentId)){seat.assignedStudentId=null;seat.manual=false;}
    try{
      if(!SharedDriveCollaborationV64.currentUserCanEdit('seating'))throw Error('Seating permission required.');
      ClassroomState.validateRoom(proposedLayout);
    }catch(error){return planFeedback(error.message);}
    pushUndoSnapshot('Before restoring named seating plan');
    state.rows = plan.rows;
    state.cols = plan.cols;
    state.cells = normalizeCellsRecord(plan.cells);
    state.layoutMode = plan.layoutMode;
    state.freeformLayout = proposedLayout;
    const available = new Set(seatingStudents().map(s=>String(s.id)));
    for (const seat of [...Object.values(state.cells), ...state.freeformLayout.objects]) {
      if (seat.assignedStudentId && !available.has(String(seat.assignedStudentId))) {
        seat.assignedStudentId = null;
        seat.manual = false;
      }
    }
    resetFreeformGeometryCache();
    rememberFreeformGeometry(state.freeformLayout.objects || []);
    state.seatingPlans.forEach(item=>{
      if (item.id === id) item.status = 'current';
      else if (item.status === 'current') item.status = 'previous';
    });
    ClassPeriods.publish();
    finishPlanRestore(`Restored the room and seats from “${plan.name}”.`);
  }

  let displayedPlanVersion='';
  function renderSeatingPlans() {
    displayedPlanVersion=ClassroomState.stamp();
    const present=new Set(seatingStudents().map(s=>s.id));
    const plans = state.seatingPlans;
    el('seatingPlansList').innerHTML = plans.map(plan=>{
      const id = escapeHtml(plan.id);
      const seats = planSeats(plan);
      const trial=plan.layoutMode==='freeform'?{...plan.freeformLayout,objects:plan.freeformLayout.objects.map(o=>o.assignedStudentId&&!present.has(o.assignedStudentId)?{...o,assignedStudentId:null}:o)}:null;
      const impact=trial?ClassroomState.impact(trial):'Restore this older room to review legacy seat mappings.';
      return `<div class="seating-plan-row"><div class="seating-plan-main">
          <strong>${escapeHtml(plan.name)} <span class="pill">${escapeHtml(plan.status)}</span></strong>
          <span>${seats.filter(s=>s.seat.assignedStudentId).length} seated · ${seats.length} places · ${escapeHtml(new Date(plan.createdAt).toLocaleString())}</span>
          <span>Full restore · ${escapeHtml(impact)}. Seats only keeps current furniture. Use Undo to return.</span>
          ${plan.reason ? `<span>${escapeHtml(plan.reason)}</span>` : ''}${plan.notes ? `<p>${escapeHtml(plan.notes)}</p>` : ''}
        </div><div class="seating-plan-actions">
          <button class="tiny secondary" type="button" data-plan-assignments="${id}">Restore seats only</button>
          <button class="tiny secondary" type="button" data-plan-full="${id}">Restore room and seats</button>
          <button class="tiny secondary" type="button" data-plan-archive="${id}">${plan.status==='archived'?'Unarchive':'Archive'}</button>
          <button class="tiny danger" type="button" data-plan-delete="${id}">Delete</button>
        </div></div>`;
    }).join('') || '<div class="restore-empty">Save your first plan to return to this room and seating later.</div>';
    const count = plans.length;
    el('seatingPlanCount').textContent = `${count} of 60`;
    const options = plans.map(plan=>`<option value="${escapeHtml(plan.id)}">${escapeHtml(plan.name)}${plan.status==='archived'?' (archived)':''}</option>`).join('');
    const left = el('comparePlanASelect'), right = el('comparePlanBSelect');
    left.innerHTML = right.innerHTML = options;
    if (count > 1) left.selectedIndex = 1;
    left.disabled = right.disabled = count < 2;
    resetComparison();
    window.Classroom?.refresh();
  }

  function resetComparison() {
    const a = el('comparePlanASelect').value, b = el('comparePlanBSelect').value;
    el('compareSeatingPlansBtn').disabled = !a || !b || a===b;
    el('seatingPlanComparison').textContent = state.seatingPlans.length<2
      ? 'Save two plans to compare changes.' : a===b ? 'Choose two different plans.' : 'See who moved and how the room changed.';
  }

  function comparePlans() {
    const a = planById(el('comparePlanASelect').value), b = planById(el('comparePlanBSelect').value);
    if (!a || !b || a===b) return resetComparison();
    const map = plan => new Map(planSeats(plan).filter(row => row.seat.assignedStudentId).map(row => [String(row.seat.assignedStudentId),row]));
    const before = map(a), after = map(b);
    const changes = [];
    for (const id of new Set([...before.keys(),...after.keys()])) {
      const from = before.get(id), to = after.get(id);
      if (a.layoutMode===b.layoutMode && from?.id===to?.id) continue;
      const student = getStudent(id);
      changes.push(`<li><strong>${escapeHtml(student ? studentDisplay(student) : 'Former student')}</strong> · ${escapeHtml(from?.name || 'Unassigned')} → ${escapeHtml(to?.name || 'Unassigned')}</li>`);
    }
    const geometry = plan => {
      const objects = plan.layoutMode==='grid' ? Object.values(plan.cells) : plan.freeformLayout.objects;
      const size = plan.layoutMode==='grid' ? [plan.rows,plan.cols] : [plan.freeformLayout.canvas.width,plan.freeformLayout.canvas.height];
      return JSON.stringify([plan.layoutMode,size,objects.map(o=>JSON.stringify([o.type,o.row,o.col,o.x,o.y,o.width,o.height,o.rotation,o.tableRef,o.surface,o.accessible])).sort()]);
    };
    el('seatingPlanComparison').innerHTML = `<strong>${changes.length} placement${changes.length===1?'':'s'} changed · Room ${geometry(a)===geometry(b)?'unchanged':'changed'}</strong>${changes.length ? `<ul>${changes.join('')}</ul>` : ''}`;
  }

  function openSeatingPlans() {
    const modal = el('seatingPlansModal');
    if (modal.dataset.draftClass !== state.activeClassId) {
      for (const field of modal.querySelectorAll('input,textarea')) field.value = '';
      modal.dataset.draftClass = state.activeClassId;
    }
    renderSeatingPlans();
    planFeedback('');
    el('seatingPlansModal').classList.add('show');
    el('seatingPlansModal').querySelector('.modal-body').scrollTop = 0;
  }

  function installPlans() {
    el('openSeatingPlansBtn').addEventListener('click',openSeatingPlans);
    el('closeSeatingPlansBtn').addEventListener('click',()=>el('seatingPlansModal').classList.remove('show'));
    el('saveSeatingPlanBtn').addEventListener('click',saveSeatingPlan);
    el('compareSeatingPlansBtn').addEventListener('click',comparePlans);
    ['comparePlanASelect','comparePlanBSelect'].forEach(id=>el(id).addEventListener('change',resetComparison));
    el('seatingPlansList').addEventListener('click',event=>{
      const button = event.target.closest('button');
      if (!button) return;
      const {planAssignments,planFull,planDelete,planArchive} = button.dataset;
      try{ClassroomState.assertCurrent(displayedPlanVersion,'seating');}
      catch(error){renderSeatingPlans();return planFeedback(error.message);}
      if (planAssignments) return restorePlanAssignments(planAssignments);
      if (planFull) return restoreFullPlan(planFull);
      const plan = planById(planDelete || planArchive);
      if (!plan) return;
      const update = message => {
        persistActiveClass();
        scheduleLinkedAutoSave('seating-plan');
        renderSeatingPlans();
        planFeedback(message);
      };
      if (planDelete) {
        showInAppConfirm(`Delete “${plan.name}” from saved plans? The current chart will stay as it is.`, ()=>{
          if(!planById(planDelete)||displayedPlanVersion!==ClassroomState.stamp())return planFeedback('Reopen saved plans to review changes.');
          pushUndoSnapshot('Delete saved plan');
          state.seatingPlans = state.seatingPlans.filter(item => item.id!==planDelete);
          update('Plan deleted.');
        }, {title:'Delete saved plan?',confirmText:'Delete plan'});
      } else {
        const archive = plan.status!=='archived';
        plan.status = archive?'archived':'previous';
        update(archive?'Plan archived. You can still compare or restore it.':'Plan unarchived.');
      }
    });
  }


  function renderPresets() {
    const grid=el('freeformPresetGrid');if(!grid)return;
    grid.innerHTML=PRESETS.map(preset=>`<article class="preset-card"><h3>${escapeHtml(preset.name)}</h3><p>${escapeHtml(preset.description)}</p><button type="button" data-insert-freeform-preset="${escapeHtml(preset.id)}">Insert preset</button></article>`).join('');
  }

  function presetPieces(preset){
    return preset.objects.map(spec=>({...spec,
      width:spec.width||(spec.type==='seat'?DEFAULT_FREEFORM_SEAT_WIDTH:160),
      height:spec.height||(spec.type==='seat'?DEFAULT_FREEFORM_SEAT_HEIGHT:110)}));
  }

  function furnitureSets(){
    return PRESETS.map(preset=>{
      const shapes=presetPieces(preset).map(o=>`<g transform="translate(${o.x} ${o.y})">${ClassroomFloor.symbol(o)}</g>`).join('');
      return `<button type="button" draggable="true" data-room-set="${preset.id}" data-cp="insert-set-${preset.id}" title="${escapeHtml(preset.description)}"><svg viewBox="-10 -10 ${preset.width+20} ${preset.height+20}" aria-hidden="true">${shapes}</svg><span>${escapeHtml(preset.name)}</span></button>`;
    }).join('');
  }

  function insertPreset(id,target=null,onAdded=null) {
    const preset=PRESETS.find(entry=>entry.id===id);
    if(!preset||!studioAccess('room'))return;
    const layout=ClassroomEngine.fresh(),groupId=uid('freeform-group');
    let table=null;
    const items=presetPieces(preset).map((spec,i)=>{
      const item=normalizeFreeformObject({...spec,id:uid('freeform'),groupId,zIndex:layout.nextZ+i});
      if(item.type==='table')table=item;
      if(table&&item.type==='seat'){item.tableRef=table.id;table.capacity++;}
      return item;
    });
    StudioModel.place(items,target||{x:layout.canvas.width/2,y:layout.canvas.height/2},layout.canvas);
    if(!onAdded)el('freeformPresetsModal')?.classList.remove('show');
    placeRoomCopies(layout,items,size=>{
      if(size)Object.assign(layout.canvas,size);
      layout.groups.push({id:groupId,name:preset.name,color:defaultGroupColor(layout.groups.length+5),locked:false});
      layout.objects.push(...items);
      layout.nextZ+=items.length;
      try{ClassroomEngine.commit(layout,'Insert '+preset.name,true);}
      catch(error){return showInAppConfirm(error.message,null,{title:'Could not add furniture',confirmText:'OK'});}
      const ids=new Set(items.map(o=>o.id));
      if(onAdded)onAdded(ids,preset.name);
      else{
        uiState.freeformSelectedObjectIds=ids;
        updateFreeformSelectionVisuals();
        const center=StudioModel.bounds(items);
        centerFreeformCanvasPoint(center.x,center.y);
      }
      setLiveStatusMessage(preset.name+' added. Undo removes the set.');
    },true);
  }

  function selectedObjects() { const ids=uiState.freeformSelectedObjectIds||new Set();return (state.freeformLayout?.objects||[]).filter(obj=>ids.has(obj.id)); }

  function inspectorItem(items){
    const table=items.find(o=>o.type==='table');
    if(!table)return items.length===1?items[0]:null;
    const members=StudioModel.expand(state.freeformLayout,[table],{tablesOnly:true,infer:true});
    return items.every(o=>members.includes(o))&&members.filter(o=>o.type==='table').length===1?table:null;
  }
  function renderInspector() {
    const selected=selectedObjects();const inspector=el('freeformObjectInspector');const multi=el('freeformMultiSelectionTools');
    if(multi)multi.hidden=selected.length<2;
    if(!inspector)return;
    const obj=inspectorItem(selected);
    inspector.hidden=!obj;
    if(!obj)return;
    if(el('freeformInspectorName'))el('freeformInspectorName').textContent=obj.label||objectLabel(obj.type);
    const values={freeformInspectorX:obj.x,freeformInspectorY:obj.y,freeformInspectorWidth:obj.width,freeformInspectorHeight:obj.height,freeformInspectorRotation:obj.rotation||0};
    Object.entries(values).forEach(([id,value])=>{if(el(id)&&document.activeElement!==el(id))el(id).value=Math.round(Number(value)||0);});
  }

  function commitMotion(items,next,reason,action){
    if(!StudioModel.constrain(next,state.freeformLayout.canvas)){
      setLiveStatusMessage('These items need more room. Enlarge the room or reduce the selection.');
      return;
    }
    const moved=new Map(next.map(o=>[o.id,o]));
    const trial={...state.freeformLayout,objects:state.freeformLayout.objects.map(o=>moved.get(o.id)||o)};
    try{ClassroomState.validateRoom(trial,true);}catch(error){setLiveStatusMessage(error.message);return;}
    pushUndoSnapshot(reason);
    items.forEach((o,i)=>Object.assign(o,next[i]));
    rememberFreeformGeometry(items);
    commitFreeformLayoutChange(action,{render:true,syncToGrid:false});
  }

  function applyInspector(){
    const source=inspectorItem(selectedObjects());
    if(!source)return;
    const items=freeformMotionTargets(source.id);
    if(!items.length)return;
    const next=items.map(o=>({...o})),obj=next.find(o=>o.id===source.id);
    // Values are rounded for display. Editing one field must not snap every other
    // coordinate or introduce drift when an attached item has a fractional offset.
    const change=(key,stored)=>{
      const field=el('freeformInspector'+key);
      if(!field||field.value===''||Number(field.value)===Math.round(stored))return 0;
      return Number(field.value)-stored;
    };
    const dx=change('X',obj.x),dy=change('Y',obj.y);
    const dw=change('Width',obj.width),dh=change('Height',obj.height);
    const turn=change('Rotation',obj.rotation);
    if(!(dx||dy||dw||dh||turn))return;
    StudioModel.move(next,dx?freeformSnap(obj.x+dx)-obj.x:0,dy?freeformSnap(obj.y+dy)-obj.y:0);
    if(dw||dh)ClassroomEngine.resizeAround(obj,
      Math.max(obj.type==='seat'?MIN_FREEFORM_SEAT_WIDTH:20,obj.width+dw),
      Math.max(obj.type==='seat'?MIN_FREEFORM_SEAT_HEIGHT:20,obj.height+dh));
    if(turn)StudioModel.turn(next,turn);
    commitMotion(items,next,'Before editing freeform object geometry','freeform-inspector');
  }

  function nudgeSelection(dx,dy){
    const focus=selectedObjects()[0];
    if(!focus)return;
    const items=freeformMotionTargets(focus.id);
    if(!items.length)return;
    const next=items.map(o=>({...o}));
    StudioModel.move(next,dx,dy);
    commitMotion(items,next,'Before nudging freeform selection','freeform-keyboard-nudge');
  }

  function syncMarqueeMode() {
    document.body.classList.toggle('freeform-marquee-mode',marqueeMode);
    const button=el('toggleFreeformMarqueeBtn');
    if(button){button.setAttribute('aria-pressed',marqueeMode?'true':'false');button.textContent=marqueeMode?'Exit select':'Box select';button.setAttribute('aria-label',button.textContent);button.title=marqueeMode?'Exit box-selection mode':'Drag a box across multiple seats and room objects';}
  }

  function toggleMarqueeMode() {
    marqueeMode=!marqueeMode;
    if(marqueeMode)exitPan();
    syncMarqueeMode();
    setLiveStatusMessage(marqueeMode?'Box Select is on. Drag across seats and room objects; hold Shift to add to the selection.':'Box Select is off. Drag empty canvas to select, or drag an object to move it.');
  }

  function beginMarquee(event) {
    if(state.layoutMode!=='freeform'||document.body.classList.contains('freeform-pan-mode')||event.button!==0)return;
    if(isMobileViewport()&&(uiState.mobileRoomPanActive||document.body.dataset.workflow!=='room'))return;
    const grid=el('seatGrid');if(!grid||!grid.contains(event.target))return;
    if(event.target.closest('button,input,select,textarea,.freeform-minimap,.freeform-resize-handle,.freeform-rotate-handle'))return;
    const objectNode=event.target.closest('.freeform-object');
    if(objectNode&&!marqueeMode)return;
    const rect=grid.getBoundingClientRect(),zoom=freeformCanvasZoom();const startX=(event.clientX-rect.left)/zoom,startY=(event.clientY-rect.top)/zoom;
    const node=document.createElement('div');node.className='freeform-marquee show';grid.appendChild(node);marquee={grid,node,startX,startY,additive:event.shiftKey,forceSingle:event.altKey,zoom,startObjectId:objectNode?.dataset.objectId||''};event.preventDefault();event.stopImmediatePropagation();
    const move=ev=>{if(!marquee)return;const x=(ev.clientX-rect.left)/zoom,y=(ev.clientY-rect.top)/zoom;const left=Math.min(startX,x),top=Math.min(startY,y),width=Math.abs(x-startX),height=Math.abs(y-startY);Object.assign(node.style,{left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`});marquee.bounds={x:left,y:top,right:left+width,bottom:top+height};};
    const up=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);finishMarquee();};document.addEventListener('pointermove',move);document.addEventListener('pointerup',up,{once:true});
  }

  function finishMarquee() {
    if(!marquee)return;const {node,bounds,additive,forceSingle,startObjectId}=marquee;node.remove();
    if(bounds&&bounds.right-bounds.x>4&&bounds.bottom-bounds.y>4){
      const hit=(state.freeformLayout?.objects||[]).filter(obj=>{const b=freeformObjectBounds(obj);const right=b.x+b.width,bottom=b.y+b.height;return b.x<bounds.right&&right>bounds.x&&b.y<bounds.bottom&&bottom>bounds.y;});
      const ids=new Set(hit.map(obj=>String(obj.id)));
      if(!forceSingle){const groupIds=new Set(hit.map(obj=>String(obj.groupId||'')).filter(Boolean));(state.freeformLayout?.objects||[]).forEach(obj=>{if(groupIds.has(String(obj.groupId||'')))ids.add(String(obj.id));});}
      uiState.freeformSelectedObjectIds=additive?new Set([...(uiState.freeformSelectedObjectIds||[]),...ids]):ids;
      uiState.suppressFreeformCanvasClick=true;
      updateFreeformSelectionVisuals();
      setLiveStatusMessage(`${ids.size} object${ids.size===1?'':'s'} selected. Use Group to keep them together while moving.`);
    } else if(startObjectId){
      uiState.suppressFreeformCanvasClick=true;
      selectFreeformObject(startObjectId,additive,forceSingle);
    } else if(!additive){
      uiState.suppressFreeformCanvasClick=true;
      selectFreeformObject(null);
    }
    marquee=null;
  }

  function setPan(active) {
    document.body.classList.toggle('freeform-pan-mode',active);
    syncPanButton(active);
    if(active) prepareRoomPan();
  }
  function exitMarquee(){
    if(marqueeMode){marqueeMode=false;syncMarqueeMode();}
  }
  function syncPanButton(active){
    if(active)exitMarquee();
    const button=el('toggleFreeformPanBtn');
    if(button){
      button.setAttribute('aria-pressed',String(active));
      button.textContent=active?'Exit pan':'Pan';
      button.title=active?'Exit pan to edit furniture':'Drag to move the view. Pan zooms in if the room fits.';
      button.setAttribute('aria-label',button.textContent);
    }
  }
  function togglePan() {
    if(isMobileViewport())return toggleMobileRoomPan();
    setPan(!document.body.classList.contains('freeform-pan-mode'));
  }
  function exitPan() {
    if(document.body.classList.contains('freeform-pan-mode'))setPan(false);
    if(uiState.mobileRoomPanActive && !eyeModeBlocksRoomEditing())setMobileRoomPanActive(false);
  }

  function scrollElementWithinContainer(target, container) {
    if (!target || !container) return;
    const targetRect = target.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const targetHeight = Math.max(0, targetRect.height || target.offsetHeight || 0);
    const availableHeight = Math.max(0, containerRect.height || container.clientHeight || 0);
    const offset = targetRect.top - containerRect.top - Math.max(0, (availableHeight - targetHeight) / 2);
    container.scrollTop = Math.max(0, container.scrollTop + offset);
  }

  function captureDocumentViewport() {
    const scrollingElement = document.scrollingElement || document.documentElement;
    return { left: Number(scrollingElement?.scrollLeft || 0), top: Number(scrollingElement?.scrollTop || 0) };
  }

  function restoreDocumentViewport(position) {
    const left = Number(position?.left || 0);
    const top = Number(position?.top || 0);
    const scrollingElement = document.scrollingElement || document.documentElement;
    if (scrollingElement) { scrollingElement.scrollLeft = left; scrollingElement.scrollTop = top; }
    document.documentElement.scrollLeft = left;
    document.documentElement.scrollTop = top;
    document.body.scrollLeft = left;
    document.body.scrollTop = top;
  }

  function renderSearch(query='') {
    const term=String(query||'').trim().toLowerCase();const results=[];
    (state.classes||[]).forEach(cls=>results.push({kind:'Class',title:cls.name,detail:`${(cls.students||[]).length} students`,run:()=>{persistActiveClass();state.activeClassId=cls.id;applyClassToState(cls.id);renderAll();ProductExperience?.setWorkflow?.('setup');}}));
    (state.students||[]).forEach(student=>results.push({kind:'Student',student,title:studentDisplay(student),detail:[student.grade,student.id].filter(Boolean).join(' · '),run:()=>{ProductExperience?.setWorkflow?.('setup');ClassSetupWorkspaceV54?.setSection?.('students');setSideTab('students');setTimeout(()=>{const card=document.querySelector(`.student-card[data-student-id="${cssEscape(student.id)}"]`);scrollElementWithinContainer(card,el('classSetupContent'));card?.classList.add('keyboard-selected');setTimeout(()=>card?.classList.remove('keyboard-selected'),1800);},80);}}));
    (state.groups||[]).forEach(item=>results.push({kind:'Rule',title:item.name,detail:objectLabel(item.type)||item.type,run:()=>{ProductExperience?.setWorkflow?.('setup');ClassSetupWorkspaceV54?.setSection?.('rules');setSideTab('groups');}}));
    (state.zones||[]).forEach(item=>results.push({kind:'Zone',title:item.name,detail:`${(item.studentIds||[]).length} linked students`,run:()=>{ProductExperience?.setWorkflow?.('setup');ClassSetupWorkspaceV54?.setSection?.('zones');setSideTab('zones');}}));
    (state.roomTemplates||[]).forEach(item=>results.push({kind:'Template',title:item.name,detail:'Room template',run:()=>el('openRoomTemplatesBtn')?.click()}));
    (state.seatingPlans||[]).forEach(item=>results.push({kind:'Plan',title:item.name,detail:item.reason||item.status,run:()=>{renderSeatingPlans();el('seatingPlansModal')?.classList.add('show');}}));
    const matchStudent=rosterMatcher(term);
    const filtered=results.filter(item=>!term||(item.student&&matchStudent(item.student))||`${item.kind} ${item.title} ${item.detail}`.toLowerCase().includes(term)).slice(0,80);const box=el('globalSearchResults');if(!box)return;
    box.innerHTML=filtered.length?filtered.map((item,index)=>`<button type="button" class="global-search-result" data-global-result="${index}"><span class="result-kind">${escapeHtml(item.kind)}</span><span class="result-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail||'')}</small></span><span>Open</span></button>`).join(''):'<div class="restore-empty">No matching classes, students, rules, zones, templates, or plans.</div>';box._results=filtered;
  }

  function renderImportProfiles() {
    const select=el('csvImportProfileSelect');if(!select)return;select.innerHTML='<option value="">No saved profile</option>'+(state.importProfiles||[]).map(profile=>`<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</option>`).join('');
  }
  function currentCsvMapping(){const mapping={};document.querySelectorAll('[data-csv-map-field]').forEach(select=>{const idx=Number(select.value);mapping[select.dataset.csvMapField]=Number.isInteger(idx)&&idx>=0?(uiState.csvImportDraft?.headers?.[idx]||''):'';});return mapping;}
  function saveImportProfile(){
    if(!uiState.csvImportDraft)return;
    openTextInputModal({
      title:'Save CSV Mapping Profile',
      label:'Profile name',
      value:`Roster ${new Date().toLocaleDateString()}`,
      confirmText:'Save Profile',
      onConfirm:(name)=>{
        const profile=normalizeImportProfile({id:uid('import-profile'),name,mapping:currentCsvMapping(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
        state.importProfiles.push(profile);persistActiveClass();renderImportProfiles();
        if(el('csvImportProfileSelect'))el('csvImportProfileSelect').value=profile.id;
        setLiveStatusMessage(`Saved CSV import profile “${profile.name}”.`);
      }
    });
  }
  function applyImportProfile(){const profile=(state.importProfiles||[]).find(item=>String(item.id)===String(el('csvImportProfileSelect')?.value));if(!profile||!uiState.csvImportDraft)return;Object.entries(profile.mapping||{}).forEach(([key,header])=>{const select=el(`csvMap_${key}`);if(!select)return;const idx=uiState.csvImportDraft.headers.findIndex(value=>String(value).trim().toLowerCase()===String(header).trim().toLowerCase());select.value=idx>=0?String(idx):'';});renderCsvPreview();}
  function deleteImportProfile(){const id=el('csvImportProfileSelect')?.value;if(!id)return;state.importProfiles=(state.importProfiles||[]).filter(item=>String(item.id)!==String(id));persistActiveClass();renderImportProfiles();}

  async function createRecoveryKit(){const status=el('recoveryKitStatus');try{if(status)status.textContent='Creating encrypted recovery files…';const bytes=new Uint8Array(24);crypto.getRandomValues(bytes);const secret=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');const plain=exportState('all');const encrypted=await encryptTextWithSecret(plain,secret,'offline-recovery-kit',{recoveryKit:true,createdAt:new Date().toISOString()});const date=new Date().toISOString().slice(0,10);downloadText(`classroom-seating-planner-recovery-${date}.json`,encrypted,'application/json');downloadText(`classroom-seating-planner-recovery-key-${date}.txt`,`Classroom Seating Planner Offline Recovery Key\n\n${secret}\n\nStore this key separately from the encrypted recovery file. Anyone with both can open the backup.\n`,'text/plain');if(status)status.textContent='Recovery backup and separate key downloaded. Store them in different secure locations.';}catch(error){if(status)status.textContent=`Recovery kit could not be created: ${error.message}`;}}

  function scheduleJournal(){clearTimeout(scheduleJournal.timer);scheduleJournal.timer=setTimeout(async()=>{if(!uiState.appReady||uiState.pageLocked)return;try{const plain=exportState('current');const payload=currentSessionEncryptionKey()?await encryptTextWithSecret(plain,currentSessionEncryptionKey(),'editing-journal',{journal:true,createdAt:new Date().toISOString()}):plain;safeStorageSet('localStorage',JOURNAL_KEY,JSON.stringify({createdAt:new Date().toISOString(),encrypted:Boolean(currentSessionEncryptionKey()),payload}));}catch(_){ }},1200);}

  function updateContextHint(){const hint=el('studentListContextHint');if(!hint)return;const workflow=document.body.dataset.workflow||'setup';if(workflow==='setup')hint.innerHTML='Manage records and notes here. Open <strong>Seating</strong> to place students on the chart.';else if(workflow==='seating')hint.innerHTML='Select or drag a student from the visible seating workspace, then place them on a seat. Locked placements stay in place when generating new options.';else hint.textContent='Use this list to review roster details. Open Students to edit records or Seating to place students.';}

  function decorateTodayUi(){const today=activeToday(),enabled=todaySessionActive();document.body.classList.toggle('today-mode-active',enabled);el('todayModeBtn')?.setAttribute('aria-pressed',enabled?'true':'false');if(el('todayModeBtn'))el('todayModeBtn').textContent=enabled?`Today (${today.absentStudentIds.length} absent)`:'Today';const absent=new Set(today.absentStudentIds.map(String)),guests=new Set(today.guestStudentIds.map(String));document.querySelectorAll('[data-student-id]').forEach(node=>{const id=String(node.dataset.studentId||'');node.classList.toggle('today-absent-student',enabled&&absent.has(id));node.classList.toggle('today-guest-student',enabled&&guests.has(id));});}

  function enhanceRenderedWorkspace(){updateContextHint();decorateTodayUi();renderInspector();renderImportProfiles();}

  function syncMoreToolsDisclosure(){
    const details=el('freeformAdvancedTools');
    const summary=details?.querySelector('summary');
    if(!details||!summary)return;
    summary.setAttribute('aria-expanded',details.open?'true':'false');
    summary.setAttribute('aria-label',details.open?'Collapse more Freeform tools':'Expand more Freeform tools');
  }

  function installEvents(){
    el('freeformAdvancedTools')?.addEventListener('toggle',syncMoreToolsDisclosure);syncMoreToolsDisclosure();
    installAttendance();
    installPlans();
    el('openFreeformPresetsBtn')?.addEventListener('click',()=>{renderPresets();el('freeformPresetsModal')?.classList.add('show');});el('closeFreeformPresetsBtn')?.addEventListener('click',()=>el('freeformPresetsModal')?.classList.remove('show'));el('freeformPresetGrid')?.addEventListener('click',event=>{const btn=event.target.closest('[data-insert-freeform-preset]');if(btn)insertPreset(btn.dataset.insertFreeformPreset);});
    el('fitFreeformRoomInlineBtn')?.addEventListener('click',()=>el('fitFreeformRoomBtn')?.click());el('fitFreeformSelectionInlineBtn')?.addEventListener('click',()=>el('fitFreeformSelectionBtn')?.click());el('toggleFreeformMarqueeBtn')?.addEventListener('click',toggleMarqueeMode);el('toggleFreeformPanBtn')?.addEventListener('click',togglePan);el('applyFreeformInspectorBtn')?.addEventListener('click',applyInspector);
    const setGlobalSearchOpen = open => {
      const modal = el('globalSearchModal');
      if (!modal) return;
      modal.classList.toggle('show', Boolean(open));
      DialogManager.synchronize();
      if (open) {
        const input = el('globalSearchInput');
        if (input) input.value = '';
        renderSearch('');
        setTimeout(() => input?.focus(), 0);
      }
    };
    el('globalSearchBtn')?.addEventListener('click',()=>setGlobalSearchOpen(true));
    el('closeGlobalSearchBtn')?.addEventListener('click',()=>setGlobalSearchOpen(false));
    el('globalSearchInput')?.addEventListener('input',event=>renderSearch(event.target.value));
    el('globalSearchResults')?.addEventListener('click',event=>{
      const btn=event.target.closest('[data-global-result]');
      const result=el('globalSearchResults')?._results?.[Number(btn?.dataset.globalResult)];
      if(result){
        const viewport = captureDocumentViewport();
        setGlobalSearchOpen(false);
        result.run();
        restoreDocumentViewport(viewport);
        requestAnimationFrame(()=>restoreDocumentViewport(viewport));
      }
    });
    el('saveCsvImportProfileBtn')?.addEventListener('click',saveImportProfile);el('applyCsvImportProfileBtn')?.addEventListener('click',applyImportProfile);el('deleteCsvImportProfileBtn')?.addEventListener('click',deleteImportProfile);
    el('openRecoveryKitBtn')?.addEventListener('click',()=>{el('saveSetupModal')?.classList.remove('show');el('recoveryKitModal')?.classList.add('show');});el('closeRecoveryKitBtn')?.addEventListener('click',()=>el('recoveryKitModal')?.classList.remove('show'));el('createRecoveryKitBtn')?.addEventListener('click',createRecoveryKit);
    el('seatGrid')?.addEventListener('pointerdown',beginMarquee,true);
    document.addEventListener('keydown',event=>{
      if(event.defaultPrevented||state.layoutMode!=='freeform'||uiState.visibilityMode||uiState.pageLocked||
         document.body.classList.contains('cp-live')||event.target.closest('input,textarea,select,[contenteditable=true],#classroom')||
         document.querySelector('.modal-backdrop.show'))return;
      if(event.key==='Escape'&&marqueeMode){event.preventDefault();marqueeMode=false;syncMarqueeMode();return;}
      const selected=selectedObjects(),key=event.key.toLowerCase();
      const ctrl=event.ctrlKey||event.metaKey;
      const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(ctrl&&key==='f'){event.preventDefault();el('globalSearchBtn')?.click();return;}
      if(key==='p'&&event.altKey){event.preventDefault();togglePan();return;}
      if(!selected.length)return;
      if(Object.hasOwn(directions,event.key)){
        // A focused furniture node has its own keyboard handler.
        if(event.target.closest('.freeform-object'))return;
        event.preventDefault();
        const step=event.altKey?1:(Number(state.freeformLayout.canvas.gridSize)||40)*(event.shiftKey?5:1);
        nudgeSelection(...directions[event.key].map(value=>value*step));
      }else if(ctrl&&key==='d'){event.preventDefault();duplicateSelectedFreeformObject();}
      else if(key==='l'){event.preventDefault();el('lockFreeformObjectBtn')?.click();}
      else if(key==='r'&&!ctrl){event.preventDefault();rotateFreeformObject(selected[0].id,event.shiftKey?-15:15);}
      else if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();deleteSelectedFreeformObject();}
    },true);
    ['input','change'].forEach(type=>document.addEventListener(type,event=>{if(event.target.closest('input,textarea,select'))scheduleJournal();},true));document.addEventListener('click',event=>{if(event.target.closest('button'))scheduleJournal();},true);
  }

  function install(){if(installed)return;installed=true;installEvents();syncMarqueeMode();document.body.dataset.classroomWorkflow=APP_REVISION;}
  function afterReady(){enhanceRenderedWorkspace();renderSeatingPlans();renderImportProfiles();}
  return Object.freeze({furnitureSets,insertPreset,exitPan,exitMarquee,syncPanButton,install,afterReady,enhanceRenderedWorkspace,renderInspector,openTodayMode,openSeatingPlans,openGlobalSearch:()=>el('globalSearchBtn')?.click(),openPresets:()=>el('openFreeformPresetsBtn')?.click()});
})();

