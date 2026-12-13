const ClassroomTeam=(()=>{
  const esc=escapeHtml;
  const actor=()=>uiState.googleDriveUser?.displayName || 'This device';
  const token=()=>uiState.googleDriveUser?.permissionId || appDeviceId();
  const color=name=>'hsl('+parseInt(hashString(name),36)%360+' 55% 35%)';
  const fields=['assignedStudentId','x','y','rotation','manual','locked'];
  const log=()=>activeClassRecord().teamLog ||= [];
  function add(entry){
    const items=log();
    items.push({id:uid('entry'),author:actor(),by:token(),at:Date.now(),...entry});
    if(items.length>80)items.splice(0,items.length-80);
  }
  function assertFree(cls=activeClassRecord()){
    const lock=cls?.teamReservation;
    if(lock?.until>Date.now()&&lock.by!==token())throw Error('Room reserved by '+lock.author+' until '+new Date(lock.until).toLocaleTimeString());
  }
  const held=cls=>(cls?.itemHolds||[]).filter(h=>h.until>Date.now());
  function checkItems(layout,cls=activeClassRecord(),geometryOnly=false){
    const locks=held(cls).filter(h=>h.by!==token());
    if(!locks.length)return;
    const old=cls===activeClassRecord()?state.freeformLayout:cls.freeformLayout;
    const index=new Map(layout.objects.map(o=>[o.id,o]));
    for(const lock of locks){
      const before=old.objects.find(o=>o.id===lock.id),after=index.get(lock.id);
      if(!before)continue;
      const keys=['x','y','width','height','rotation','type','tableRef','label','capacity','art','shape','heightCm','chairPlan','accessible','surface','designId','groupId'];
      if(!geometryOnly)keys.push('assignedStudentId','locked','manual');
      if(!after||keys.some(k=>stableJsonStringify(before[k]??null)!==stableJsonStringify(after[k]??null)))
        throw Error('Item reserved by '+lock.author+'. Reopen Team activity after release.');
    }
  }
  function record(layout,reason){
    if(uiState.visibilityMode||!activeClassRecord())return;
    const old=new Map(state.freeformLayout.objects.map(o=>[o.id,o]));
    const patches=[];
    for(const item of layout.objects){
      const before=old.get(item.id);
      if(!before)continue;
      for(const field of fields)if(before[field]!==item[field])patches.push({id:item.id,field,from:before[field]??null,to:item[field]??null});
    }
    const reversible=old.size===layout.objects.length&&layout.objects.every(o=>old.has(o.id))&&patches.length<=120&&patches.every(p=>p.field==='assignedStudentId');
    add({text:reason,changes:reversible?patches:[]});
  }
  function revert(entry){
    if(!SharedDriveCollaborationV64.currentUserCanEdit('seating'))throw Error('Seating permission required.');
    const room=ClassroomEngine.fresh();
    if(!entry?.changes?.length)throw Error('No seating move selected.');
    for(const p of entry.changes){
      const o=room.objects.find(item=>item.id===p.id);
      if(!o || p.field!=='assignedStudentId' || ClassroomEngine.fixed(room,o) || (o.assignedStudentId??null)!==p.to || (p.from&&!state.students.some(s=>s.id===p.from)))throw Error('This seat has changed. Review the chart before undoing.');
      o.assignedStudentId=p.from;
    }
    ClassroomEngine.commit(room,'Reverse '+entry.text);
  }
  function comparison(entry){
    if(!entry.changes?.length)return '';
    const seats=ClassroomEngine.seats(state.freeformLayout);
    const name=id=>id?esc(getStudent(id)?studentDisplay(getStudent(id)):'Former student'):'Empty';
    return '<details><summary>Compare '+entry.changes.length+' places</summary><table><thead><tr><th>Seat</th><th>Before</th><th>After</th></tr></thead><tbody>'+
      entry.changes.map(p=>'<tr><th>'+(seats.findIndex(s=>s.id===p.id)+1||'Removed')+'</th><td>'+name(p.from)+'</td><td>'+name(p.to)+'</td></tr>').join('')+'</tbody></table></details>';
  }
  function open(){
    const cls=activeClassRecord();
    const groups=[['Room',state.freeformLayout.objects.map((o,i)=>[o.id,o.label||o.type+' '+(i+1)])],['Student',state.students.map(s=>[s.id,studentDisplay(s)])],['Group',state.groups.map(g=>[g.id,g.name])]];
    const targets=[['class',cls.name],...groups.flatMap(([kind,list])=>list.map(([id,label])=>[kind+':'+id,kind+' · '+label]))];
    const items=[...log()].reverse();
    const lock=cls.teamReservation?.until>Date.now()?cls.teamReservation:null;
    const node=ClassroomHome.panel('Team activity',`<h3>${esc(cls.name)}</h3>
      <p>${esc(googleDriveConfig().fileName||'Local planner')} · ${esc(uiState.driveSyncLabel||'No active transfer')} · ${esc(uiState.driveVersionNotice||APP_REVISION)}</p>
      <div class="hubBar"><button class="secondary" data-hub="access">Sharing & permissions</button><button class="secondary" data-hub="follow">Work together</button></div>
      ${cls.protectedNotes?'<button data-hub="notes">Protected notes</button>':''}
      <p>Editing access · ${['classes','setup','room','seating','save'].filter(k=>SharedDriveCollaborationV64.currentUserCanEdit(k)).join(', ')||'View only'}. Decisions record agreement. Apply agreed changes in the chart.</p>
      <p>${lock?'Room reserved by '+esc(lock.author)+' until '+new Date(lock.until).toLocaleTimeString():'Reserve the layout for 10 minutes during a redesign. Other editors see the reservation after syncing.'}</p>
      <button data-hub="reserve">${lock?'Release reservation':'Reserve room'}</button>
      <label>Discuss <select id="teamTarget">${targets.map(([,label],i)=>'<option value="'+i+'">'+esc(label)+'</option>').join('')}</select></label>
      <button class="secondary" data-hub="itemHold">Reserve or release selected room item</button>
      <p>${held(cls).map(h=>esc(h.author)+' · '+esc(targets.find(([k])=>k==='Room:'+h.id)?.[1]||'Item')+' until '+new Date(h.until).toLocaleTimeString()).join(' / ')||'Select a Room item above to reserve it for 10 minutes. Reservations follow saved changes.'}</p>
      <textarea id="teamMessage" maxlength="500" placeholder="Leave a comment for the teaching team"></textarea>
      <div class="hubBar"><button data-hub="comment">Post comment</button><button class="secondary" data-hub="suggestion">Suggest a change</button></div>
      <p>Comments are included in the encrypted planner. Save to Drive to share them.</p>
      <div class="hubBar"><input id="teamSearch" type="search" placeholder="Search team activity" aria-label="Search team activity"><label><input type="checkbox" id="teamOpenOnly"> Unresolved discussions</label></div>
      <div class="hubCards" id="teamEntries">${items.map((e,i)=>`<article><strong style="color:${color(String(e.author))}">${esc(e.author)}${e.by===token()?" · You":""}</strong><small>${new Date(e.at).toLocaleString()}</small><b>${esc(e.subject||'Chart')}</b><span>${esc(e.text)}</span>
      ${e.text.startsWith('Suggestion · ')&&!e.resolved?'<button data-hub="accept" data-index="'+i+'">Accept</button><button class="secondary" data-hub="decline" data-index="'+i+'">Decline</button>':''}
      ${comparison(e)}${e.changes?.length?'<button class="secondary" data-hub="undo" data-index="'+i+'">Undo this move</button>':''}
      ${e.target?'<button class="secondary" data-hub="resolve" data-index="'+i+'">'+(e.resolved?'Reopen':'Resolve')+'</button>':''}</article>`).join('')}</div>`,async(a,b)=>{
      if(cls!==activeClassRecord()||uiState.pageLocked||uiState.visibilityMode)throw Error('Reopen this class.');
      if(a==='access'||a==='follow'){
        ClassroomHome.close();
        return a==='access'?SharedDriveCollaborationV64.openManager():DrivePollingV66.open();
      }
      if(a==='notes')return ClassPrivacy.view();
      if(!SharedDriveCollaborationV64.currentUserCanEdit('save'))throw Error('Editor access required.');
      if(a==='itemHold'){
        if(!SharedDriveCollaborationV64.currentUserCanEdit('room'))throw Error('Room editor access required.');
        assertFree();
        const [key,label]=targets[el('teamTarget').value];
        if(!key.startsWith('Room:'))throw Error('Choose a room item first.');
        const id=key.slice(5),lock=held(cls).find(h=>h.id===id);
        if(lock&&lock.by!==token())throw Error('Already reserved by '+lock.author);
        cls.itemHolds=held(cls).filter(h=>h.id!==id);
        if(!lock)cls.itemHolds.push({id,by:token(),author:actor(),until:Date.now()+600000});
        add({text:(lock?'Released ':'Reserved ')+label});
      }else if(a==='undo')revert(items[b.dataset.index]);
      else if(a==='accept'||a==='decline'){
        const entry=items[b.dataset.index];
        if(!log().includes(entry)||entry.resolved)throw Error('Reopen team activity.');
        entry.resolved=true;
        add({text:(a==='accept'?'Accepted':'Declined')+' · '+entry.text.slice(13),subject:entry.subject});
      }
      else if(a==='resolve'){const entry=items[b.dataset.index];entry.resolved=!entry.resolved;}
      else if(a==='reserve'){
        if(!SharedDriveCollaborationV64.currentUserCanEdit('room'))throw Error('Room editor access required.');
        assertFree();
        cls.teamReservation=lock?null:{author:actor(),by:token(),until:Date.now()+600000};
        add({text:lock?'Released room':'Reserved room for 10 minutes'});
      }else{
        const [target,label]=targets[el('teamTarget').value],text=el('teamMessage').value.trim();
        if(!text)throw Error('Enter a message first.');
        add({target,subject:label,text:(a==='suggestion'?'Suggestion · ':'')+text});
      }
      renderAll();scheduleLinkedAutoSave();open();
    });
    const filter=()=>{
      const query=el('teamSearch').value.trim().toLowerCase();
      Array.from(el('teamEntries').children).forEach((card,i)=>{
        const item=items[i];
        card.style.display=(!card.textContent.toLowerCase().includes(query)||el('teamOpenOnly').checked&&(!item.target||item.resolved))?'none':'';
      });
    };
    el('teamSearch').oninput=el('teamOpenOnly').onchange=filter;
    return node;
  }
  function highlight(base,remote){
    const a=base.classes.find(c=>c.id===state.activeClassId),b=remote.classes.find(c=>c.id===state.activeClassId);
    if(!a||!b)return;
    const prior=new Map(a.freeformLayout.objects.map(o=>[o.id,o]));
    const changed=new Set(b.freeformLayout.objects.filter(o=>fields.some(f=>prior.get(o.id)?.[f]!==o[f])).map(o=>o.id));
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(uiState.visibilityMode)return;
      document.querySelectorAll('#cpPaper [data-item]').forEach(g=>{
        if(changed.has(state.freeformLayout.objects[g.dataset.item]?.id))g.classList.add('teamChanged');
      });
    }));
  }
  return {open,checkItems,record,revert,highlight,assertFree,color};
})();
