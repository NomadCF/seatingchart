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
  // Past placements retain seat IDs, so interpret them against the current room.
  function rotations(room,roster,includeCurrent=false){
    const E=ClassroomEngine,seats=E.seats(room),info=E.rules(room);
    const byId=new Map(freeformObjectsSorted(seats).map((s,i)=>[s.id,info[i]]));
    const past=new Map(roster.map(s=>[s.id,{seats:new Map(),partners:new Map(),back:0,count:0}]));
    const inc=(map,key)=>map.set(key,(map.get(key)||0)+1);
    const records=[...(activeClassRecord().rotationHistory||[])];
    if(includeCurrent)records.push({places:seats.map(o=>({id:o.id,student:o.assignedStudentId}))});
    for(const r of records.slice(-12)){
      const grouped=new Map();
      for(const p of r.places){
        const d=byId.get(p?.id),history=past.get(p?.student);
        if(!d||!history)continue;
        history.count++;if(d.frontRatio>.65)history.back++;
        inc(history.seats,p.id);
        if(!d.tableRef)continue;
        const peers=grouped.get(d.tableRef)||[];
        for(const id of peers)if(id!==p.student){
          inc(history.partners,id);inc(past.get(id).partners,p.student);
        }
        peers.push(p.student);grouped.set(d.tableRef,peers);
      }
    }
    return {past,byId};
  }

  // Find a set of students who collectively have fewer eligible seats than members.
  // This is a proof of a shortage for individual needs, independent of pair rules.
  function shortage(room,roster,byId,unavailable){
    const E=ClassroomEngine,places=E.seats(room),present=new Set(roster.map(s=>s.id));
    const reserved=FillOrder.heldIds();
    const skipped=FillOrder.skipped([...byId.values()],FillOrder.current(),room.canvas.frontSide);
    const held=s=>skipped.has(s.id)||s.id===unavailable||E.fixed(room,s)||reserved.has(s.id)||s.assignedStudentId&&!present.has(s.assignedStudentId);
    const fixed=new Set(places.filter(s=>E.fixed(room,s)||reserved.has(s.id)).map(s=>s.assignedStudentId));
    const open=places.filter(s=>!held(s)),options=new Map();
    for(const s of roster)if(!fixed.has(s.id)){
      const needs=effectiveStudentRequirements(s),groups=state.groups.filter(g=>g.studentIds.includes(s.id));
      options.set(s.id,open.filter(o=>E.eligible(s,byId.get(o.id),needs,groups)));
    }
    const at=new Map();
    function place(id,students,seats){
      if(students.has(id))return false;
      students.add(id);
      for(const o of options.get(id))if(!at.has(o)){at.set(o,id);return true;}
      for(const o of options.get(id))if(!seats.has(o)){
        seats.add(o);
        if(place(at.get(o),students,seats)){at.set(o,id);return true;}
      }
      return false;
    }
    for(const id of options.keys()){
      const students=new Set(),seats=new Set();
      if(!place(id,students,seats))return {students:[...students],places:seats.size};
    }
    return null;
  }

  function compare(original,unavailable=''){
    const E=ClassroomEngine,roster=seatingStudents(),ids=new Set(roster.map(s=>s.id));
    const {past,byId}=rotations(original,roster),before=E.seats(original),prior=new Map();
    const reserved=FillOrder.heldIds();
    const ranks=FillOrder.ranks([...byId.values()],FillOrder.current(),original.canvas.frontSide);
    const fillById=new Map([...byId.keys()].map((id,i)=>[id,ranks[i]||0]));
    for(const s of before)if(ids.has(s.assignedStudentId))prior.set(s.assignedStudentId,s.id);
    if(unavailable&&!before.some(s=>s.id===unavailable&&!E.fixed(original,s)&&!reserved.has(s.id)&&(!s.assignedStudentId||ids.has(s.assignedStudentId))))
      throw Error('Select a place that can be moved.');
    const projected=rotations(original,roster,true).past;
    const blocked=new Set(inspect(original).filter(r=>r.flags.includes('Check sightline')).map(r=>before[r.number-1].id));
    function evaluate(room,title){
      const alerts=E.alerts(room),hard=alerts.filter(a=>a.severity==='bad'),warnings=alerts.length-hard.length;
      const affected=new Set(hard.flatMap(a=>a.studentIds)),now=new Map(),tables=new Map();
      for(const s of E.seats(room)){
        const id=s.assignedStudentId;if(!ids.has(id))continue;
        now.set(id,s.id);
        if(s.tableRef){
          if(!tables.has(s.tableRef))tables.set(s.tableRef,[]);
          tables.get(s.tableRef).push(id);
        }
      }
      const moves=[...prior].filter(([id,seat])=>now.get(id)!==seat).length;
      const displaced=[...prior.keys()].some(id=>!now.has(id));
      let repeat=0,pairs=0,back=0,sight=0,met=0,fill=0;
      for(const [id,seat] of now){
        const d=byId.get(seat),previous=past.get(id);
        fill+=fillById.get(seat);
        if(!affected.has(id))met++;
        if(previous.seats.has(seat))repeat++;
        if(d.frontRatio>.65&&previous.back>=2&&previous.back*2>=previous.count)back++;
        if(blocked.has(seat))sight++;
        for(const peer of tables.get(d.tableRef)||[])if(id<peer&&previous.partners.has(peer))pairs++;
      }
      const score=Math.max(0,Math.round((100*met-10*warnings-5*(repeat+pairs+back+sight))/Math.max(1,roster.length)));
      return {title,room,score,fill,...NeedPriority.chartScore(roster,E.rules(room)),moves,displaced,waiting:roster.length-now.size,conflicts:hard.length,warnings,repeat,pairs,back,sight};
    }
    function candidate(mode,title){
      const room=deepClone(original),target=new Set();
      for(const s of E.seats(room)){
        if(E.fixed(room,s)||reserved.has(s.id)||s.assignedStudentId&&!ids.has(s.assignedStudentId))continue;
        s.assignedStudentId=null;
        if(s.id!==unavailable)target.add(s.id);
      }
      E.arrange(room,{ids,target,prior:mode==='stable'?prior:null,mode,past:projected,blocked});
      return evaluate(room,title);
    }
    const options=[['stable','Fewest moves'],['rotate','Fair rotation'],['view','Clearer sightlines']].map(([mode,title])=>{
      const rank=p=>[Number(p.displaced),p.conflicts,p.waiting,mode==='stable'?p.moves:mode==='view'?p.sight:p.repeat+p.pairs+p.back,-p.score,p.fill,p.moves];
      const trials=roster.length<=60&&before.length<=90?3:1;
      return Array.from({length:trials},()=>candidate(mode,title)).sort((a,b)=>{
        const x=rank(a),y=rank(b);
        for(let i=0;i<x.length;i++){
          if(i===3){
            const preference=NeedPriority.compareChart(a,b);
            if(preference)return preference;
          }
          if(x[i]!==y[i])return x[i]-y[i];
        }
        return 0;
      })[0];
    });
    return {current:evaluate(original,'Current seats'),options,shortage:shortage(original,roster,byId,unavailable)};
  }

  function open(studentId=''){
    const E=ClassroomEngine,original=E.fresh(),before=E.seats(original),roster=seatingStudents();
    const reserved=FillOrder.heldIds();
    const stamp=signature(original),alerts=E.alerts(original),fixed=s=>E.fixed(original,s)||reserved.has(s.id);
    const ids=new Set(roster.map(s=>s.id));
    const assigned=new Map(before.map((s,i)=>[s.assignedStudentId,i]));
    const waiting=roster.filter(s=>!assigned.has(s.id));
    const affected=new Set([...waiting.map(s=>s.id),...alerts.flatMap(a=>a.studentIds)]);
    const name=id=>esc(getStudent(id)?studentDisplay(getStudent(id)):'Waiting');
    const number=i=>i===undefined?'Waiting':'#'+(i+1);
    const eligible=(id,i)=>E.eligible(getStudent(id),descriptors.get(before[i].id));
    const info=E.rules(original),ranks=FillOrder.ranks(info,FillOrder.current(),original.canvas.frontSide);
    const skipped=FillOrder.skipped(info,FillOrder.current(),original.canvas.frontSide);
    const descriptors=new Map(freeformObjectsSorted(before.slice()).map((s,i)=>[s.id,info[i]]));
    let proposed=null,choices=[],comparison=null,recordRound=false;
    const counts=roster.map(s=>[s,info.filter(d=>E.eligible(s,d)).length]);
    const noSeats=counts.filter(([,count])=>!count).map(([s])=>esc(studentDisplay(s)));
    const historyByStudent=rotations(original,roster).past;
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
    const requested=needs.filter(r=>r.nearTeacher).length;
    const nearby=info.filter(d=>d.teacherDistance<=2.5).length;
    const teacherAdvice=info.some(d=>d.teacherDistance<999)
      ?'Compare proposals for the next closest eligible desks, or move a desk closer.'
      :'Place a teacher desk in Classroom to measure proximity.';
    const node=ClassroomHome.panel('Review seating',`
      ${capacity}
      ${requested>nearby?'<p>Near the teacher · '+requested+' requested · '+nearby+(nearby===1?' desk':' desks')+' within 2.5 seat widths. '+teacherAdvice+'</p>':''}
      <p>${roster.length-waiting.length}/${roster.length} seated · ${alerts.filter(a=>a.severity==='bad').length} conflicts · ${alerts.filter(a=>a.severity!=='bad').length} warnings · ${repeats} repeated seats</p>
      ${noSeats.length?'<p role="alert">No suitable desk in this room for '+noSeats.join(', ')+'. Review height, front, access and reserved places.</p>':''}
      ${before.length<roster.length?'<p>Short by '+(roster.length-before.length)+' places.</p>':''}
      <details id="seatCompare"><summary>Compare seating proposals</summary>
      <p>Try different arrangements on copies. Fill order · ${esc(FillOrder.label())}. Locks and attendance stay in effect. You can also see what happens if a place becomes unavailable.</p>
      <label>What if a seat is unavailable?<select id="seatUnavailable"><option value="">Use all seats</option>
      ${before.map((s,i)=>fixed(s)||s.assignedStudentId&&!ids.has(s.assignedStudentId)?'':'<option value="'+i+'">'+number(i)+(s.assignedStudentId?' · '+name(s.assignedStudentId):'')+'</option>').join('')}</select></label>
      <button data-hub="compareSeats">Compare proposals</button>
      <div id="seatProposals" aria-live="polite"></div>
      <p>Each seated student without a required conflict earns 100 points. Deduct 10 per warning and 5 per repeated seat, repeated table pair, frequent back placement or possible sightline issue. Divide by students present. The score is an estimate. Ties and identical plans are possible.</p>
      <p>Up to 12 earlier rotations are interpreted using today’s furniture. Frequent back placement means at least twice and at least half of recorded placements in the rear 35% of the room.</p>
      </details>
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
    el('seatUnavailable').onchange=()=>{
      comparison=null;proposed=null;apply.hidden=true;
      el('seatProposals').textContent='';output.textContent='';
    };
    function proposals(){
      if(!roster.length)throw Error('Add students or check attendance first.');
      const omit=before[el('seatUnavailable').value];
      proposed=null;apply.hidden=true;output.textContent='';
      comparison=compare(original,omit?.id);
      const problem=comparison.shortage;
      const report=problem?'<p role="alert">'+problem.students.map(name).join(', ')+' · Eligible places for this group · '+problem.places+' for '+problem.students.length+'. Review locks, required needs, reserved places and the excluded seat.</p>':'';
      el('seatProposals').innerHTML=report+'<div class="hubCards">'+[comparison.current,...comparison.options].map((p,index)=>
        '<article><h3>'+p.title+' · '+p.score+'/100</h3><p>'+p.moves+' moved · '+p.waiting+' waiting · '+p.conflicts+' conflicts · '+p.warnings+' warnings</p>'+
        '<p>'+p.repeat+' repeated seats · '+p.pairs+' repeated table pairs · '+p.back+' frequent back placements · '+p.sight+' sightline checks</p>'+
        (index?'<button class="secondary" data-hub="tryPlan" data-i="'+(index-1)+'">Preview '+p.title.toLowerCase()+'</button>':'')+'</article>').join('')+'</div>';
    }
    function alternatives(){
      proposed=null;apply.hidden=true;output.textContent='';choices=[];
      const student=roster[el('seatPerson').value],region=el('seatAlternatives');
      if(!student){region.textContent='Add students first.';return;}
      const id=student.id,from=assigned.get(id),current=before[from],d=current&&descriptors.get(current.id);
      const reasons=alerts.filter(a=>a.studentIds.includes(id)).map(a=>a.message);
      const r=effectiveStudentRequirements(student);
      const proximity=seat=>r.nearTeacher&&seat?NeedPriority.teacherLabel(seat,info):'';
      const facts=d?[d.frontRatio<=.42?'Front':d.frontRatio>.65?'Back':'Middle',d.edge?'Aisle or edge':'Interior',d.surface+' height',d.nearAda?'Accessible area':''].filter(Boolean):[];
      region.innerHTML='<strong>'+number(from)+' · '+esc(facts.join(' · '))+'</strong><p>'+esc(reasons.join(' ')||(current?'No current rule warnings for this student.':'Choose a suitable open seat.'))+'</p>';
      if(r.nearTeacher){
        region.innerHTML+='<p>'+esc(NeedPriority.teacherLabel(d,info))+'</p><p>Nearby means within 2.5 seat widths. When priorities are equally satisfied, closer desks come first.</p>';
      }
      const h=historyByStudent.get(id);
      if(h?.count){
        const peers=[...h.partners].sort((a,b)=>b[1]-a[1]).map(([peer,count])=>name(peer)+' · '+count);
        region.innerHTML+='<details><summary>Recent seat and partner history</summary><p>'+h.count+' recorded placements · '+h.seats.size+' different places · '+h.back+' in the back</p><p>Table partners in this room</p>'+(peers.length?peers.map(p=>'<p>'+p+'</p>').join(''):'<p>No shared tables recorded with students present.</p>')+'</details>';
      }
      if(d){
        const notes=[r.front==='require'&&'Required front · '+(d.frontRatio<=.42?'met':'review'),
          r.ada&&'Accessible area · '+(d.nearAda?'met':'review'),r.aisle&&'Aisle preference · '+(d.edge?'met':'review'),
          r.surface!=='any'&&'Surface · '+(r.surface===d.surface?'met':'review'),
          'Previous rotations in this seat · '+(activeClassRecord().rotationHistory||[]).filter(r=>r.places.some(p=>p.id===current.id&&p.student===id)).length];
        region.innerHTML+='<details><summary>Why this seat?</summary>'+notes.filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>';
      }
      if(current&&fixed(current)){region.append(reserved.has(current.id)?'Another editor is holding this seat.':'Unlock this seat to move the student.');return;}
      const history=activeClassRecord().rotationHistory||[];
      const candidates=before.map((s,i)=>({s,i})).filter(({s,i})=>!s.assignedStudentId&&!fixed(s)&&!skipped.has(s.id)&&eligible(id,i));
      const trials=info.map(s=>({...s}));
      const old=trials.find(s=>s.assignedStudentId===id);
      if(old)old.assignedStudentId=null;
      for(const {s,i} of candidates){
        const index=info.indexOf(descriptors.get(s.id));
        trials[index].assignedStudentId=id;
        const problems=evaluateCurrentRuleViolations({seats:trials,includeUnseated:false}).filter(a=>a.studentIds.includes(id));
        const score=NeedPriority.chartScore(roster,trials);
        trials[index].assignedStudentId=null;
        if(problems.some(a=>a.severity==='bad'))continue;
        const repeats=history.filter(r=>r.places.some(p=>p.student===id&&p.id===s.id)).length;
        choices.push({i,problems,repeats,fill:ranks[index]||0,...score,proximity:proximity(descriptors.get(s.id))});
      }
      choices.sort((a,b)=>NeedPriority.compareChart(a,b)||a.problems.length-b.problems.length||a.fill-b.fill||a.repeats-b.repeats);
      region.innerHTML+=choices.length?'<h3>Open alternatives</h3>'+choices.slice(0,3).map(({i,problems,repeats,proximity},j)=>
        '<article class="seatChoice"><button class="secondary" data-hub="candidate" data-i="'+j+'">Preview seat '+number(i)+'</button><small>'+(proximity?esc(proximity)+' · ':'')+esc(problems.map(p=>p.message).join(' ')||'No rule warnings')+' · '+repeats+' prior rotations here</small></article>').join(''):'<p>No eligible open alternative. Review fill order, locks, capacity and required seating needs.</p>';
    }
    function preview(room,proposal=false){
      recordRound=proposal&&!activeClassRecord().temporarySeats&&!todaySessionActive();
      const after=E.seats(room),result=E.alerts(room);
      const moved=roster.map(s=>[s.id,assigned.get(s.id),after.findIndex(o=>o.assignedStudentId===s.id)]).filter(([,a,b])=>(a??-1)!==b);
      const unsafe=proposal&&result.some(f=>f.severity==='bad')||moved.some(([,a,b])=>b<0||fixed(after[b])||a!==undefined&&fixed(before[a]))||
        newRuleFindings(alerts,result).some(f=>f.severity==='bad');
      const pending=roster.filter(s=>!after.some(o=>o.assignedStudentId===s.id));
      const proximity=roster.filter(student=>student.requirements.nearTeacher).map(student=>{
        const seat=after.find(s=>s.assignedStudentId===student.id);
        return '<div>'+name(student.id)+' · '+esc(NeedPriority.teacherLabel(descriptors.get(seat?.id),info))+'</div>';
      }).join('');
      output.innerHTML='<h3>Preview · '+moved.length+(moved.length===1?' change':' changes')+'</h3>'+moved.map(([id,a,b])=>'<div>'+name(id)+' · '+number(a)+' → '+(b<0?'Waiting':number(b))+'</div>').join('')+
        (proximity?'<h4>Distance to the teacher</h4>'+proximity:'')+
        '<p>Waiting · '+pending.length+' · Checks · '+alerts.length+' → '+result.length+'</p>'+result.map(f=>'<p>'+esc(f.message)+'</p>').join('')+
        (proposal&&el('seatUnavailable').value!==''?'<p>The excluded seat stays empty for this arrangement only.</p>':'')+
        (recordRound?'<p>The previous assignments will enter this class’s rotation history.</p>':'')+
        (unsafe?'<p>Resolve required conflicts and displaced students before applying.</p>':'<p>Only this class changes. Use Undo to return.</p>');
      proposed=!unsafe&&moved.length?room:null;apply.hidden=!proposed;
    }
    function action(a,b){
      if(a==='compareSeats')return proposals();
      if(a==='tryPlan'){
        preview(comparison.options[b.dataset.i].room,true);
        output.tabIndex=-1;output.focus();return;
      }
      if(a==='apply'){
        if(!proposed||!SharedDriveCollaborationV64.currentUserCanEdit('seating')||!CrossTabCoordinator.canWrite({announce:false})||uiState.pageLocked||uiState.visibilityMode||signature(E.fresh())!==stamp)throw Error('The chart or your access changed. Reopen the preview.');
        const cls=activeClassRecord();
        E.commit(proposed,'Apply seating preview');
        if(recordRound){
          const places=before.map(s=>({id:s.id,student:s.assignedStudentId||null,manual:!!s.manual}));
          cls.rotationHistory=[...(cls.rotationHistory||[]),{id:uid('round'),date:classroomDay(),places}].slice(-12);
          scheduleLinkedAutoSave('seating-proposal');
        }
        ClassroomHome.close();return;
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
  return {open,inspect,compare};
})();
