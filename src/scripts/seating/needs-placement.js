// Apply the reviewed solution as one undoable operation with the needs edit.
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
    const E=ClassroomEngine,P=NeedPriority;
    const active=PeerRules.expand(changes).filter(({c})=>!c||c.id===state.activeClassId);
    // Reciprocal edits are part of the reviewed roster. They never enroll
    // a waiting or absent classmate in a seat search on their own.
    const drafts=new Map(active.map(({s,next})=>[s.id,next]));
    const updates=new Map(active.filter(({s,next,reciprocal})=>!reciprocal&&(recheck||changed(s,next))).map(({s,next})=>[s.id,next]));
    if(!updates.size)return {summary:'',results:[],alternatives:[],moved:false,room:null};
    const room=deepClone(state.freeformLayout);
    room.zones=deepClone(state.zones);
    const seats=E.seats(room),info=E.rules(room);
    const roster=ClassroomState.roster().map(s=>drafts.get(s.id)||s),people=new Map(roster.map(s=>[s.id,s]));
    const separate=separationIndex(roster),order=P.order(),skipped=FillOrder.skipped(info);
    const objects=new Map(seats.map(o=>[o.id,o]));
    const original=new Map(info.filter(d=>d.assignedStudentId).map(d=>[d.assignedStudentId,d]));
    const requirements=new Map(roster.map(s=>[s.id,effectiveStudentRequirements(s)]));
    const held=new Set(ClassroomTeam.heldByOthers().map(h=>h.id));
    const {baseline,choices,cohort,obstacle,limited}=SeatOptimizer.solve({roster,info,updates,requirements,original,separate,order,held});
    const ids=[...updates.keys()];
    const name=id=>studentDisplay(drafts.get(id)||people.get(id));
    const reciprocal=active.filter(c=>c.reciprocal).map(c=>c.s.id);
    const {protect}=P.placementRanks(requirements,separate,order);
    const place=d=>seatName(room,objects.get(d?.id));
    const near=ids.find(id=>cohort.includes(id));
    const label=(key,r)=>key==='side'?r.side+' side':labels.get(key);
    function reason(id,r,d,missed){
      if(!r)return 'Not present today. Check attendance before assigning a seat.';
      if(!SharedDriveCollaborationV64.currentUserCanEdit('seating'))return 'Seating access is required to move students.';
      if(!info.length)return 'There are no seats. Add a desk in Classroom.';
      if(d?.manual)return 'The current seat is locked. Unlock it in Seating before moving this student.';
      if(held.has(d?.id))return 'A co-editor has reserved the current seat. Try again after release.';
      if(r.ada&&!info.some(s=>s.nearAda))return 'No accessible seat is marked. Mark an accessible desk in Classroom.';
      if(r.surface!=='any'&&!info.some(s=>s.surface===r.surface))return 'No desk matches the required height. Change a desk height in Classroom.';
      const eligible=info.filter(s=>E.eligible(people.get(id),s,r));
      if(!eligible.length)return 'No desk fits all the required areas, height, accessibility and reservations. Check the room and group rules.';
      const better=eligible.filter(s=>s!==d&&(!d||!E.eligible(people.get(id),d,r)||
        P.compare(P.misses(people.get(id),s,{requirements:r,seatsByStudent:original,separate}),missed,order)<0||
        r.nearTeacher&&s.teacherDistance<d.teacherDistance));
      if(better.length&&better.every(s=>skipped.has(s.id)||s.manual||held.has(s.id))&&better.some(s=>skipped.has(s.id)))
        return FillOrder.label()+' skips a matching desk. Change Fill order in Seating or add a suitable desk, then recheck.';
      if(better.length&&better.every(s=>s.manual||held.has(s.id)))return 'The better desks are locked or reserved. Review the locks and team reservations.';
      if(!d&&!info.some(s=>!s.assignedStudentId&&!s.manual&&!held.has(s.id)))return 'No open desk. Add a place or check attendance. Everyone already seated keeps a place.';
      if(obstacle)return 'A different placement would break a rule. '+obstacle;
      return better.length?'A move would displace a student or sacrifice an equal or higher preference.':
        'No eligible desk is a closer match. Review the room layout or priorities.';
    }
    function describe(solution,rank){
      const {at,moves,hard,byId}=solution;
      const gained=order.find(k=>baseline.misses.filter(t=>t===k).length>solution.misses.filter(t=>t===k).length);
      const related=cohort.filter(id=>at.has(id)&&id!==near).sort((a,b)=>at.get(a).teacherDistance-at.get(b).teacherDistance);
      const gap=related.find(id=>SeatOptimizer.between(at.get(near),at.get(id),info));
      const other=gap||related[0];
      const pair=near&&other&&at.get(near)?.teacherDistance<999;
      const linked=roster.filter(s=>baseline.byId.get(s.id)?.join('|')!==byId.get(s.id)?.join('|')).map(s=>s.id);
      const separated=new Map();
      for(const id of new Set([...ids,...moves])){
        if(!at.has(id))continue;
        for(const [peer,limit] of separate.get(id)||[]){
          if(!at.has(peer)||!moves.includes(id)&&!moves.includes(peer)&&!hard.some(f=>f.studentIds.includes(id)&&f.studentIds.includes(peer)))continue;
          const key=JSON.stringify([id,peer].sort());
          separated.set(key,{id,peer,limit});
        }
      }
      const affected=[...new Set([...ids,...moves,...reciprocal,...linked,...(pair?[other]:[]),
        ...[...separated.values()].flatMap(({id,peer})=>[id,peer])])];
      const results=affected.map(id=>{
        const d=at.get(id),from=place(original.get(id)),to=place(d),r=requirements.get(id);
        const missed=byId.get(id)||[],reasons=hard.filter(f=>f.studentIds.includes(id)).map(f=>f.message);
        const details=[];
        const linkedOnly=reciprocal.includes(id)&&!at.has(id);
        if(linkedOnly)details.push((r?'Still waiting.':'Not present today.')+' Only the classmate list changes.');
        for(const pair of separated.values()){
          if(id!==pair.id&&id!==pair.peer)continue;
          const peer=id===pair.id?pair.peer:pair.id;
          if(hard.some(f=>f.studentIds.includes(id)&&f.studentIds.includes(peer))){
            details.push('Check locks or add a suitable desk at least '+pair.limit+' seat widths away'+(pair.limit===3?', at a different table':'')+'.');
          }else if(protect.has(id)&&!protect.has(peer)&&!missed.length&&!reasons.length&&E.eligible(people.get(id),d,r)){
            details.push((moves.includes(id)?'Uses':'Keeps')+' a suitable desk while staying apart from '+name(peer)+'.');
          }else if(moves.includes(id))details.push('Moves to stay apart from '+name(peer)+'.');
        }
        if(r&&!linkedOnly){
          if(r.nearTeacher&&d&&d.teacherDistance<999){
            details.push(P.teacherLabel(d,info)+(d.teacherDistance<=2.5?' · within the nearby area.':' · outside the nearby area.'));
          }
          const friends=r.preferredStudentIds.filter(p=>at.has(p)&&!separate.get(id)?.has(p));
          if(d&&friends.length){
            const matched=friends.filter(p=>nearbyDesks(d,at.get(p))),distant=friends.filter(p=>!nearbyDesks(d,at.get(p)));
            if(matched.length)details.push('Sits near '+matched.map(name).join(', ')+'.');
            if(distant.length)reasons.push('Too far from '+distant.map(name).join(', ')+'. Nearby means at the same table or within 2.5 seat widths.');
          }
          if(r.preferredStudentIds.some(p=>!at.has(p)))reasons.push('A preferred classmate has no current seat. Check attendance and waiting students.');
          if(r.preferredStudentIds.some(p=>separate.get(id)?.has(p)))reasons.push('A separation rule takes precedence over sitting together.');
          for(const [key,field,fixture] of [['nearTeacher','teacherDistance','teacher desk'],['awayWindow','windowDistance','window'],['awayDoor','doorDistance','door']]){
            if(r[key]&&!info.some(s=>s[field]<999))reasons.push('Add a '+fixture+' in Classroom to check this distance.');
          }
          if(missed.length){
            reasons.push('Unmet preference — '+order.filter(k=>missed.includes(k)).map(k=>label(k,r)).join(', ')+'.');
            if(moves.includes(id)&&gained&&!missed.includes(gained))reasons.push(labels.get(gained)+' ranked higher in this class.');
            else if(moves.includes(id)&&missed.includes('nearTeacher')&&d.teacherDistance<999)
              reasons.push('Closer desks could not be used without affecting another need. Move a desk closer or review alternatives.');
            else if(moves.includes(id))reasons.push('This arrangement protects required placements and class priorities.');
          }
        }
        if(!linkedOnly&&(!r||!d||reasons.length&&!moves.includes(id)||d&&!E.eligible(people.get(id),d,r)))
          reasons.push(reason(id,r,d,missed));
        if(reasons.length&&updates.has(id)&&!moves.includes(id))reasons.push('The need stays on file.');
        const explanation=[...details,...reasons].join(' ');
        const summary=name(id)+' · '+from+(moves.includes(id)?' → '+to:d?' (unchanged)':'')+'. '+explanation;
        return {id,from,to,seatId:d?.id,summary:summary.trim(),explanation,unmet:!!reasons.length};
      });
      const notes=[];
      if(pair){
        const amount=cohort.filter(id=>at.get(id)?.teacherDistance<=2.5).length;
        notes.push(amount+' of '+cohort.length+' near-teacher requests are inside the nearby area.');
        if(gap)notes.push(name(near)+' and '+name(gap)+' have one desk between them ('+place(SeatOptimizer.between(at.get(near),at.get(gap),info))+').');
        if(amount<cohort.length){
          const count=info.filter(s=>s.teacherDistance<=2.5).length;
          notes.push(count===1?'Only one desk is inside that area.':count<cohort.length?'There are '+count+' desks inside that area.':'Check desk eligibility, locks, separation and higher priorities.');
        }
      }
      if(!solution.violations&&!solution.misses.length&&results.every(r=>!r.unmet))notes.push('All checked needs are met.');
      if(skipped.size&&results.some(r=>r.unmet))notes.push(FillOrder.label()+' leaves skipped desks open. To consider those desks, change Fill order in Seating and recheck.');
      if(limited)notes.push('Large room. The search covered up to 96 movable students at a time.');
      const assignments=new Map([...at].map(([id,d])=>[d.id,id]));
      const moved=!!moves.length,layout=moved?deepClone(room):null;
      if(moved)for(const s of E.seats(layout))s.assignedStudentId=assignments.get(s.id)||null;
      const title=!moved?'Current seats':!rank?'Recommended placement':gap?'One desk between students':
        moves.length<choices[0].moves.length?'Fewer moves':'Another placement';
      const message=notes.join(' ');
      return {room:layout,originalRoom:!moved&&choices.length>1?room:null,moved,results,rank,title,message,count:moves.length,
        summary:[...results.map(r=>r.summary),message].filter(Boolean).join('\n')};
    }
    const proposals=(choices.length?choices:[baseline]).map(describe);
    return select(proposals,proposals[0]);
  }
  function select(options,choice){
    return {...choice,alternatives:options.filter(o=>o!==choice)};
  }
  // Called inside ClassroomState.change after installing the reviewed needs.
  function apply(proposal){
    if(!proposal?.moved)return;
    if(ClassroomState.compare(state.freeformLayout,proposal.room).waiting)
      throw Error('This option would leave an occupant without a seat. Recheck seating.');
    const paused=uiState.historyPaused;
    try{
      uiState.historyPaused=true;
      ClassroomEngine.commit(proposal.room,'Update seating needs');
    }finally{uiState.historyPaused=paused;}
  }

  const esc=escapeHtml;
  function card(p,i,action){
    return '<article><h3>'+esc(p.title)+' · '+p.count+(p.count===1?' move':' moves')+'</h3>'+
      '<p>'+esc(p.summary)+'</p>'+(action?'<button data-hub="placementOption" data-index="'+i+'">'+action+'</button>':'<strong>Selected</strong>')+'</article>';
  }
  function choose(proposal,onSelect){
    const version=ClassroomState.stamp();
    const {alternatives,...current}=proposal;
    const options=[current,...alternatives].sort((a,b)=>a.rank-b.rank);
    ClassroomHome.panel('Compare seating options',
      '<p>These options respect the same required rules and class priorities. Choose an option to preview it. Save in the student editor to move the class.</p>'+
      '<div class="placementChoices">'+options.map((o,i)=>card(o,i,o===current?'':'Preview this option')).join('')+'</div>',(action,b)=>{
        ClassroomState.assertCurrent(version,'seating');
        const choice=options[b.dataset.index];
        onSelect(select(options,choice));
        ClassroomHome.close();
      });
  }
  // After Save the starting chart has changed. Show the actual next set of
  // moves, including occupants returning to a seat they held before the edit.
  function relativeToCurrent(option){
    const E=ClassroomEngine,room=deepClone(state.freeformLayout),places=E.seats(room);
    const old=new Map(places.filter(d=>d.assignedStudentId).map(d=>[d.assignedStudentId,d]));
    const target=new Map(E.seats(option.room||option.originalRoom).map(d=>[d.id,d.assignedStudentId]));
    for(const s of places)s.assignedStudentId=target.get(s.id)||null;
    const results=[],messages=new Map(option.results.map(r=>[r.id,r]));
    let count=0;
    for(const d of places){
      const id=d.assignedStudentId;
      if(!id)continue;
      const prior=old.get(id),existing=messages.get(id);
      if(prior?.id===d.id&&!existing)continue;
      const from=seatName(room,prior),to=seatName(room,d);
      if(prior?.id!==d.id)count++;
      const student=getStudent(id);
      if(!student)continue;
      const summary=studentDisplay(student)+' · '+from+(prior?.id!==d.id?' → '+to:' (unchanged)')+'. '+(existing?.explanation||'');
      results.push({...existing,id,seatId:d.id,from,to,summary:summary.trim()});
    }
    // Retain any unresolved waiting students in a bulk review.
    for(const entry of option.results)if(!entry.seatId)results.push(entry);
    return {...option,title:option.originalRoom?'Return to previous seats':option.title,room,moved:count>0,results,count,summary:[...results.map(r=>r.summary),option.message].filter(Boolean).join('\n')};
  }
  let notice;
  function report(proposal){
    if(!proposal?.results.length)return;
    const {results,moved,summary}=proposal;
    setLiveStatusMessage(summary);
    if(!Classroom.available())return showDetails(proposal);
    const dest=!moved&&Classroom.currentPage()==='students'?'students':'chart';
    notice={proposal,stamp:ClassroomState.stamp()};
    Classroom.navigate(dest);
    el('seatUpdate')?.focus({preventScroll:true});
  }
  function showDetails(proposal){
    const {results,alternatives=[],message}=proposal;
    const rows=results.map((r,i)=>'<article><p>'+esc(r.summary)+'</p><div class="hubBar">'+
      '<button data-hub="review" data-index="'+i+'">Review seats</button>'+
      '<button class="secondary" data-hub="edit" data-index="'+i+'">Edit needs</button></div></article>').join('');
    const version=ClassroomState.stamp();
    // A different choice of waiting student was possible before the edit.
    // Once seated, that student cannot be displaced by another option.
    const other=alternatives.filter(o=>!ClassroomState.compare(state.freeformLayout,o.room||o.originalRoom).waiting)
      .map(relativeToCurrent).filter(o=>o.moved);
    const options=other.length?'<h3>Other seating options</h3><p>Review all moves from the current chart. Undo returns to this placement and keeps the saved needs.</p>'+
      '<div class="placementChoices">'+other.map((p,i)=>card(p,i,'Apply this placement')).join('')+'</div>':'';
    ClassroomHome.panel('Seating results','<p>'+esc(message||'')+'</p><div class="hubCards">'+rows+'</div>'+options+
      '<div class="hubBar"><button data-hub="design">Room designer</button><button data-hub="order">Seating priorities</button></div>',(a,b)=>{
      ClassroomState.assertCurrent(version,'setup');
      if(a==='placementOption'){
        const choice=other[b.dataset.index];
        ClassroomState.validateRoom(choice.room,false);
        ClassroomState.change(version,'seating','Choose another seating option',()=>apply(choice));
        ClassroomHome.close();
        return report({...choice,alternatives:[proposal,...alternatives.filter(o=>o.rank!==choice.rank)].map(({alternatives,...option})=>option)});
      }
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
    return notice?.proposal;
  }
  function banner(page){
    const proposal=current(),rows=proposal?.results;
    if(!rows||!['chart','students'].includes(page))return '';
    const issue=rows.find(r=>r.unmet);
    const shown=rows.length<=2?rows:[...new Set([rows[0],issue].filter(Boolean))];
    return '<section id="seatUpdate" class="need-summary no-print" tabindex="-1" role="status"><div><strong>'+
      (issue?'Needs saved · Review seating':'Needs saved')+'</strong> '+shown.map(r=>esc(r.summary)).join('<br>')+
      (rows.length>shown.length?' '+(rows.length-shown.length)+' more affected.':'')+'</div><div class="cp-actions">'+
      '<button data-cp="needResults">'+(issue||proposal.alternatives?.length?'Resolution options':'See details')+'</button>'+
      (page!=='chart'&&rows[0].seatId?'<button data-cp="nav-chart">Show seat</button>':'')+
      '<button data-cp="dismissResults">Dismiss</button></div></section>';
  }
  function highlight(){const row=current()?.results[0];return row?.seatId?row.id:'';}
  function details(){const proposal=current();if(proposal)showDetails(proposal);}
  function clear(){notice=null;}
  return {seatName,changed,plan,apply,report,banner,highlight,details,clear,choose};
})();
