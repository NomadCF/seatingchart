// The directory indexes the current planner only. Local student keys never cross classes.
const StudentDirectory=(()=>{
  const esc=escapeHtml;
  function guard(){
    if(uiState.pageLocked||uiState.visibilityMode||!SharedDriveCollaborationV64.currentUserCanEdit('setup')||
      !SharedDriveCollaborationV64.currentUserCanEdit('classes'))throw Error('Class and roster access required.');
  }
  function rows(){
    return state.classes.filter(c=>!c.archived).flatMap(c=>(c.id===state.activeClassId?state.students:c.students)
      .filter(s=>!s.todayGuest&&!s.archived).map(s=>({c,s})));
  }
  function open(){
    guard();
    const list=rows();
    const panel=ClassroomHome.panel('Student directory',`<label>Find by name, class or school ID<input type="search" id="dirFind"></label>
      <p>Choose a record to review enrollment and temporary needs. Matching names never link automatically.</p>
      <div id="dirList" class="hubCards"></div>`,(a,b)=>{const {c,s}=list[b.dataset.i];profile(c.id,s.id);});
    const render=()=>{
      const q=el('dirFind').value.toLowerCase().trim();
      const result=list.map(({c,s},i)=>({c,s,i})).filter(({s,c})=>rosterMatcher(q)(s,c.name));
      panel.querySelector('#dirList').innerHTML=result.slice(0,100).map(({s,c,i})=>'<button class="secondary" data-hub="person" data-i="'+i+'">'+esc(studentFullName(s))+' · '+esc(s.schoolId)+' · '+esc(c.name)+'</button>').join('');
      el('hubStatus').textContent=result.length>100?'First 100 results. Narrow your search.':result.length+' enrollments';
    };
    el('dirFind').oninput=render;render();
  }
  function profile(classId,id){
    guard();
    const list=rows(),row=list.find(({c,s})=>c.id===classId&&s.id===id);
    if(!row)throw Error('Reopen the directory.');
    const {c,s}=row,active=activeClassRecord(),local=active===c;
    const linked=list.filter(x=>x.s===s||s.personKey&&s.personKey===x.s.personKey);
    const matches=list.filter(x=>x.s!==s&&x.s.schoolId===s.schoolId&&!linked.includes(x));
    const version=ClassroomState.stamp();
    const daily=c.daily?.history||[],rounds=c.rotationHistory||[];
    const groups=(local?state.groups:c.groups).filter(g=>g.studentIds.includes(s.id)).map(g=>g.name);
    const access=effectiveStudentRequirements(s);
    const flags=['front','side','surface','aisle','ada','nearTeacher','awayDoor','awayWindow'].filter(k=>access[k]&&!['none','any'].includes(access[k])).map(k=>k+(typeof access[k]==='string'?' · '+access[k]:''));
    ClassroomHome.panel('Enrollment & needs',`<h3>${esc(studentFullName(s))} · ${esc(s.schoolId)}</h3>
      <p>Enrolled in ${linked.map(x=>esc(x.c.name)).join(', ')}</p>
      <p>${matches.length?'Review same-number records in '+matches.map(x=>esc(x.c.name)).join(', '):''}</p>
      <p>Needs in ${esc(c.name)} · ${flags.map(esc).join(', ')||'No general requirements'}</p>
      <details><summary>Groups, seats and recent participation</summary>
      <p>Groups · ${esc(groups.join(', ')||'None')}</p>
      <p>Recorded absences · ${daily.filter(h=>h.absent?.includes?.(s.id)).length} · Called on · ${daily.filter(h=>h.type==='pick'&&h.id===s.id).length}</p>
      ${rounds.slice(-6).reverse().map(r=>{const p=r.places.find(p=>p.student===s.id),n=ClassroomEngine.seats(local?state.freeformLayout:c.freeformLayout).findIndex(o=>o.id===p?.id);return '<p>'+esc(r.date)+' · '+(n<0?'No matching seat':'Seat '+(n+1))+'</p>'}).join('')}</details>
      <label>Preferred name<input id="dirNickname" maxlength="80" value="${esc(s.nickName)}"></label>
      <label>Pronunciation<input id="dirSay" maxlength="90" value="${esc(s.pronunciation)}"></label>
      <label>Temporary need in this period<select id="dirAccess"><option value="">None</option><option value="front">Required front seat</option><option value="ada">Accessible desk</option><option value="aisle">Aisle preference</option></select></label>
      <label>From (blank for today)<input type="date" id="dirFrom" value="${esc(s.accessFrom)}"></label>
      <label>Through<input type="date" id="dirUntil" value="${esc(s.accessUntil)}"></label>
      <label><input type="checkbox" id="dirSync"> Copy pronunciation and preferred name to linked periods</label>
      ${linked.length>1?'<label><input type="checkbox" id="dirNeeds"> Replace general permanent needs in linked periods. Keep local zones, separation rules and notes.</label><label><input type="checkbox" id="dirUnlink"> Unlink this enrollment instead of copying changes</label>':''}
      <div class="hubBar"><button data-hub="saveProfile" >Save profile</button><button class="secondary" data-hub="directory">Directory</button></div>
      ${local||linked.some(x=>x.c===active)?'':`<h3>Enroll in ${esc(active.name)}</h3>
      <p>Review school number and name first. Existing records with the same name and number can be linked. Notes, temporary needs, room zones and separation links stay in the source period.</p>
      <label><input type="checkbox" id="dirCarry"> Copy general permanent needs to a new enrollment</label>
      <button data-hub="enroll">Enroll or link in current class</button>`}`,(a,b)=>{
      guard();
      if(a==='directory')return open();
      if(active!==activeClassRecord()||!rows().some(x=>x.c===c&&x.s===s))throw Error('Reopen the directory.');
      if(a==='saveProfile'){
        const until=el('dirUntil').value,k=el('dirAccess').value;
        if(k&&until<classroomDay())throw Error('Choose today or a future end date.');
        const from=el('dirFrom').value;
        if(k&&from>until)throw Error('End date must follow the start date.');
        ClassroomState.change(version,'setup','Student profile',()=>{
          s.temporaryAccess=k;s.accessFrom=k?from:'';s.accessUntil=k?until:'';
          s.pronunciation=el('dirSay').value.trim();s.nickName=el('dirNickname').value.trim();
          if(el('dirUnlink')?.checked){s.personKey='';return;}
          for(const x of linked){
            if(el('dirSync').checked){x.s.pronunciation=s.pronunciation;x.s.nickName=s.nickName;}
            if(el('dirNeeds')?.checked)for(const key of ['front','side','surface','aisle','ada','nearTeacher','awayDoor','awayWindow'])
              x.s.requirements[key]=s.requirements[key];
          }
        });
        return open();
      }else{
        const existing=state.students.filter(x=>x.schoolId===s.schoolId);
        let dest=existing[0];
        if(existing.length>1||dest&&(dest.todayGuest||dest.firstName!==s.firstName||dest.lastName!==s.lastName||dest.personKey&&s.personKey&&dest.personKey!==s.personKey))
          throw Error('Review conflicting student numbers or names before linking.');
        if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent=dest?'Confirm same student':'Confirm enrollment';return;}
        pushUndoSnapshot('Link student');
        if(!dest)dest=enrollRecord({id:uid('student'),schoolId:s.schoolId,firstName:s.firstName,lastName:s.lastName,nickName:s.nickName,grade:s.grade,pronunciation:s.pronunciation,
          requirements:el('dirCarry').checked?{...s.requirements,preferredZoneIds:[],excludedZoneIds:[],minDistanceStudentIds:[]}:{}});
        dest.personKey=s.personKey=s.personKey||dest.personKey||uid('person');
      }
      persistActiveClass();renderAll();scheduleLinkedAutoSave();open();
    });
    el('dirAccess').value=s.temporaryAccess||'';
  }
  return {open,profile,rows};
})();
