// Evaluate a copy using the same eligibility and rule checks as the main chart.
const SeatReview=(()=>{
  const esc=escapeHtml;
  const signature=room=>ClassroomState.stamp(room);
  // Clip a sight line against the obstacle in its own rotated coordinate system.
  function blocked(from,to,item){
    const center=StudioModel.center(item),rad=-(item.rotation||0)*Math.PI/180;
    const local=p=>[(p.x-center.x)*Math.cos(rad)-(p.y-center.y)*Math.sin(rad),
      (p.y-center.y)*Math.cos(rad)+(p.x-center.x)*Math.sin(rad)];
    const a=local(from),b=local(to);
    let start=0,end=1;
    for(const [i,h] of [item.width/2,item.height/2].entries()){
      const d=b[i]-a[i];
      if(Math.abs(d)<1e-8){if(Math.abs(a[i])>h)return false;continue;}
      const u=(-h-a[i])/d,v=(h-a[i])/d;
      start=Math.max(start,Math.min(u,v));end=Math.min(end,Math.max(u,v));
    }
    return start<end;
  }
  function inspect(room){
    const {canvas,objects,physicalRoom:m}=room,w=canvas.width,h=canvas.height;
    const board=objects.find(o=>o.type==='board');
    const target=board?StudioModel.center(board):({left:{x:0,y:h/2},right:{x:w,y:h/2},bottom:{x:w/2,y:h}}[canvas.frontSide]||{x:w/2,y:0});
    const tall=objects.filter(o=>o.heightCm?o.heightCm>=120:['shelf','cabinet','wall'].includes(o.type));
    const paths=objects.filter(o=>['walkway','door','ada'].includes(o.type)).map(o=>({...StudioModel.bounds([o]),type:o.type}));
    return ClassroomEngine.seats(room).map((seat,i)=>{
      const center=StudioModel.center(seat),box=StudioModel.bounds([seat]),flags=[];
      if(tall.some(o=>blocked(center,target,o)))flags.push('Check sightline');
      for(const p of paths)if(p.left<box.right&&p.right>box.left&&p.top<box.bottom&&p.bottom>box.top)flags.push('Check '+p.type);
      const distance=m?.enabled?Math.hypot((center.x-target.x)*m.width/w,(center.y-target.y)*m.height/h).toFixed(1)+' '+m.unit:'';
      return {number:i+1,flags,distance};
    });
  }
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
    const counts=roster.map(s=>[s,info.filter(d=>E.eligible(s,d)).length]);
    const noSeats=counts.filter(([,count])=>!count).map(([s])=>esc(studentDisplay(s)));
    const historyIds=new Map((activeClassRecord().rotationHistory?.at(-1)?.places||[]).map(p=>[p.id,p.student]));
    const repeats=before.filter(o=>o.assignedStudentId&&historyIds.get(o.id)===o.assignedStudentId).length;
    const needs=roster.map(effectiveStudentRequirements);
    const capacity=[
      ['front',r=>r.front==='require',d=>d.frontRatio<=.42,'Move desks toward the board.'],
      ['accessible',r=>r.ada,d=>d.nearAda,'Review accessible places and clearances.'],
      ['high surface',r=>r.surface==='high',d=>d.surface==='high','Add a suitable high surface.']
    ].map(([label,test,match,tip])=>{
      const needed=needs.filter(test).length,available=info.filter(match).length;
      return needed>available?'<p role="alert">'+needed+' need '+label+' seating · '+available+' qualifying places. '+tip+'</p>':'';
    }).join('');
    const node=ClassroomHome.panel('Review seating',`
      ${capacity}
      <p>${roster.length-waiting.length}/${roster.length} seated · ${alerts.filter(a=>a.severity==='bad').length} conflicts · ${alerts.filter(a=>a.severity!=='bad').length} warnings · ${repeats} repeated seats</p>
      ${noSeats.length?'<p role="alert">No suitable desk in this room for '+noSeats.join(', ')+'. Review height, front, access and reserved places.</p>':''}
      ${before.length<roster.length?'<p>Short by '+(roster.length-before.length)+' places.</p>':''}
      <div class="hubBar"><button data-hub="fix">Fix only conflicts & waiting</button>
      <select id="seatGroup" aria-label="Group to reshuffle"><option value="">Choose a group</option>${state.groups.map((g,i)=>'<option value="'+i+'">'+esc(g.name)+'</option>').join('')}</select>
      <button class="secondary" data-hub="subset">Preview group shuffle</button></div>
      <p>Locked places stay fixed. The repair preview keeps unaffected students in place.</p>
      <details id="roomInspection"><summary>Room access & sightlines</summary>
      <p>Estimates to the first board or front midpoint. Objects marked 120 cm or taller, plus walls, cabinets and shelves of unknown height, are flagged for review. Check in person. Door and route checks use bounding boxes. Confirm all clearances on site.</p>
      <div></div></details>
      <label>Student <select id="seatPerson">${roster.map((s,i)=>'<option value="'+i+'" '+(s.id===studentId?'selected':'')+'>'+esc(studentDisplay(s))+'</option>').join('')}</select></label>
      <div id="seatAlternatives"></div><section id="seatDiff" aria-live="polite"></section>
      <button data-hub="apply" hidden>Apply preview</button>`,action);
    el('roomInspection').ontoggle=e=>{
      if(!e.target.open)return;
      const rows=inspect(original).filter(r=>r.flags.length||r.distance);
      e.target.querySelector('div').textContent=rows.map(r=>['#'+r.number,...r.flags,r.distance].filter(Boolean).join(' · ')).join(' | ')||'No flagged places. Enable room measurements for distances.';
    };
    const output=el('seatDiff'),apply=node.querySelector('[data-hub=apply]');
    function alternatives(){
      proposed=null;apply.hidden=true;output.textContent='';choices=[];
      const student=roster[el('seatPerson').value],region=el('seatAlternatives');
      if(!student){region.textContent='Add students first.';return;}
      const id=student.id,from=assigned.get(id),current=before[from],d=current&&descriptors.get(current.id);
      const reasons=alerts.filter(a=>a.studentIds.includes(id)).map(a=>a.message);
      const facts=d?[d.frontRatio<=.42?'Front':d.frontRatio>.65?'Back':'Middle',d.edge?'Aisle or edge':'Interior',d.surface+' height',d.nearAda?'Accessible area':''].filter(Boolean):[];
      region.innerHTML='<strong>'+number(from)+' · '+esc(facts.join(' · '))+'</strong><p>'+esc(reasons.join(' ')||(current?'No current rule warnings for this student.':'Choose a suitable open seat.'))+'</p>';
      if(d){
        const r=effectiveStudentRequirements(student);
        const notes=[r.front==='require'&&'Required front · '+(d.frontRatio<=.42?'met':'review'),
          r.ada&&'Accessible area · '+(d.nearAda?'met':'review'),r.aisle&&'Aisle preference · '+(d.edge?'met':'review'),
          r.surface!=='any'&&'Surface · '+(r.surface===d.surface?'met':'review'),
          'Previous rotations in this seat · '+(activeClassRecord().rotationHistory||[]).filter(r=>r.places.some(p=>p.id===current.id&&p.student===id)).length];
        region.innerHTML+='<details><summary>Why this seat?</summary>'+notes.filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>';
      }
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
        const prior=new Map(before.map(o=>[o.assignedStudentId,o.id]));
        E.arrange(room,{ids:pool,target,prior:a==='fix'?prior:null});
      }
      preview(room);
    }
    el('seatPerson').onchange=alternatives;alternatives();
  }
  return {open,inspect};
})();
