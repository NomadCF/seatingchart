// Room membership is local to a single planner. Only physical geometry follows a link.
const ClassPeriods=(()=>{
  const esc=escapeHtml;
  const engine=()=>ClassroomEngine;
  function cleanRoom(layout) {
    const room=roomOnlyFreeformLayout(layout);
    room.roomHistory=[];
    room.activityLayouts=room.testingMode=room.stationRotations=null;
    for(const obj of room.objects){obj.comment='';obj.zoneIds=[];}
    return room;
  }
  function create(name,year,linked) {
    if(!SharedDriveCollaborationV64.currentUserCanEdit('classes'))throw Error('Class management access required.');
    if(!name.trim())throw Error('Name the new class first.');
    persistActiveClass();
    pushUndoSnapshot(linked?'Create linked period':'Start school year');
    const source=activeClassRecord(),next=createClassRecord(name.trim().slice(0,80));
    next.academicYear=year.trim().slice(0,20);
    next.layoutMode='freeform';
    next.rows=source.rows;next.cols=source.cols;
    next.freeformLayout=cleanRoom(source.freeformLayout);
    next.cells=Object.fromEntries(Object.entries(source.cells).map(([k,v])=>[k,{row:v.row,col:v.col,type:v.type,assignedStudentId:null,manual:false,anchorGroupIds:[],zoneIds:[]}]));
    next.customObjects=deepClone(source.customObjects);
    if(linked){
      if(!source.roomLink)source.roomLink=uid('space');
      const room=ensureRoom(source);
      next.roomLink=room.id;next.roomRevision=source.roomRevision;
    }
    state.classes.push(next);
    switchClass(next.id);
    return next;
  }
  function ensureRoom(cls){
    const rooms=state.roomTemplates??=[];
    let room=rooms.find(r=>r.id===cls.roomLink);
    if(!room){
      room=normalizeRoomTemplateRecord({id:cls.roomLink,name:cls.name+' room',layoutMode:'freeform',
        freeformLayout:cleanRoom(cls.freeformLayout),rows:cls.rows,cols:cls.cols,customObjects:cls.customObjects});
      rooms.push(room);cls.roomRevision=0;
    }
    return room;
  }
  function restoreRoom(index){
    const cls=activeClassRecord();
    if(!cls?.roomLink||!SharedDriveCollaborationV64.currentUserCanEdit('room'))throw Error('Room access required.');
    const version=ensureRoom(cls).roomVersions[index];
    if(!version)throw Error('Reopen room history.');
    const layout=cleanRoom(version.layout),live=engine().fresh();
    const byId=new Map(live.objects.map(o=>[o.id,o]));
    const ids=new Set(engine().seats(layout).map(o=>o.id));
    if(engine().seats(live).some(o=>o.assignedStudentId&&!ids.has(o.id)))throw Error('Clear affected seats before restoring.');
    overlay(layout,live,byId);layout.zones=state.zones;
    engine().commit(layout,'Restore physical room',true);
  }
  function overlay(copy,dest,existing){
    for(const o of copy.objects){
      const prev=existing.get(o.id);
      if(prev)for(const key of ['assignedStudentId','manual','locked','comment','anchorGroupIds','zoneIds'])o[key]=deepClone(prev[key]??o[key]);
    }
    for(const key of ['activityLayouts','testingMode','stationRotations','roomHistory'])copy[key]=dest[key];
  }
  function peers(cls){
    return cls?.roomLink?state.classes.filter(other=>!other.archived&&other!==cls&&other.roomLink===cls.roomLink):[];
  }
  function validate(layout) {
    ClassroomTeam.checkItems(layout);
    const cls=activeClassRecord(),room=state.roomTemplates?.find(r=>r.id===cls?.roomLink);
    if(cls?.roomLink&&cls.archived)throw Error('Restore or unlink this archived period first.');
    if(room&&Number(cls.roomRevision||0)!==Number(room.roomRevision||0))throw Error('Room revision changed. Reopen the current planner or unlink this period.');
    const ids=new Set(engine().seats(layout).map(o=>o.id));
    for(const other of peers(activeClassRecord())) {
      ClassroomTeam.assertFree(other);ClassroomTeam.checkItems(layout,other,true);
      const original=other.freeformLayout;
      const proposed={...cleanRoom(layout),zones:other.zones};
      overlay(proposed,original,new Map(original.objects.map(o=>[o.id,o])));
      const delta=ClassroomState.compare(original,proposed);
      if(delta.locks||delta.unlocked)throw Error('A locked item would change in '+other.name+'. Unlock it there first.');
      if(engine().seats(other.freeformLayout).some(s=>s.assignedStudentId&&!ids.has(s.id)))throw Error('A desk is occupied in '+other.name+'. Clear it there or unlink that period first.');
      const {students,groups,zones,ruleOverrides}=other;
      if(ClassroomState.newConflict({...original,zones},proposed,{students,groups,zones,ruleOverrides}))
        throw Error('A student requirement would be violated in '+other.name+'. Review that linked period first.');
    }
  }
  function publish(){
    const cls=activeClassRecord(),others=peers(cls);
    if(cls.roomLink)for(const c of state.classes){
      if(c.archived&&c.roomLink===cls.roomLink)c.roomLink='';
    }
    const room=cls.roomLink?ensureRoom(cls):null;
    if(!others.length&&!room)return;
    validate(state.freeformLayout);
    if(room){
      const layout=cleanRoom(state.freeformLayout);
      if(stableJsonStringify(layout)!==stableJsonStringify(room.freeformLayout)){
        room.roomVersions=[...(room.roomVersions||[]),{revision:room.roomRevision||0,time:Date.now(),layout:cleanRoom(room.freeformLayout)}].slice(-3);
        room.roomRevision=(room.roomRevision||0)+1;
      }
      cls.roomRevision=room.roomRevision||0;
      room.freeformLayout=layout;
      room.rows=state.rows;room.cols=state.cols;
      room.cells=Object.fromEntries(Object.entries(state.cells).map(([k,v])=>[k,{row:v.row,col:v.col,type:v.type,assignedStudentId:null,manual:false,anchorGroupIds:[],zoneIds:[]}]));
      room.customObjects=deepClone(state.customObjects);room.zones=[];
    }
    for(const other of others){
      const dest=other.freeformLayout;
      const existing=new Map(dest.objects.map(o=>[o.id,o]));
      const copy=cleanRoom(state.freeformLayout);
      overlay(copy,dest,existing);other.roomRevision=cls.roomRevision;
      other.freeformLayout=copy;
      other.rows=state.rows;other.cols=state.cols;
      const seats=new Map(engine().seats(copy).map(o=>[o.cellKey,o]));
      other.cells=Object.fromEntries(Object.entries(state.cells).map(([k,v])=>{
        const seat=seats.get(k);
        return [k,{...other.cells[k],row:v.row,col:v.col,type:v.type,assignedStudentId:seat?.assignedStudentId||null,
          manual:!!seat?.manual,anchorGroupIds:seat?.anchorGroupIds||[],zoneIds:seat?.zoneIds||[]}];
      }));
    }
  }
  function capture(){
    return engine().seats(state.freeformLayout).map(o=>({id:o.id,student:o.assignedStudentId||null,manual:!!o.manual}));
  }
  function temporary(end){
    if(!end||end<classroomDay())throw Error('Choose today or a future date.');
    const cls=activeClassRecord();
    if(cls.temporarySeats)throw Error('End the existing temporary plan first.');
    ClassroomState.assertCurrent(ClassroomState.stamp(),'seating');
    if(todaySessionActive())throw Error('End attendance before capturing regular seats.');
    pushUndoSnapshot('Start temporary seating');
    cls.temporarySeats={end,places:capture()};
    scheduleLinkedAutoSave();
  }
  function regularRoom(){
    const cls=activeClassRecord();
    if(!cls?.temporarySeats)throw Error('The temporary plan has ended.');
    const E=engine(),room=E.fresh(),byId=new Map(E.seats(room).map(o=>[o.id,o]));
    const records=cls.temporarySeats.places;
    if(records.length!==byId.size||new Set(records.map(p=>p.id)).size!==records.length||records.some(p=>!byId.has(p.id)||p.student&&!state.students.some(s=>s.id===p.student)))throw Error('Roster or room changed. Review the temporary plan before restoring.');
    const present=new Set(ClassroomState.roster().map(s=>s.id));
    for(const p of records){
      const seat=byId.get(p.id);
      if(p.student&&!present.has(p.student))throw Error('End attendance before restoring regular seating.');
      if(E.fixed(room,seat)&&((seat.assignedStudentId||null)!==(p.student||null)||seat.manual&&!p.manual))
        throw Error('A locked seat would change. Review locks before restoring.');
      Object.assign(seat,{assignedStudentId:p.student,manual:p.manual});
    }
    const issue=E.alerts(room).find(a=>a.severity==='bad');
    if(issue)throw Error('Current needs prevent restoring seats. '+issue.message);
    ClassroomState.validateRoom(room,false);
    return room;
  }
  function restore(){
    const cls=activeClassRecord();
    if(!cls?.temporarySeats)return;
    const room=regularRoom(),E=engine();
    E.commit(room,'Restore regular seating');
    cls.temporarySeats=null;
    scheduleLinkedAutoSave();
  }
  function rotationDraft(date){
    const E=engine(),cls=activeClassRecord(),room=E.fresh(),original=capture();
    const history=[...(cls.rotationHistory||[]),{id:uid('round'),date,places:original}].slice(-12);
    const repeat=new Map();
    for(const round of history)for(const p of round.places)if(p.student){
      const key=JSON.stringify([p.student,p.id]);repeat.set(key,(repeat.get(key)||0)+1);
    }
    const waiting=E.arrange(room,null,repeat);
    if(waiting||E.alerts(room).length)throw Error('Rotation needs review. Check requirements and seat count in Review.');
    ClassroomState.validateRoom(room,false);
    return {room,history};
  }
  function rotate(date=classroomDay(),draft=rotationDraft(date)){
    const {room,history}=draft,cls=activeClassRecord();
    engine().commit(room,'Rotate seats');
    cls.rotationHistory=history;
    scheduleLinkedAutoSave();
  }
  function check(){
    if(!uiState.appReady||uiState.visibilityMode||uiState.pageLocked||uiState.driveOpening||uiState.googleDriveBusy||document.hidden||
      !CrossTabCoordinator.canWrite({announce:false})||!SharedDriveCollaborationV64.currentUserCanEdit('seating')||
      document.querySelector('dialog[open],.modal-backdrop.show')||document.activeElement?.matches('input,textarea,select'))return;
    const cls=activeClassRecord(),day=classroomDay();
    if(!cls||cls.archived||todaySessionActive())return;
    try{
      if(cls.temporarySeats){
        if(cls.temporarySeats.end<day){restore();setLiveStatusMessage('Regular seating restored.');}
        return;
      }
      if(!cls.nextRotation||day<cls.nextRotation||!cls.rotationDays)return;
      if(googleDriveConfig().fileId && !DrivePollingV66.isLive())return;
      rotate(day);
      const date=new Date();date.setDate(date.getDate()+cls.rotationDays);
      cls.nextRotation=classroomDay(date);scheduleLinkedAutoSave();
      setLiveStatusMessage('Scheduled seating rotation completed.');
    }catch(error){setLiveStatusMessage(error.message);}
  }
  function carry(source){
    if(!SharedDriveCollaborationV64.currentUserCanEdit('setup'))throw Error('Roster access required.');
    const matches=state.students.map(s=>[s,source.students.find(old=>(old.schoolId??old.id)===(s.schoolId??s.id)&&old.firstName===s.firstName&&old.lastName===s.lastName)]).filter(([,old])=>old);
    if(!matches.length)throw Error('No matching student IDs and names.');
    const keyMap=new Map(matches.map(([s,old])=>[old.id,s.id]));
    pushUndoSnapshot('Copy seating needs');
    for(const [s,old] of matches)s.requirements={...deepClone(old.requirements),preferredZoneIds:[],excludedZoneIds:[],preferredStudentIds:[],minDistanceStudentIds:old.requirements.minDistanceStudentIds.map(id=>keyMap.get(id)).filter(Boolean)};
    renderAll();return matches.length;
  }
  function open(){
    const cls=activeClassRecord(),linked=peers(cls),other=state.classes.filter(c=>c!==cls);
    const opts=other.map((c,i)=>'<option value="'+i+'">'+esc(c.name)+'</option>').join('');
    const E=engine(),room=E.fresh(),seats=E.seats(room);
    const ids=state.students.map(s=>s.id);
    const issues=[E.alerts(room).length+' seating conflicts',ids.length-new Set(ids).size+' duplicate IDs',ids.filter(id=>!seats.some(s=>s.assignedStudentId===id)).length+' waiting',E.hits(room).size+' overlapping objects'];
    const recent=cls.rotationHistory||[];
    const held=cls.temporarySeats,version=ClassroomState.stamp();
    let restorePreview='';
    if(held){
      try{restorePreview=ClassroomState.impact(regularRoom());}
      catch(error){restorePreview=error.message;}
    }
    const node=ClassroomHome.panel('Periods & schedules',`<h3>${esc(cls.name)}</h3><div class="hubBar"><button data-hub="archive">Withdrawn students</button><button data-hub="bells">Rooms & bell times</button></div><p>${issues.join(' · ')}</p>
      <div class="hubCards">
      <article><h3>Room & school year</h3><p>${linked.length?'Furniture linked to '+esc(linked.map(c=>c.name).join(', ')):'No linked periods.'}</p>
      <label>Class name<input id="periodName" maxlength="80" placeholder="Period 2"></label><label>School year<input id="periodYear" maxlength="20" placeholder="2027–28"></label>
      <p>Start with the current room and an empty roster. Linked periods follow Room designer changes. A new year gets an independent room.</p>
      <details><summary>New school year options</summary>
      <p>Keep furniture and designs. Leave behind enrollments, notes, links, seating, attendance and schedules. Review artwork for identifying information. Previous backups stay unchanged.</p>
      <label><input id="archiveLastYear" type="checkbox"> Archive the current period after creating the new year</label>
      <label><input id="blankYear" type="checkbox"> Start with an empty room and no saved designs</label></details>
      <button data-hub="period">Create linked period</button><button class="secondary" data-hub="year">Start new year</button>
      ${cls.roomLink?'<button class="secondary" data-hub="unlink">Unlink this period</button>':''}</article>
      <article><h3>Temporary seating</h3>${held?'<p>Through '+esc(held.end)+'</p><p>'+esc(restorePreview)+'</p><button data-hub="restore">Restore regular seats</button><button class="secondary" data-hub="keep">Keep current seats instead</button>':'<p>Save regular seats first, then rearrange. They return after the selected date.</p><label>Through<input type="date" id="periodEnd" min="'+classroomDay()+'"></label><button data-hub="hold">Start temporary seating</button>'}
      <h3>Carry over needs</h3>${opts?'<select aria-label="Source class" id="periodSource">'+opts+'</select><p>Replace needs for matching IDs and names. Room zones are cleared. Notes stay separate.</p><button class="secondary" data-hub="needs">Copy matching needs</button>':'<p>Add another class to copy needs.</p>'}</article>
      <article><h3>Seat rotation</h3><p>Runs when this class is open and idle. End attendance first. Shared classes require Work together.</p><label>First rotation<input id="rotateDate" type="date" value="${esc(cls.nextRotation||'')}"></label>
      <label>Repeat every <input id="rotateDays" type="number" min="1" max="365" value="${cls.rotationDays||APP_CONFIG.district.rotationDays}"> days</label>
      <button data-hub="schedule">Save schedule</button><button class="secondary" data-hub="off">Stop schedule</button><button class="secondary" data-hub="rotate">Rotate now</button>
      <p>Recent rotations · ${recent.length} of 12 tracked. Repeated seats get lower priority.</p>
      <button class="secondary" data-hub="fair">Review fairness</button></article></div>`,(a)=>{
      if(cls!==activeClassRecord()||uiState.visibilityMode||uiState.pageLocked)throw Error('Reopen the active class.');
      if(a==='archive')return Enrollment.open();
      if(a==='bells')return BellSchedule.open();
      if(a==='period'||a==='year'){
        const archive=a==='year'&&el('archiveLastYear').checked,blank=a==='year'&&el('blankYear').checked;
        const next=create(el('periodName').value,el('periodYear').value,a==='period');
        if(archive)cls.archived=true;
        if(blank){
          state.freeformLayout=engine().template('empty');state.customObjects=[];state.cells={};
          resetFreeformGeometryCache();persistFreeformGeometrySession('new-year');
        }
        if(blank||archive){persistActiveClass();renderAll();}
        ClassroomHome.close();Classroom.navigate('chart');return;
      }
      if(a==='fair'){ClassroomHome.close();PlanningToolsV66.open('history');return;}
      if(a==='needs'){el('hubStatus').textContent=carry(other[el('periodSource').value])+' students updated.';return;}
      const permission=a==='unlink'?'classes':'seating';
      if(!SharedDriveCollaborationV64.currentUserCanEdit(permission))throw Error('Editor access required for this action.');
      if(a==='unlink')cls.roomLink='';
      if(a==='hold')temporary(el('periodEnd').value);
      if(a==='restore'){ClassroomState.assertCurrent(version,'seating');restore();}
      if(a==='keep')ClassroomState.change(version,'seating','Keep temporary seats',()=>cls.temporarySeats=null);
      if(a==='rotate'){
        if(held||todaySessionActive())throw Error('End temporary seating and attendance first.');
        ClassroomState.assertCurrent(version,'seating');
        const date=classroomDay(),draft=rotationDraft(date);
        return ClassroomHome.panel('Review rotation','<p>'+esc(ClassroomState.impact(draft.room))+'</p><p>Locks and seating requirements are preserved. The current seats enter rotation history. Use Undo to return.</p><div class="hubBar"><button data-hub="applyRotation">Apply rotation</button><button class="secondary" data-hub="back">Back</button></div>',action=>{
          if(action==='back')return open();
          ClassroomState.assertCurrent(version,'seating');rotate(date,draft);open();
        });
      }
      if(a==='off'){cls.nextRotation='';cls.rotationDays=0;}
      if(a==='schedule'){
        const days=Number(el('rotateDays').value),date=el('rotateDate').value;
        if(!Number.isInteger(days)||days<1||days>365||!date||date<classroomDay())throw Error('Choose a date and an interval from 1 to 365 days.');
        cls.nextRotation=date;cls.rotationDays=days;
      }
      scheduleLinkedAutoSave();open();
    });
    return node;
  }
  window.addEventListener('focus',()=>setTimeout(check,1000));
  setInterval(check,60000);
  return {open,create,regularRoom,restoreRoom,validate,publish,check,temporary,restore,rotate,carry,cleanRoom};
})();
