// A needs edit works on a copy of this period. A move may use a vacant place
// or a direct swap. Only the reviewed assignments are written on Save.
const NeedsPlacement=(()=>{
  const labels=new Map(NeedPriority.options);
  const changed=(s,next)=>stableJsonStringify(effectiveStudentRequirements(s))!==stableJsonStringify(effectiveStudentRequirements(next));
  function seatName(room,seat){
    if(!seat)return 'Waiting';
    const number=ClassroomEngine.seats(room).findIndex(o=>o.id===seat.id)+1;
    const table=ClassroomEngine.tableOf(room,seat);
    return ['Seat '+number,seat.label,table?.label].filter(Boolean).join(' · ');
  }
  function plan(changes,{recheck=false}={}){
    const E=ClassroomEngine;
    const updates=new Map(changes.filter(({s,next,c})=>(!c||c.id===state.activeClassId)&&(recheck||changed(s,next))).map(({s,next})=>[s.id,next]));
    if(!updates.size)return {summary:'',results:[],moved:false,room:null};
    const room=deepClone(state.freeformLayout);
    room.zones=deepClone(state.zones);
    const seats=E.seats(room),info=E.rules(room);
    const roster=ClassroomState.roster().map(s=>updates.get(s.id)||s),people=new Map(roster.map(s=>[s.id,s]));
    const separate=separationIndex(roster),order=NeedPriority.order(),compare=(a,b)=>NeedPriority.compare(a,b,order);
    const objects=new Map(seats.map(o=>[o.id,o]));
    const at=new Map(info.filter(d=>d.assignedStudentId).map(d=>[d.assignedStudentId,d])),original=new Map(at);
    const requirements=new Map(roster.map(s=>[s.id,effectiveStudentRequirements(s)]));
    const eligible=(id,d)=>E.eligible(people.get(id),d,requirements.get(id));
    const issues=()=>evaluateCurrentRuleViolations({students:roster,seats:info,includeUnseated:false,ruleOverrides:[]}).filter(f=>f.severity==='bad');
    const misses=id=>NeedPriority.misses(people.get(id),at.get(id),{requirements:requirements.get(id),seatsByStudent:at,separate});
    const affectedPeers=roster.filter(s=>requirements.get(s.id).preferredStudentIds.length);
    const blocked=new Map(),tradeoffs=new Map();
    let hard=issues();
    function place(id,from,to,peer,returnTo,undo=false){
      if(returnTo&&returnTo!==from){
        if(from)from.assignedStudentId=objects.get(from.id).assignedStudentId=undo?id:null;
        to.assignedStudentId=objects.get(to.id).assignedStudentId=undo?peer:id;
        returnTo.assignedStudentId=objects.get(returnTo.id).assignedStudentId=undo?null:peer;
        if(undo&&!from)at.delete(id);else at.set(id,undo?from:to);
        at.set(peer,undo?to:returnTo);
        return;
      }
      if(undo)[from,to]=[to,from];
      if(from)from.assignedStudentId=objects.get(from.id).assignedStudentId=peer||null;
      if(peer)at.set(peer,from);
      if(to){
        to.assignedStudentId=objects.get(to.id).assignedStudentId=id;
        at.set(id,to);
      }else at.delete(id);
    }
    function improve(id){
      if(!people.has(id))return blocked.set(id,'Not present today. Check attendance before assigning a seat.');
      const from=at.get(id),required=!from||!eligible(id,from)||hard.some(f=>f.studentIds.includes(id));
      const before=misses(id);
      if(!required&&!before.length)return;
      if(!SharedDriveCollaborationV64.currentUserCanEdit('seating'))return blocked.set(id,'Seating access is required to move students.');
      if(from?.manual)return blocked.set(id,'The current seat is locked. Unlock it in Seating before moving this student.');
      if(!info.length)return blocked.set(id,'There are no seats. Add a desk in Classroom.');
      const prior=new Set(hard.map(f=>f.id)),candidates=[];
      let locked=0,taken=0,fit=0,priority=0,obstacle='';
      const vacant=info.filter(d=>!d.manual&&!d.assignedStudentId);
      for(const to of info){
        if(to===from||!eligible(id,to))continue;
        const peer=to.assignedStudentId;
        const affected=new Set([id]);
        if(peer&&people.has(peer))affected.add(peer);
        for(const s of affectedPeers)if(requirements.get(s.id).preferredStudentIds.some(p=>p===id||p===peer))affected.add(s.id);
        const total=()=>[...affected].flatMap(misses);
        const old=total();
        const own=NeedPriority.misses(people.get(id),to,{requirements:requirements.get(id),seatsByStudent:at,separate});
        if(!required&&compare(own,before)>=0)continue;
        fit++;
        if(to.manual){locked++;continue;}
        if(peer&&!people.has(peer)){taken++;continue;}
        // Prefer an empty place or a direct swap. A waiting student can
        // also take an occupied desk if the occupant can use an open one.
        const returns=!peer?[null]:from&&eligible(peer,from)?[from]:vacant.filter(d=>eligible(peer,d));
        if(!returns.length){taken++;continue;}
        for(const returnTo of returns){
          place(id,from,to,peer,returnTo);
          const own=misses(id),after=total();
          place(id,from,to,peer,returnTo,true);
          if(!required&&(compare(own,before)>=0||compare(after,old)>=0)){priority++;continue;}
          candidates.push({to,peer,own,after,old,returnTo});
        }
      }
      candidates.sort((a,b)=>compare([...a.after,...b.old],[...b.after,...a.old])||
        compare(a.own,b.own)||Number(!!a.peer)-Number(!!b.peer)||
        (from?ruleSeatDistance(from,a.to)-ruleSeatDistance(from,b.to):0));
      for(const {to,peer,returnTo} of candidates){
        place(id,from,to,peer,returnTo);
        const next=issues();
        const conflict=next.find(f=>!prior.has(f.id)||f.studentIds.includes(id)||peer&&f.studentIds.includes(peer));
        if(!conflict){
          try{
            ClassroomTeam.checkItems(room);
            hard=next;
            const gained=order.find(k=>before.includes(k)&&!misses(id).includes(k));
            const reason=required?'A required placement or waiting student took precedence.':
              gained?labels.get(gained)+' ranked higher in this class.':'The move improved a higher priority.';
            if(peer)tradeoffs.set(peer,reason);
            if(gained)tradeoffs.set(id,reason);
            return;
          }
          catch(error){obstacle=error.message;}
        }else obstacle=conflict.message;
        place(id,from,to,peer,returnTo,true);
      }
      const r=requirements.get(id);
      const reason=!fit&&r.ada&&!info.some(d=>d.nearAda)?'No accessible seat is marked. Mark an accessible desk in Classroom.':
        !fit&&r.surface!=='any'&&!info.some(d=>d.surface===r.surface)?'No desk matches the required height. Change a desk height in Classroom.':
        !fit&&!required?'No eligible desk is a closer match for these preferences. Review the room layout or priorities.':
        !fit?'No other desk fits the required area, height, accessibility and reservations. Review the room or group rules.':
        [obstacle,locked?'Matching seats are locked.':'',taken?'The occupants have no eligible place to move.':'',
          priority?'No move improves the class priorities without sacrificing an equal or higher preference.':''].filter(Boolean).join(' ');
      blocked.set(id,reason);
    }
    // Give required conflicts and then higher-ranked preferences first choice.
    const outstanding=id=>people.has(id)?misses(id):[];
    const must=id=>hard.some(f=>f.studentIds.includes(id));
    const ids=[...updates.keys()].sort((a,b)=>Number(must(b))-Number(must(a))||compare(outstanding(b),outstanding(a)));
    for(const id of ids)improve(id);
    const movedIds=roster.map(s=>s.id).filter(id=>original.get(id)!==at.get(id));
    const results=[...new Set([...ids,...movedIds])].map(id=>{
      const student=updates.get(id)||people.get(id),before=original.get(id),after=at.get(id);
      const from=seatName(room,objects.get(before?.id)),to=seatName(room,objects.get(after?.id));
      const r=requirements.get(id),reasons=hard.filter(f=>f.studentIds.includes(id)).map(f=>f.message);
      if(r){
        const missed=outstanding(id);
        if(r.preferredStudentIds.some(p=>!at.has(p)))reasons.push('A preferred classmate has no current seat. Check attendance and waiting students.');
        if(r.preferredStudentIds.some(p=>separate.get(id)?.has(p)))reasons.push('A separation rule takes precedence over sitting together.');
        for(const [key,field,label] of [['nearTeacher','teacherDistance','teacher desk'],['awayWindow','windowDistance','window'],['awayDoor','doorDistance','door']]){
          if(r[key]&&!info.some(d=>d[field]<999))reasons.push('Add a '+label+' in Classroom to check this distance.');
        }
        if(missed.length){
          const what=order.filter(k=>missed.includes(k)).map(k=>k==='side'?r.side+' side':labels.get(k));
          reasons.push('Unmet preference — '+what.join(', ')+'.');
          if(after&&!blocked.has(id))reasons.push(tradeoffs.get(id)||'No eligible alternative improved this preference without affecting another need.');
        }
      }
      if(blocked.has(id)&&(!after||!r||reasons.length||!eligible(id,after)))reasons.push(blocked.get(id));
      if(reasons.length&&updates.has(id)&&after===before)reasons.push('The need stays on file.');
      const summary=studentDisplay(student)+' · '+from+(after!==before?' → '+to:after?' (unchanged)':'')+'. '+reasons.join(' ');
      return {id,from,to,seatId:after?.id,summary:summary.trim(),unmet:!!reasons.length};
    });
    const moved=!!movedIds.length;
    return {room:moved?room:null,moved,results,summary:results.map(r=>r.summary).join('\n')};
  }
  // Called inside ClassroomState.change after installing the reviewed needs.
  function apply(proposal){
    if(!proposal?.moved)return;
    const paused=uiState.historyPaused;
    try{
      uiState.historyPaused=true;
      ClassroomEngine.commit(proposal.room,'Update seating needs');
    }finally{uiState.historyPaused=paused;}
  }
  let notice;
  function report(proposal){
    if(!proposal?.results.length)return;
    const {results,moved,summary}=proposal;
    setLiveStatusMessage(summary);
    if(!Classroom.available())return showDetails(results);
    const dest=!moved&&Classroom.currentPage()==='students'?'students':'chart';
    notice={results,stamp:ClassroomState.stamp()};
    Classroom.navigate(dest);
    el('seatUpdate')?.focus({preventScroll:true});
  }
  function showDetails(results){
    const rows=results.map((r,i)=>'<article><p>'+escapeHtml(r.summary)+'</p><div class="hubBar">'+
      '<button data-hub="review" data-index="'+i+'">Review seats</button>'+
      '<button class="secondary" data-hub="edit" data-index="'+i+'">Edit needs</button></div></article>').join('');
    const version=ClassroomState.stamp();
    ClassroomHome.panel('Seating results','<div class="hubCards">'+rows+'</div>'+'<div class="hubBar"><button data-hub="design">Room designer</button><button data-hub="order">Seating priorities</button></div>',(a,b)=>{
      ClassroomState.assertCurrent(version,'setup');
      ClassroomHome.close();
      const id=results[b.dataset.index]?.id;
      if(a==='review')SeatReview.open(id);
      if(a==='edit')openStudentEditModal(id,{needsOnly:true});
      if(a==='design')Classroom.navigate('design');
      if(a==='order')NeedOrder.open();
    });
  }
  function current(){
    if(notice&&(uiState.visibilityMode||uiState.pageLocked||notice.stamp!==ClassroomState.stamp()))notice=null;
    return notice?.results;
  }
  function banner(page){
    const rows=current();
    if(!rows||!['chart','students'].includes(page))return '';
    const issue=rows.find(r=>r.unmet);
    const shown=rows.length<=2?rows:[...new Set([rows[0],issue].filter(Boolean))];
    return '<section id="seatUpdate" class="need-summary no-print" tabindex="-1" role="status"><div><strong>'+
      (issue?'Needs saved · Review seating':'Needs saved')+'</strong> '+shown.map(r=>escapeHtml(r.summary)).join('<br>')+
      (rows.length>shown.length?' '+(rows.length-shown.length)+' more affected.':'')+'</div><div class="cp-actions">'+
      '<button data-cp="needResults">'+(issue?'Resolution options':'See details')+'</button>'+
      (page!=='chart'&&rows[0].seatId?'<button data-cp="nav-chart">Show seat</button>':'')+
      '<button data-cp="dismissResults">Dismiss</button></div></section>';
  }
  function highlight(){
    const row=current()?.[0];
    return row?.seatId?row.id:'';
  }
  function details(){const rows=current();if(rows)showDetails(rows);}
  function clear(){notice=null;}
  return {seatName,changed,plan,apply,report,banner,highlight,details,clear};
})();
