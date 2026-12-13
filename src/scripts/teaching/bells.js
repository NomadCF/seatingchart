const BellSchedule=(()=>{
  const time=value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value))?String(value):'';
  function normalize(raw){
    const days=Array.from({length:7},(_,i)=>time(raw?.days?.[i]));
    const exceptions=Object.fromEntries(Object.entries(raw?.exceptions||{}).filter(([date])=>/^\d{4}-\d\d-\d\d$/.test(date)).sort().slice(-366).map(([k,v])=>[k,time(v)]));
    return {days,exceptions};
  }
  function start(cls,date){
    const {days,exceptions}=normalize(cls.bell);
    return exceptions[date]??days[new Date(date+'T12:00').getDay()];
  }
  function open(date=classroomDay()){
    persistActiveClass();
    const cls=activeClassRecord(),bell=normalize(cls.bell),esc=escapeHtml;
    const rooms=state.roomTemplates||[],classes=state.classes.filter(c=>!c.archived);
    const physical=rooms.find(r=>r.id===cls.roomLink);
    const today=classes.map(c=>({c,at:start(c,date)})).filter(v=>v.at).sort((a,b)=>a.at.localeCompare(b.at));
    ClassroomHome.panel('Rooms & bell times',`<h3>${esc(cls.name)}</h3>
      <div class="hubBar"><label>School day<input type="date" id="bellDate" value="${esc(date)}"></label><button data-hub="day">Show day</button></div>
      <div class="hubBar">${today.map(({at,c},i)=>'<button class="secondary" data-hub="go" data-i="'+i+'">'+at+' · '+esc(c.name)+'</button>').join('')||'No periods scheduled.'}</div>
      <div class="hubCards"><article><h3>Weekly start times</h3>
      ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,i)=>'<label class="bellWeekday">'+day+'<input type="time" id="bell'+i+'" value="'+bell.days[i]+'"></label>').join('')}
      <button data-hub="week">Save week</button></article>
      <article><h3>Exception for ${esc(date)}</h3><label>Start time · blank cancels class<input type="time" id="bellOverride" value="${bell.exceptions[date]??start(cls,date)}"></label>
      <button data-hub="exception">Set exception</button><button class="secondary" data-hub="reset">Use weekly time</button>
      <h3>Shared rooms</h3>
      ${physical?'<strong>'+esc(physical.name)+' · revision '+(physical.roomRevision||0)+'</strong><p>'+classes.filter(c=>c.roomLink===physical.id).map(c=>esc(c.name)).join(' · ')+'</p>'+
        (physical.roomVersions||[]).map((v,i)=>'<button class="secondary" data-hub="prior" data-i="'+i+'">Restore revision '+v.revision+' · '+ClassroomEngine.seats(v.layout).length+' seats</button>').join(''):''}<p>Linked periods share furniture. Each keeps its own roster and seats. Unlink in Periods & schedules.</p>
      <label>Room name<input id="bellRoomName" maxlength="60"></label><button data-hub="create">Save current room and link</button>
      ${rooms.length?'<label>Start a new period in<select id="bellRoom">'+rooms.map((r,i)=>'<option value="'+i+'">'+esc(r.name)+' · '+classes.filter(c=>c.roomLink===r.id).length+' linked</option>').join('')+'</select></label><label>New class name<input id="bellName" maxlength="80"></label><button data-hub="join">Create in room</button>':''}</article></div>`,(a,b)=>{
      if(cls!==activeClassRecord()||uiState.visibilityMode||uiState.pageLocked)throw Error('Reopen the class.');
      if(a==='day')return open(el('bellDate').value||classroomDay());
      if(a==='go'){ClassroomHome.close();switchClass(today[b.dataset.i].c.id);Classroom.navigate('chart');return;}
      const can=k=>SharedDriveCollaborationV64.currentUserCanEdit(k);
      if(!can('classes'))throw Error('Class management access required.');
      if(a==='prior'){
        if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent='Confirm restore for linked periods';return;}
        ClassPeriods.restoreRoom(Number(b.dataset.i));return open(date);
      }
      if(a==='create'||a==='join'){
        if(!can('room'))throw Error('Room access required.');
        ClassroomTeam.assertFree();
        if(a==='create'){
          const name=el('bellRoomName').value.trim();
          if(!name||cls.roomLink)throw Error('Enter a room name and unlink any existing room first.');
          const id=uid('room-template');
          (state.roomTemplates??=[]).unshift(normalizeRoomTemplateRecord({id,name,layoutMode:'freeform',freeformLayout:ClassPeriods.cleanRoom(state.freeformLayout)}));
          cls.roomLink=id;cls.roomRevision=0;ClassPeriods.publish();
        }else{
          const room=rooms[el('bellRoom').value];
          const next=ClassPeriods.create(el('bellName').value,'',false);
          state.customObjects=[];
          applyRoomTemplate(room.id);next.roomLink=room.id;next.roomRevision=room.roomRevision||0;
        }
      }else{
        if(date!==el('bellDate').value)throw Error('Choose Show day after changing the date.');
        if(a==='week')bell.days=bell.days.map((_,i)=>el('bell'+i).value);
        if(a==='exception')bell.exceptions[date]=el('bellOverride').value;
        if(a==='reset')delete bell.exceptions[date];
        cls.bell=normalize(bell);
      }
      scheduleLinkedAutoSave();open(date);
    });
  }
  return {normalize,start,open};
})();
