// The directory indexes the current planner only. Local student keys never cross classes.
const StudentDirectory=(()=>{
  const esc=escapeHtml;
  const general=['front','side','surface','aisle','ada','nearTeacher','awayDoor','awayWindow'];
  const needsLabels={front:'Front',side:'Side',surface:'Surface',aisle:'Aisle',ada:'Accessible desk',nearTeacher:'Near teacher',awayDoor:'Away from door',awayWindow:'Away from window',preferredZoneIds:'Preferred zones',excludedZoneIds:'Excluded zones',preferredStudentIds:'Preferred peers',minDistanceStudentIds:'Keep apart'};
  function changeSummary(before,after){
    const changes=[];
    for(const [key,label] of Object.entries(needsLabels)){
      const old=before.requirements?.[key],next=after.requirements?.[key];
      if(JSON.stringify(old??null)===JSON.stringify(next??null))continue;
      if(Array.isArray(old)&&Array.isArray(next)&&old.length===next.length){
        changes.push(label+' · '+old.filter(id=>!next.includes(id)).length+' replaced');
        continue;
      }
      const describe=value=>Array.isArray(value)?value.length:typeof value==='boolean'?(value?'on':'off'):value||'none';
      changes.push(label+' '+describe(old)+' → '+describe(next));
    }
    const dates=s=>s.temporaryAccess?(needsLabels[s.temporaryAccess]+' '+(s.accessFrom||'')+' through '+s.accessUntil):'none';
    if(dates(before)!==dates(after))changes.push('Temporary '+dates(before)+' → '+dates(after));
    return changes.join(', ');
  }
  function recordChange(before,after,reason){
    const change=changeSummary(before,after);
    if(change)after.accommodationHistory=[...(before.accommodationHistory||[]),{
      date:classroomDay(),change:change.slice(0,450),reason:String(reason||'').trim().slice(0,120)
    }].slice(-20);
  }
  function guard(){
    if(uiState.pageLocked||uiState.visibilityMode||!SharedDriveCollaborationV64.currentUserCanEdit('setup')||
      !SharedDriveCollaborationV64.currentUserCanEdit('classes'))throw Error('Class and roster access required.');
  }
  const local=c=>c.id===state.activeClassId;
  const room=c=>local(c)?state.freeformLayout:c.freeformLayout;
  function enrollment(c){
    if(local(c))return ClassroomState.roster('enrolled');
    const guests=new Set(c.todaySession?.guestStudentIds||[]);
    return c.students.filter(s=>!s.todayGuest&&!s.archived&&!guests.has(s.id));
  }
  function rows(){
    return state.classes.filter(c=>!c.archived).flatMap(c=>enrollment(c).map(s=>({c,s})));
  }
  // ClassroomState.stamp guards the active period. Also detect a concurrent edit in any linked period.
  function review(periods=[]){
    const version=ClassroomState.stamp(),original=activeClassRecord(),students=state.students,others=[...new Set(periods.filter(c=>!local(c)))];
    const signature=()=>hashString(stableJsonStringify(others.map(c=>[c.name,c.archived,c.students,c.todaySession,
      c.groups,c.zones,c.ruleOverrides,c.freeformLayout,c.roomRevision,c.itemHolds,c.teamReservation,c.temporarySeats])));
    const saved=signature();
    return (label,write,feedback)=>{
      guard();
      if(activeClassRecord()!==original||state.students!==students)throw Error('Reopen the directory after reloading the class.');
      if(others.some(c=>!state.classes.includes(c))||saved!==signature())throw Error('Another period changed. Reopen the directory to review it.');
      ClassroomState.change(version,'setup',label,write);
      open(feedback);
    };
  }
  const names=s=>[s.firstName,s.lastName].map(v=>v.trim().toLowerCase()).join(' ');
  const duplicate=(s,t)=>s!==t&&((s.schoolId&&s.schoolId===t.schoolId)||(names(s).trim()&&names(s)===names(t)));
  function due(s){
    if(!s.temporaryAccess||!s.accessUntil)return '';
    const limit=new Date();limit.setDate(limit.getDate()+7);
    return s.accessUntil<=classroomDay(limit)?(s.accessUntil<classroomDay()?'Expired ':'Ends ')+s.accessUntil:'';
  }
  const options=items=>items.map(([value,title])=>'<option value="'+esc(value)+'">'+esc(title)+'</option>').join('');
  const reasonField='<label>Reason for change (optional)<input id="dirReason" maxlength="120"></label><p>Visible to anyone who unlocks this full planner. Leave out private details.</p>';
  const directoryButton='<button class="secondary" data-hub="directory">Directory</button>';
  function open(feedback){
    guard();
    const list=rows(),active=activeClassRecord(),current=enrollment(active);
    const duplicates=new Set(),byNumber=new Map(),byName=new Map();
    for(const s of current){
      for(const [index,key] of [[byNumber,s.schoolId],[byName,names(s).trim()]]){
        if(!key)continue;
        if(index.has(key)){duplicates.add(index.get(key));duplicates.add(s);}
        else index.set(key,s);
      }
    }
    const expiry=list.filter(row=>due(row.s)).length;
    const version=feedback&&ClassroomState.stamp();
    const saved=feedback?'<article id="dirPlacement"><h3>Seating after save</h3><p role="status">'+esc(feedback.summary)+'</p><div class="hubBar">'+
      (feedback.placement?'<button data-hub="placement">Review seating in '+esc(active.name)+'</button>':'')+
      feedback.other.map(({c},i)=>'<button class="secondary" data-hub="reviewPeriod" data-i="'+i+'">Switch to '+esc(c.name)+' and review</button>').join('')+
      '</div></article>':'';
    const panel=ClassroomHome.panel('Student directory',saved+
      '<label>Find by name, class or school ID<input type="search" id="dirFind"></label>'+
      '<div class="hubBar"><label>Show<select id="dirFilter">'+options([['all','All periods'],['local',active.name],
        ['due','Expired or ending within 7 days ('+expiry+')'],['duplicates','Possible duplicates here ('+duplicates.size+')']])+'</select></label>'+
      '<button data-hub="bulkNeeds">Edit multiple needs in '+esc(active.name)+'</button></div>'+
      '<p>Choose an enrollment to review needs, transfer or merge duplicates. Matching names never link automatically.</p>'+
      '<div id="dirList" class="hubCards"></div>',(a,b)=>{
        if(a==='bulkNeeds')return bulk();
        if(a==='placement'||a==='reviewPeriod'){
          guard();
          ClassroomState.assertCurrent(version,'setup');
          if(a==='placement'){ClassroomHome.close();return NeedsPlacement.report(feedback.placement);}
          const {c,s}=feedback.other[b.dataset.i];
          if(!state.classes.includes(c)||c.archived||!enrollment(c).includes(s))throw Error('Reopen the directory to review this period.');
          ClassroomHome.close();switchClass(c.id);Classroom.navigate('chart');
          if(!ClassroomState.roster().some(t=>t.id===s.id))return profile(c.id,s.id);
          return SeatReview.open(s.id);
        }
        const {c,s}=list[b.dataset.i];profile(c.id,s.id);
      });
    const render=()=>{
      const match=rosterMatcher(el('dirFind').value),filter=el('dirFilter').value;
      const result=list.map(({c,s},i)=>({c,s,i})).filter(({s,c})=>match(s,c.name)&&
        (filter==='all'||filter==='local'&&local(c)||filter==='due'&&due(s)||filter==='duplicates'&&duplicates.has(s)));
      panel.querySelector('#dirList').innerHTML=result.slice(0,100).map(({s,c,i})=>'<button class="secondary" data-hub="person" data-i="'+i+'">'+
        [studentFullName(s),s.schoolId,c.name,due(s),duplicates.has(s)?'Review duplicate':''].filter(Boolean).map(esc).join(' · ')+'</button>').join('');
      el('hubStatus').textContent=result.length>100?'First 100 results. Narrow your search.':result.length+' enrollments';
    };
    el('dirFind').oninput=render;el('dirFilter').onchange=render;render();
  }
  const choice={
    front:[['none','No preference'],['prefer','Prefer front'],['require','Require front']],
    side:[['none','No preference'],['left','Left'],['right','Right']],
    surface:[['any','Any height'],['standard','Standard'],['high','High']]
  };
  const choices=k=>options(choice[k]||[['yes','Yes'],['no','No']]);
  const read=(k,input)=>choice[k]?input.value:input.value==='yes';
  // Merging duplicates and editing other periods leave their assignments in place.
  function stationaryImpact(changes){
    const periods=new Map(),result=[];
    for(const {c,s,next} of changes){
      if(!periods.has(c))periods.set(c,new Map());
      periods.get(c).set(s.id,next);
    }
    for(const [c,updates] of periods){
      const records=local(c)?state:c;
      const students=enrollment(c).map(s=>updates.get(s.id)||s);
      const layout={...room(c),zones:records.zones},assigned=ClassroomEngine.seats(layout);
      for(const student of updates.values()){
        const seat=assigned.find(o=>o.assignedStudentId===student.id);
        result.push(studentDisplay(student)+' in '+c.name+' · '+NeedsPlacement.seatName(layout,seat)+'.');
      }
      const findings=evaluateCurrentRuleViolations({students,seats:ClassroomEngine.rules(layout),includeUnseated:false,
        groups:records.groups,zones:records.zones,ruleOverrides:records.ruleOverrides});
      for(const issue of findings){
        if(issue.studentIds.some(id=>updates.has(id)))result.push(issue.message);
      }
    }
    return result.join(' ');
  }
  function reviewNeeds(changes,recheck){
    const needs=changes.filter(({s,next,c})=>changeSummary(s,next)||recheck&&local(c)&&seatingNeedCount(s));
    if(!needs.length)return null;
    const current=needs.filter(({c})=>local(c)),other=needs.filter(({c})=>!local(c));
    // Future-only edits don't move today's seats. A deliberate re-save of an
    // active need does re-evaluate it, even if there is no history entry.
    const now=current.filter(({s,next})=>NeedsPlacement.changed(s,next)||!changeSummary(s,next));
    const placement=NeedsPlacement.plan(now,{recheck:true});
    const unchanged=current.filter(({s,reciprocal})=>!reciprocal&&!placement.results.some(r=>r.id===s.id));
    const summary=[PeerRules.summary(changes),placement.summary,unchanged.length?stationaryImpact(unchanged)+' Today’s needs are unchanged.':'',
      other.length?stationaryImpact(other)+' Other periods keep their current seats. Switch periods to review them.':'',
      'Undo restores needs and seats together.'].filter(Boolean).join(' ');
    return {placement:placement.results.length?placement:null,other:other.filter(row=>!row.reciprocal),summary};
  }
  function saveNeeds(commit,label,changes,feedback){
    commit(label,()=>{
      PeerRules.apply(changes,el('dirReason').value);
      if(feedback?.placement)NeedsPlacement.apply(feedback.placement);
    },feedback);
  }
  function bulk(){
    guard();
    const c=activeClassRecord(),list=enrollment(c),commit=review();
    let changes,feedback;
    const panel=ClassroomHome.panel('Edit multiple needs',
      '<h3>'+esc(c.name)+'</h3><p>Update one permanent need for selected students in this period. Linked periods stay unchanged.</p>'+
      '<div class="hubBar"><label>Need<select id="bulkField">'+options(general.map(k=>[k,needsLabels[k]]))+'</select></label>'+
      '<label>New setting<select id="bulkValue">'+choices('front')+'</select></label></div>'+
      '<details open><summary>Choose students</summary><div class="hubCards">'+
      list.map((s,i)=>'<label><input type="checkbox" data-bulk="'+i+'">'+esc(studentFullName(s)+' · '+s.schoolId)+'</label>').join('')+
      '</div></details>'+reasonField+'<p id="bulkPreview" role="status"></p><div class="hubBar"><button data-hub="saveBulk">Apply changes</button>'+directoryButton+'</div>',a=>{
        if(a==='directory')return open();
        if(!changes.length)throw Error('Choose students with needs to update or recheck.');
        saveNeeds(commit,'Edit multiple needs',changes,feedback);
      });
    const plan=()=>{
      const k=el('bulkField').value,val=read(k,el('bulkValue'));
      return Array.from(panel.querySelectorAll('[data-bulk]:checked'),input=>{
        const s=list[input.dataset.bulk];
        return {s,c,next:{...s,requirements:{...s.requirements,[k]:val}}};
      }).filter(({s,next})=>s.requirements[k]!==next.requirements[k]||seatingNeedCount(s));
    };
    const preview=()=>{
      changes=PeerRules.expand(plan());feedback=reviewNeeds(changes,true);
      const count=changes.filter(({s,next})=>changeSummary(s,next)).length;
      el('bulkPreview').textContent=count+(count===1?' change. ':' changes. ')+changes.map(({s,next})=>
        studentDisplay(s)+' in '+c.name+' · '+(changeSummary(s,next)||'Recheck existing needs')).join('. ')+
        (feedback?'. '+feedback.summary:'');
      const save=panel.querySelector('[data-hub=saveBulk]');
      save.disabled=!changes.length;
      save.textContent=feedback?.placement?.moved?'Save & move':changes.length&&!count?'Recheck seats':'Apply changes';
    };
    panel.oninput=e=>{
      if(e.target.id==='bulkField')el('bulkValue').innerHTML=choices(e.target.value);
      panel.dataset.dirty='yes';
      if(e.target.id!=='dirReason')preview();
    };
    preview();
  }
  function portableEnrollment(s,carry){
    const requirements=carry?Object.fromEntries(general.map(k=>[k,s.requirements[k]])):{};
    return normalizeStudent({id:uid('student'),schoolId:s.schoolId,firstName:s.firstName,lastName:s.lastName,
      nickName:s.nickName,grade:s.grade,pronunciation:s.pronunciation,requirements});
  }
  function checkDeparture(c,s){
    if(!SharedDriveCollaborationV64.currentUserCanEdit('seating')||!SharedDriveCollaborationV64.currentUserCanEdit('setup'))
      throw Error('Seating and group access required.');
    if(todaySessionActive()||c.temporarySeats)throw Error('End attendance and temporary seating first.');
    if(!enrollment(c).includes(s))throw Error('Reopen this enrollment.');
    const layout=deepClone(state.freeformLayout);
    for(const seat of ClassroomEngine.seats(layout))if(seat.assignedStudentId===s.id){
      if(ClassroomEngine.fixed(layout,seat))throw Error('Unlock this student’s seat before changing enrollment.');
      seat.assignedStudentId=null;
    }
    ClassroomTeam.assertFree(c);
    ClassroomState.validateRoom(layout,false);
  }
  function archive(s){
    state.rosterArchive.push(deepClone(s));
    unlinkEnrollment(s.id);
    state.students=state.students.filter(t=>t!==s);
    for(const group of activeClassRecord().rosterSourceGroups)group.studentIds=group.studentIds.filter(id=>id!==s.id);
  }
  function transfer(s,target,carry){
    const source=activeClassRecord();
    checkDeparture(source,s);
    if(!target||target.archived||source===target)throw Error('Choose a different active period.');
    if(target.todaySession?.active||target.temporarySeats)throw Error('End attendance and temporary seating in the destination first.');
    if(target.students.some(t=>t.schoolId===s.schoolId||s.personKey&&t.personKey===s.personKey))
      throw Error('This student or school ID is already enrolled there. Review both profiles.');
    if(target.rosterArchive.some(t=>t.schoolId===s.schoolId))throw Error('Review the withdrawn record in that period first.');
    const next=portableEnrollment(s,carry);
    next.personKey=s.personKey;
    target.students.push(next);
    archive(s);
  }
  function merge(keep,other,preview=false){
    checkDeparture(activeClassRecord(),other);
    if(!enrollment(activeClassRecord()).includes(keep)||!duplicate(keep,other))throw Error('Review these profiles again.');
    if(keep.personKey&&other.personKey&&keep.personKey!==other.personKey)throw Error('Conflicting profile links. Review the linked periods first.');
    const next=deepClone(keep);
    for(const key of ['firstName','lastName','nickName','pronunciation','grade','personKey'])
      if(!next[key])next[key]=other[key];
    for(const key of general){
      const incoming=other.requirements[key];
      if(!incoming||['none','any'].includes(incoming))continue;
      const current=next.requirements[key];
      if(current&&current!==incoming&&!['none','any'].includes(current)){
        if(key==='front'){next.requirements.front='require';continue;}
        throw Error('Resolve conflicting '+needsLabels[key]+' settings before merging.');
      }
      next.requirements[key]=incoming;
    }
    if(other.temporaryAccess){
      if(next.temporaryAccess&&['temporaryAccess','accessUntil','accessFrom'].some(k=>keep[k]!==other[k]))
        throw Error('Review conflicting temporary needs before merging.');
      for(const k of ['temporaryAccess','accessUntil','accessFrom'])next[k]=other[k];
    }
    const first=PeerRules.current(keep),second=PeerRules.current(other);
    for(const k of ['excludedZoneIds','preferredZoneIds','minDistanceStudentIds','preferredStudentIds'])
      next.requirements[k]=[...new Set([...first[k],...second[k]])]
        .filter(id=>k.endsWith('ZoneIds')||id!==keep.id&&id!==other.id);
    const req=next.requirements;
    req.preferredStudentIds=req.preferredStudentIds.filter(id=>!req.minDistanceStudentIds.includes(id));
    req.preferredZoneIds=req.preferredZoneIds.filter(id=>!req.excludedZoneIds.includes(id));
    if(preview)return [changeSummary(keep,next),stationaryImpact([{c:activeClassRecord(),s:keep,next}])].filter(Boolean).join('. ');
    for(const g of [...state.groups,...state.zones])if(g.studentIds.includes(other.id)&&!g.studentIds.includes(keep.id))g.studentIds.push(keep.id);
    for(const t of state.students)if(t!==other&&t!==keep){
      const r=t.requirements;
      for(const key of ['minDistanceStudentIds','preferredStudentIds'])if(r[key].includes(other.id)&&!r[key].includes(keep.id))r[key].push(keep.id);
      r.preferredStudentIds=r.preferredStudentIds.filter(id=>!r.minDistanceStudentIds.includes(id));
    }
    recordChange(keep,next,'Merged duplicate');
    Object.assign(keep,next);
    archive(other);
  }
  function history({c,s}){
    const showAttendance=SharedDriveCollaborationV64.currentInterfaceMode('attendance')!=='none';
    const daily=showAttendance?c.daily?.history||[]:[],assigned=ClassroomEngine.seats(room(c)),seat=assigned.findIndex(o=>o.assignedStudentId===s.id);
    const groups=(local(c)?state.groups:c.groups).filter(g=>g.studentIds.includes(s.id)).map(g=>g.name);
    const present=daily.filter(h=>h.present?.includes?.(s.id)).length,absent=daily.filter(h=>h.absent?.includes?.(s.id)).length;
    return '<article><h3>'+esc(c.name)+'</h3><p>'+(seat<0?'Waiting':'Seat '+(seat+1))+' · Groups · '+esc(groups.join(', ')||'None')+'</p>'+
      (showAttendance?'<p>Attendance records · '+present+' present · '+absent+' absent · '+daily.filter(h=>h.type==='pick'&&h.id===s.id).length+' calls</p>':'')+
      c.rotationHistory.slice(-6).reverse().map(r=>{
        const p=r.places.find(p=>p.student===s.id),n=assigned.findIndex(o=>o.id===p?.id);
        return '<p>'+esc(r.date)+' · '+(n<0?'No matching seat':'Seat '+(n+1))+'</p>';
      }).join('')+
      (s.accommodationHistory||[]).slice().reverse().map(h=>'<p>'+esc([h.date,h.change,h.reason].filter(Boolean).join(' · '))+'</p>').join('')+'</article>';
  }
  function departureControls(s,targets,candidates){
    if(!targets.length&&!candidates.length)return '';
    const consequences='<p>Archives the departing record in Withdrawn students. This clears its seat and removes it from active groups. Its notes and history stay in this class. Review saved plans before reuse. Undo restores both records.</p>';
    return (targets.length?'<details><summary>Transfer to another period</summary>'+consequences+
      '<label>Destination<select id="dirTarget">'+options(targets.map((c,i)=>[String(i),c.name]))+'</select></label>'+
      '<p>'+esc(studentDisplay(s))+' will join the waiting list. General permanent needs can follow. Temporary needs, peers and zones stay here.</p>'+
      '<label><input type="checkbox" id="transferNeeds" checked> Carry general permanent needs</label>'+
      '<button data-hub="transfer">Review transfer</button></details>':'')+
      (candidates.length?'<details><summary>Review possible duplicates</summary>'+consequences+
      '<p>Keep '+esc(studentFullName(s)+' · '+s.schoolId)+' and fill missing details. Combine groups and needs. The current school ID and seat stay. The other record’s notes are only available in the archive. Verify both identities.</p>'+
      '<label>Merge and archive<select id="dirDuplicate">'+options(candidates.map((t,i)=>[String(i),studentFullName(t)+' · '+t.schoolId]))+'</select></label>'+
      '<p id="mergePreview" role="status"></p><button data-hub="merge">Review merge</button></details>':'');
  }
  function profile(classId,id){
    guard();
    const list=rows(),row=list.find(({c,s})=>c.id===classId&&s.id===id);
    if(!row)throw Error('Reopen the directory.');
    const {c,s}=row,active=activeClassRecord(),here=local(c);
    const linked=list.filter(x=>x.s===s||s.personKey&&s.personKey===x.s.personKey);
    const matches=list.filter(x=>x.s!==s&&x.s.schoolId===s.schoolId&&!linked.includes(x));
    const targets=here?state.classes.filter(t=>!t.archived&&t!==c):[];
    const peers=enrollment(c).filter(t=>t!==s),candidates=here?peers.filter(t=>duplicate(s,t)):[];
    const commit=review([...targets,...linked.map(x=>x.c)]);
    let changes,feedback;
    const peerControls=peers.map((peer,i)=>'<label>'+esc(studentFullName(peer)+' · '+peer.schoolId)+
      '<select data-peer="'+i+'"><option value="">No preference</option><option value="prefer">Prefer nearby</option><option value="avoid">Keep apart</option></select></label>').join('');
    const panel=ClassroomHome.panel('Enrollment & needs',
      '<h3>'+esc(studentFullName(s)+' · '+s.schoolId)+'</h3><p>Enrolled in '+linked.map(x=>esc(x.c.name)).join(', ')+'</p>'+
      (matches.length?'<p>Review same-number records in '+matches.map(x=>esc(x.c.name)).join(', ')+'</p>':'')+
      '<details><summary>Groups, seats, attendance and needs history</summary><div class="hubCards">'+linked.map(history).join('')+'</div></details>'+
      '<h3>'+esc(c.name)+'</h3><div class="hubCards"><article>'+
      '<label>Preferred name<input id="dirNickname" maxlength="80" value="'+esc(s.nickName)+'"></label>'+
      '<label>Pronunciation<input id="dirSay" maxlength="90" value="'+esc(s.pronunciation)+'"></label>'+
      '<label>Temporary need<select id="dirAccess"><option value="">None</option><option value="front">Required front seat</option><option value="ada">Accessible desk</option><option value="aisle">Aisle preference</option></select></label>'+
      '<label>From (blank for today)<input type="date" id="dirFrom" value="'+esc(s.accessFrom)+'"></label>'+
      '<label>Through<input type="date" id="dirUntil" value="'+esc(s.accessUntil)+'"></label><p>'+esc(due(s))+'</p></article>'+
      '<article><h3>Permanent needs</h3>'+general.map(k=>'<label>'+needsLabels[k]+'<select data-general="'+k+'">'+choices(k)+'</select></label>').join('')+'</article></div>'+
      (peers.length?'<details><summary>Preferred and avoided peers</summary><p>Changing Keep apart updates both students’ lists in this period. Prefer nearby applies only to this student. Group rules still apply.</p><div class="hubCards">'+peerControls+'</div></details>':'')+
      reasonField+
      (linked.length>1?'<label><input type="checkbox" id="dirSync"> Copy pronunciation and preferred name to linked periods</label>'+
      '<label><input type="checkbox" id="dirNeeds"> Replace general permanent needs in linked periods. Keep zones, peer rules and notes.</label>'+
      '<label><input type="checkbox" id="dirUnlink"> Unlink this enrollment instead of copying changes</label>':'')+
      '<p role="status" id="dirImpact"></p><div class="hubBar"><button data-hub="saveProfile">Save profile</button>'+directoryButton+'</div>'+
      departureControls(s,targets,candidates)+
      (here||linked.some(x=>x.c===active)?'':'<h3>Enroll in '+esc(active.name)+'</h3>'+
      '<p>Review school number and name first. Notes, temporary needs, peers and room rules stay in the source period.</p>'+
      '<label><input type="checkbox" id="dirCarry"> Copy general permanent needs to a new enrollment</label>'+
      '<button data-hub="enroll">Enroll or link in current class</button>'),(action,b)=>{
        guard();
        if(action==='directory')return open();
        if(active!==activeClassRecord()||!rows().some(x=>x.c===c&&x.s===s))throw Error('Reopen the directory.');
        if(action==='saveProfile'){
          const k=el('dirAccess').value,until=el('dirUntil').value,from=el('dirFrom').value;
          if(k&&until<classroomDay()&&!(k===s.temporaryAccess&&from===s.accessFrom&&until===s.accessUntil))throw Error('Choose today or a future end date.');
          if(k&&from>until)throw Error('End date must follow the start date.');
          saveNeeds(commit,'Student profile',changes,feedback);
          return;
        }
        if(panel.dataset.dirty==='yes')throw Error('Save your profile edits first.');
        if(action==='transfer'||action==='merge'){
          const target=targets[el('dirTarget')?.value],other=candidates[el('dirDuplicate')?.value];
          if(!b.dataset.confirm){
            if(action==='merge')el('mergePreview').textContent=merge(s,other,true);
            else checkDeparture(active,s);
            b.dataset.confirm='yes';
            b.textContent=action==='transfer'?'Confirm transfer to '+target.name:'Confirm merge of '+studentFullName(other)+' · '+other.schoolId;
            return;
          }
          if(action==='transfer')commit('Transfer enrollment',()=>transfer(s,target,el('transferNeeds').checked));
          else commit('Merge duplicate enrollment',()=>merge(s,other));
          return;
        }
        if(action!=='enroll')return;
        const existing=state.students.filter(x=>x.schoolId===s.schoolId);
        let dest=existing[0];
        if(existing.length>1||dest&&(dest.todayGuest||dest.firstName!==s.firstName||dest.lastName!==s.lastName||dest.personKey&&s.personKey&&dest.personKey!==s.personKey))
          throw Error('Review conflicting student numbers or names before linking.');
        if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent=dest?'Confirm same student':'Confirm enrollment';return;}
        commit('Link student',()=>{
          if(!dest)dest=enrollRecord(portableEnrollment(s,el('dirCarry').checked));
          dest.personKey=s.personKey=s.personKey||dest.personKey||uid('person');
        });
      });
    el('dirAccess').value=s.temporaryAccess||'';
    for(const input of panel.querySelectorAll('[data-general]')){
      const k=input.dataset.general;
      input.value=choice[k]?s.requirements[k]:s.requirements[k]?'yes':'no';
    }
    const stored=PeerRules.current(s,c);
    for(const input of panel.querySelectorAll('[data-peer]')){
      const key=peers[input.dataset.peer].id;
      input.value=stored.minDistanceStudentIds.includes(key)?'avoid':stored.preferredStudentIds.includes(key)?'prefer':'';
    }
    function plan(){
      const unlink=el('dirUnlink')?.checked,sync=!unlink&&el('dirSync')?.checked,needs=!unlink&&el('dirNeeds')?.checked;
      const k=el('dirAccess').value;
      const selected=(value,current)=>{
        const ids=Array.from(panel.querySelectorAll('[data-peer]')).filter(x=>x.value===value).map(x=>peers[x.dataset.peer].id);
        // Peers omitted from this view (for example, a guest) must not lose a
        // stored rule. Preserve the existing order if no choice was changed.
        const available=new Set(peers.map(peer=>peer.id));
        ids.push(...current.filter(id=>!available.has(id)));
        return ids.length===current.length&&current.every(id=>ids.includes(id))?current:ids;
      };
      const req=Object.fromEntries(Array.from(panel.querySelectorAll('[data-general]'),input=>[input.dataset.general,read(input.dataset.general,input)]));
      return linked.filter(x=>x.s===s||needs||sync).map(x=>{
        const next={...x.s,requirements:{...x.s.requirements}};
        if(x.s===s||sync){next.nickName=el('dirNickname').value.trim();next.pronunciation=el('dirSay').value.trim();}
        if(x.s===s||needs)Object.assign(next.requirements,req);
        if(x.s===s){
          Object.assign(next,{temporaryAccess:k,accessFrom:k?el('dirFrom').value:'',accessUntil:k?el('dirUntil').value:''});
          if(unlink)next.personKey='';
          next.requirements.preferredStudentIds=selected('prefer',stored.preferredStudentIds);
          next.requirements.minDistanceStudentIds=selected('avoid',stored.minDistanceStudentIds);
        }
        return {...x,next,editsPeers:x.s===s};
      });
    }
    function preview(){
      changes=PeerRules.expand(plan());
      const profileOnly=el('dirUnlink')?.checked||el('dirSync')?.checked||
        el('dirNickname').value.trim()!==s.nickName||el('dirSay').value.trim()!==s.pronunciation;
      const recheck=el('dirNeeds')?.checked||here&&!profileOnly;
      feedback=reviewNeeds(changes,recheck);
      el('dirImpact').textContent='Review · '+changes.filter(x=>!x.reciprocal).map(({c,s,next})=>c.name+' · '+
        (changeSummary(s,next)||(recheck&&local(c)&&seatingNeedCount(s)?'Recheck existing needs':'Profile only'))).join('. ')+'. '+(feedback?.summary||'');
      panel.querySelector('[data-hub=saveProfile]').textContent=feedback?.placement?.moved?'Save & move':'Save profile';
    }
    panel.oninput=e=>{
      if(el('mergePreview'))el('mergePreview').textContent='';
      for(const button of panel.querySelectorAll('[data-confirm]')){
        delete button.dataset.confirm;
        button.textContent={merge:'Review merge',transfer:'Review transfer',enroll:'Enroll or link in current class'}[button.dataset.hub];
      }
      if(e.target.matches('#dirCarry,#dirTarget,#dirDuplicate,#transferNeeds'))return;
      panel.dataset.dirty='yes';
      if(e.target.id!=='dirReason')preview();
    };
    preview();
  }
  return {open,profile,rows,recordChange};
})();
