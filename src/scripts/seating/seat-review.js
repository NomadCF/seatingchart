// Evaluate a copy using the same eligibility and rule checks as the main chart.
const SeatReview=(()=>{
  const esc=escapeHtml;
  const signature=room=>stableJsonStringify([state.activeClassId,room,state.students,state.groups,state.todaySession]);
  function open(studentId=''){
    const E=ClassroomEngine,original=E.fresh(),before=E.seats(original),roster=seatingStudents();
    const stamp=signature(original),alerts=E.alerts(original),fixed=s=>E.fixed(original,s);
    const ids=new Set(roster.map(s=>s.id));
    const assigned=new Map(before.map((s,i)=>[s.assignedStudentId,i]));
    const waiting=roster.filter(s=>!assigned.has(s.id));
    const affected=new Set([...waiting.map(s=>s.id),...alerts.flatMap(a=>a.studentIds)]);
    const name=id=>esc(getStudent(id)?studentDisplay(getStudent(id)):'Waiting');
    const number=i=>i===undefined?'Waiting':'#'+(i+1);
    const eligible=(id,i)=>E.eligible(getStudent(id),descriptors.get(before[i].id));
    const info=E.rules(original);
    const descriptors=new Map(freeformObjectsSorted(before.slice()).map((s,i)=>[s.id,info[i]]));
    let proposed=null,choices=[];
    const node=ClassroomHome.panel('Review seating',`
      <div class="hubBar"><button data-hub="fix">Fix only conflicts & waiting</button>
      <select id="seatGroup" aria-label="Group to reshuffle"><option value="">Choose a group</option>${state.groups.map((g,i)=>'<option value="'+i+'">'+esc(g.name)+'</option>').join('')}</select>
      <button class="secondary" data-hub="subset">Preview group shuffle</button></div>
      <p>Locked places stay fixed. The repair preview keeps unaffected students in place.</p>
      <label>Student <select id="seatPerson">${roster.map((s,i)=>'<option value="'+i+'" '+(s.id===studentId?'selected':'')+'>'+esc(studentDisplay(s))+'</option>').join('')}</select></label>
      <div id="seatAlternatives"></div><section id="seatDiff" aria-live="polite"></section>
      <button data-hub="apply" hidden>Apply preview</button>`,action);
    const output=el('seatDiff'),apply=node.querySelector('[data-hub=apply]');
    function alternatives(){
      proposed=null;apply.hidden=true;output.textContent='';choices=[];
      const student=roster[el('seatPerson').value],region=el('seatAlternatives');
      if(!student){region.textContent='Add students first.';return;}
      const id=student.id,from=assigned.get(id),current=before[from],d=current&&descriptors.get(current.id);
      const reasons=alerts.filter(a=>a.studentIds.includes(id)).map(a=>a.message);
      const facts=d?[d.frontRatio<=.42?'Front':d.frontRatio>.65?'Back':'Middle',d.edge?'Aisle or edge':'Interior',d.surface+' height',d.nearAda?'Accessible area':''].filter(Boolean):[];
      region.innerHTML='<strong>'+number(from)+' · '+esc(facts.join(' · '))+'</strong><p>'+esc(reasons.join(' ')||(current?'No current rule warnings for this student.':'Choose a suitable open seat.'))+'</p>';
      if(current&&fixed(current)){region.append('Unlock this seat to move the student.');return;}
      const history=activeClassRecord().rotationHistory||[];
      const candidates=before.map((s,i)=>({s,i})).filter(({s,i})=>!s.assignedStudentId&&!fixed(s)&&eligible(id,i));
      const trials=info.map(s=>({...s}));
      const old=trials.find(s=>s.assignedStudentId===id);
      if(old)old.assignedStudentId=null;
      for(const {s,i} of candidates){
        const index=info.indexOf(descriptors.get(s.id));
        trials[index].assignedStudentId=id;
        const problems=evaluateCurrentRuleViolations({seats:trials,includeUnseated:false}).filter(a=>a.studentIds.includes(id));
        trials[index].assignedStudentId=null;
        if(problems.some(a=>a.severity==='bad'))continue;
        const repeats=history.filter(r=>r.places.some(p=>p.student===id&&p.id===s.id)).length;
        choices.push({i,problems,repeats});
      }
      choices.sort((a,b)=>a.problems.length-b.problems.length||a.repeats-b.repeats);
      region.innerHTML+=choices.length?'<h3>Open alternatives</h3>'+choices.slice(0,3).map(({i,problems,repeats},j)=>
        '<article class="seatChoice"><button class="secondary" data-hub="candidate" data-i="'+j+'">Preview seat '+number(i)+'</button><small>'+esc(problems.map(p=>p.message).join(' ')||'No rule warnings')+' · '+repeats+' prior rotations here</small></article>').join(''):'<p>No eligible open alternative. Review locks, capacity and required seating needs.</p>';
    }
    function preview(room){
      const after=E.seats(room),result=E.alerts(room);
      const moved=roster.map(s=>[s.id,assigned.get(s.id),after.findIndex(o=>o.assignedStudentId===s.id)]).filter(([,a,b])=>(a??-1)!==b);
      const unsafe=moved.some(([,a,b])=>b<0||fixed(after[b])||a!==undefined&&fixed(before[a]))||
        newRuleFindings(alerts,result).some(f=>f.severity==='bad');
      const pending=roster.filter(s=>!after.some(o=>o.assignedStudentId===s.id));
      output.innerHTML='<h3>Preview · '+moved.length+(moved.length===1?' change':' changes')+'</h3>'+moved.map(([id,a,b])=>'<div>'+name(id)+' · '+number(a)+' → '+(b<0?'Waiting':number(b))+'</div>').join('')+
        '<p>Waiting · '+pending.length+' · Checks · '+alerts.length+' → '+result.length+'</p>'+result.map(f=>'<p>'+esc(f.message)+'</p>').join('')+
        (unsafe?'<p>This preview would create a conflict or displace a student. Review the room first.</p>':'');
      proposed=!unsafe&&moved.length?room:null;apply.hidden=!proposed;
    }
    function action(a,b){
      if(a==='apply'){
        if(!proposed||!SharedDriveCollaborationV64.currentUserCanEdit('seating')||!CrossTabCoordinator.canWrite({announce:false})||uiState.pageLocked||uiState.visibilityMode||signature(E.fresh())!==stamp)throw Error('The chart or your access changed. Reopen the preview.');
        E.commit(proposed,'Apply seating preview');ClassroomHome.close();return;
      }
      const room=deepClone(original),seats=E.seats(room);
      if(a==='candidate'){
        const id=roster[el('seatPerson').value].id;
        if(assigned.has(id))seats[assigned.get(id)].assignedStudentId=null;
        seats[choices[b.dataset.i].i].assignedStudentId=id;
      }else{
        const group=state.groups[el('seatGroup').value];
        if(a==='subset'&&!group)throw Error('Choose a group first.');
        const pool=new Set([...(a==='fix'?affected:group.studentIds)].filter(id=>ids.has(id)));
        const target=new Set();
        for(const s of seats)if(!fixed(s)&&(!s.assignedStudentId||pool.has(s.assignedStudentId))){
          target.add(s.id);s.assignedStudentId=null;
        }
        E.arrange(room,{ids:pool,target});
      }
      preview(room);
    }
    el('seatPerson').onchange=alternatives;alternatives();
  }
  return {open};
})();
