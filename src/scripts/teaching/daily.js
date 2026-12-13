const DailyClass=(()=>{
  const esc=escapeHtml;
  function plan(people,round){
    const wheel=[...people],pairs=[];
    if(wheel.length%2)wheel.push(null);
    if(wheel.length>2)wheel.splice(1,0,...wheel.splice(1+round%(wheel.length-1)));
    for(let i=0;i<wheel.length/2;i++)pairs.push([wheel[i],wheel.at(-1-i)].filter(Boolean));
    return pairs;
  }
  function normalize(raw){
    return {jobs:String(raw?.jobs??'Materials, Line leader, Cleanup').slice(0,300),day:String(raw?.day||'').slice(0,10),
      round:Math.max(0,Math.trunc(Number(raw?.round)||0)),history:(Array.isArray(raw?.history)?raw.history:[]).filter(e=>e&&typeof e.day==='string').slice(-60)};
  }
  function recordAttendance(session){
    const cls=activeClassRecord(),daily=cls.daily=normalize(cls.daily);
    daily.history=daily.history.filter(h=>h.day!==session.date||h.type!=='attendance');
    daily.history.push({day:session.date,type:'attendance',absent:[...session.absentStudentIds],present:seatingStudents().map(s=>s.id)});
    daily.history=daily.history.slice(-60);
  }
  function partners(people,round){
    const graph=separationIndex(people);
    const list=plan(people,round),single=[],teams=[];
    for(const team of list){
      if(team.length===2&&!graph.get(team[0].id)?.has(team[1].id))teams.push(team);
      else single.push(...team);
    }
    while(single.length){
      const p=single.shift(),index=single.findIndex(s=>!graph.get(p.id)?.has(s.id));
      teams.push(index<0?[p]:[p,single.splice(index,1)[0]]);
    }
    return teams;
  }
  function sheet(labels,notes){
    const places=ClassroomEngine.seats(ClassroomEngine.fresh());
    return '<h2>'+esc(activeClassName())+' · '+classroomDay()+'</h2><div class="'+(labels?'deskLabels':'subList')+'">'+seatingStudents().map(s=>{
      const i=places.findIndex(o=>o.assignedStudentId===s.id);
      return '<article><strong>'+esc(studentDisplay(s))+'</strong> · '+(i<0?'Waiting':'Seat '+(i+1))+
        (!labels&&notes?'<p>'+esc(s.notesSubstitute||'')+'</p>':'')+'</article>';
    }).join('')+'</div>';
  }
  function open(){
    const cls=activeClassRecord(),people=seatingStudents(),day=new Date(classroomDay()+'T12:00Z');
    const saved=normalize(cls.daily),date=classroomDay(),signature=seatingInputSignature();
    let round=saved.day===date?saved.round:Math.floor(day.getTime()/86400000);
    const clock=new Date().toTimeString().slice(0,5);
    const bells=state.classes.filter(c=>!c.archived).map(c=>({c,time:BellSchedule.start(c,date)})).filter(x=>x.time).sort((a,b)=>a.time.localeCompare(b.time));
    const current=bells.filter(x=>x.time<=clock).at(-1),next=bells.find(x=>x.time>clock);
    const label=x=>x?esc(x.time+' '+x.c.name):'None';
    const room=ClassroomEngine.fresh(),checks=ClassroomEngine.alerts(room);
    const save=()=>{
      if(!SharedDriveCollaborationV64.currentUserCanEdit('setup'))throw Error('Roster access required.');
      pushUndoSnapshot('Daily jobs and participation');
      saved.day=date;saved.round=round;saved.jobs=el('dailyJobs').value;
      cls.daily=normalize(saved);delete node.dataset.dirty;scheduleLinkedAutoSave();el('hubStatus').textContent='Saved to this class.';
    };
    const name=s=>esc(studentDisplay(s));
    function render(){
      el('dailyOutput').innerHTML='<article><h3>Partners</h3>'+partners(people,round).map(team=>'<p>'+team.map(name).join(' + ')+'</p>').join('')+
        '</article><article><h3>Jobs</h3>'+el('dailyJobs').value.split(',').map(v=>v.trim()).filter(Boolean).slice(0,people.length).map((job,i)=>'<p>'+esc(job)+' · '+name(people[(i+round)%people.length])+'</p>').join('')+'</article>';
    }
    const node=ClassroomHome.panel('Daily classroom',`<h3>${esc(cls.name)} · ${date}</h3>
      <p>Last bell · ${label(current)} · Next · ${label(next)}</p>
      <p>${people.length} available · ${todaySessionActive()?state.todaySession.absentStudentIds.length+' absent':'Attendance not taken today'} · ${checks.length} seating alerts · ${cls.temporarySeats?'Temporary through '+esc(cls.temporarySeats.end):'Regular seating'}</p>
      <p>${esc(el('inlineSaveStatus')?.textContent||'')} · ${esc(uiState.driveSyncLabel||'Local planner')}</p>
      <div class="hubBar"><button data-hub="attendance">Attendance</button><button data-hub="reviewDay">Review seats</button><button data-hub="bells">Periods</button></div>
      <p>Partners exclude separation matches. Some students may work alone.</p>
      <label>Jobs separated by commas<input id="dailyJobs" maxlength="300" value="${esc(saved.jobs)}"></label>
      <div class="hubBar"><button data-hub="next">Next round</button><button data-hub="saveDay">Save jobs & round</button><button data-hub="pick">Pick least called</button></div>
      <details><summary>Activity timer & recent participation</summary>
      <label>Minutes<input type="number" id="dailyMinutes" value="5" min="1" max="180"></label>
      <div class="hubBar"><button data-hub="timer">Start or restart</button><output id="dayClock"></output></div>
      <div id="dailyHistory"></div></details><div class="hubCards" id="dailyOutput"></div>
      <label>Spotlight<select id="dailyPerson">${people.map((s,i)=>'<option value="'+i+'">'+name(s)+'</option>').join('')}</select></label>
      <button data-hub="focus">Show name</button>
      ${APP_CONFIG.district.rosterPrint?'<h3>Print unencrypted names</h3><label><input type="checkbox" id="dailyNotes"> Include substitute notes on substitute list</label><div class="hubBar"><button data-hub="sub">Substitute list</button><button data-hub="labels">Desk labels</button></div>':''}`,a=>{
      if(cls!==activeClassRecord()||uiState.visibilityMode||uiState.pageLocked)throw Error('Reopen this class.');
      if(a==='attendance'){ClassroomHome.close();return ClassroomWorkflowV53.openTodayMode();}
      if(a==='reviewDay')return SeatReview.open();
      if(a==='bells')return BellSchedule.open();
      if(date!==classroomDay()||signature!==seatingInputSignature())throw Error('Classroom changed. Reopen Today.');
      if(a==='saveDay')return save();
      if(a==='timer'){
        const input=el('dailyMinutes');if(!input.value||!input.checkValidity())throw Error('Enter 1–180 whole minutes.');
        const end=Date.now()+input.value*60000;
        clearInterval(node.timer);
        function tick(){
          if(!node.open){clearInterval(node.timer);return;}
          const left=Math.ceil((end-Date.now())/1000);
          el('dayClock').textContent=left>0?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Time is up';
          if(left<=0)clearInterval(node.timer);
        }
        node.timer=setInterval(tick,500);tick();return;
      }
      if(!people.length)throw Error('Add students or check attendance first.');
      if(a==='pick'){
        const counts=people.map(s=>saved.history.filter(h=>h.type==='pick'&&h.id===s.id).length);
        const min=Math.min(...counts),pool=people.filter((_,i)=>counts[i]===min);
        const chosen=pool[Math.floor(Math.random()*pool.length)];
        if(!SharedDriveCollaborationV64.currentUserCanEdit('setup'))throw Error('Roster access required.');
        saved.history.push({type:'pick',id:chosen.id,day:date});saved.history=saved.history.slice(-60);
        save();el('dailyPerson').value=people.indexOf(chosen);history();
        el('hubStatus').textContent='Next · '+studentDisplay(chosen);return;
      }
      if(a==='next'){round++;return render();}
      if(a==='focus')return ClassroomHome.panel('Spotlight','<p class="dailyFocus">'+name(people[el('dailyPerson').value])+'</p>',()=>{});
      RollCall.printSheet(sheet(a==='labels',el('dailyNotes').checked));
    });
    function history(){
      el('dailyHistory').textContent=saved.history.slice(-12).reverse().map(h=>h.day+' · '+(h.type==='pick'?(getStudent(h.id)?studentDisplay(getStudent(h.id)):'Former student'):(h.absent?.length||0)+' absent')).join(' / ')||'No recent entries.';
    }
    history();
    el('dailyJobs').oninput=render;render();
  }
  return {open,sheet,plan,partners,normalize,recordAttendance};
})();
