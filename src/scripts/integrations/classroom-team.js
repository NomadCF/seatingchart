const ClassroomTeam=(()=>{
  const esc=escapeHtml;
  const actor=()=>hasUsableGoogleDriveToken() && (uiState.googleDriveUser?.displayName || uiState.googleDriveUser?.emailAddress) || 'This device';
  const token=()=>uiState.googleDriveUser?.permissionId || appDeviceId();
  const color=name=>'hsl('+parseInt(hashString(name),36)%360+' 55% 35%)';
  const fields=['assignedStudentId','x','y','rotation','manual','locked'];
  const log=()=>activeClassRecord().teamLog ||= [];
  function add(entry){
    DrivePollingV66.noteEdit();
    const items=log();
    items.push({id:uid('entry'),author:actor(),by:token(),at:Date.now(),...entry});
    if(items.length>300)items.splice(0,items.length-300);
  }

  // Only field categories and counts enter history. Keep comparison hashes in memory.
  const baselines=new WeakMap();
  function track(reset=false){
    const cls=activeClassRecord();
    if(!cls || uiState.pageLocked || uiState.visibilityMode) return;
    const digest=value=>hashString(JSON.stringify(value??null));
    const room=state.freeformLayout;
    const areas={
      Classroom:[cls.name,cls.archived,cls.term,cls.academicYear,cls.roomLink],
      Attendance:state.todaySession,Groups:state.groups,Zones:state.zones,
      'Seating plans':state.seatingPlans,'Rules and priorities':[state.ruleOverrides,cls.needPriority,cls.fillOrder,state.requirementPresets],
      'Daily work':[cls.daily,cls.lessons,cls.temporarySeats,cls.rotationHistory],
      'Room and seating':[room.objects.map(o=>[o.id,o.type,o.label,o.x,o.y,o.width,o.height,o.rotation,o.locked,o.assignedStudentId,o.accessible,o.capacity,o.surface]),state.customObjects],
      'Protected notes':cls.protectedNotes,'Archived roster':state.rosterArchive
    };
    const fields=Object.fromEntries(Object.entries(areas).map(([k,v])=>[k,digest(v)]));
    const people=new Map(state.students.map(s=>[s.id,{
      profile:digest([s.firstName,s.lastName,s.nickName,s.grade,s.schoolId,s.pronunciation,s.accessFrom,s.accessUntil,s.archived]),
      needs:digest(s.requirements),notes:digest([s.notesPublic,s.notesPrivate,s.notesSubstitute])
    }]));
    const last=baselines.get(cls);
    const current={fields,people,entry:log().at(-1)?.id};
    baselines.set(cls,current);
    if(reset||!last||uiState.historyPaused||uiState.driveOpening||uiState.startupRecoveryPending)return;
    const changes=Object.keys(fields).filter(k=>fields[k]!==last.fields[k] && !(k==='Room and seating' && current.entry!==last.entry));
    const counts={added:0,removed:0,profile:0,needs:0,notes:0};
    for(const [id,person] of people){
      const old=last.people.get(id);
      if(!old) counts.added++;
      else for(const k of Object.keys(person)) if(old[k]!==person[k])counts[k]++;
    }
    for(const id of last.people.keys())if(!people.has(id))counts.removed++;
    for(const [name,n] of Object.entries(counts))if(n)changes.push(({added:'Students added',removed:'Students removed',profile:'Student profiles',needs:'Student needs',notes:'Student notes'})[name]+' ('+n+')');
    if(!changes.length)return;
    const latest=log().at(-1);
    if(current.entry!==last.entry && latest?.changes) latest.subject='Chart · '+changes.join(', ');
    else add({subject:'Class history',text:'Updated · '+changes.join(', ')});
    current.entry=log().at(-1)?.id;
  }
  function assertFree(cls=activeClassRecord()){
    const lock=cls?.teamReservation;
    if(lock?.until>Date.now()&&lock.by!==token())throw Error('Room reserved by '+lock.author+' until '+new Date(lock.until).toLocaleTimeString());
  }
  const held=cls=>(cls?.itemHolds||[]).filter(h=>h.until>Date.now());
  const heldByOthers=(cls=activeClassRecord())=>held(cls).filter(h=>h.by!==token());
  function checkItems(layout,cls=activeClassRecord(),geometryOnly=false){
    const locks=heldByOthers(cls);
    if(!locks.length)return;
    const old=cls===activeClassRecord()?state.freeformLayout:cls.freeformLayout;
    const index=new Map(layout.objects.map(o=>[o.id,o]));
    for(const lock of locks){
      const before=old.objects.find(o=>o.id===lock.id),after=index.get(lock.id);
      if(!before)continue;
      const keys=['x','y','width','height','rotation','type','tableRef','label','capacity','art','shape','heightCm','chairPlan','attachmentPoints','footprint','accessible','surface','designId','groupId'];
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
    const positioned=patches.length>0&&patches.every(p=>['x','y','rotation'].includes(p.field));
    if(positioned){
      // Reject a later change to any part of the same item, including its attachments.
      const objects=new Map(layout.objects.map(o=>[o.id,o]));
      for(const patch of patches)patch.signature=hashString(stableJsonStringify(objects.get(patch.id)));
    }
    const reversible=old.size===layout.objects.length&&layout.objects.every(o=>old.has(o.id))&&patches.length<=120&&
      (patches.every(p=>p.field==='assignedStudentId')||positioned&&layout.objects.every(o=>{
        const original=old.get(o.id);
        return stableJsonStringify({...original,x:o.x,y:o.y,rotation:o.rotation})===stableJsonStringify(o);
      }));
    add({text:reason,changes:reversible?patches:[]});
  }
  function revert(entry){
    const geometry=entry?.changes?.some(p=>p.field!=='assignedStudentId');
    if(!SharedDriveCollaborationV64.currentUserCanEdit(geometry?'room':'seating'))throw Error('Editing permission required.');
    const room=ClassroomEngine.fresh();
    if(!entry?.changes?.length)throw Error('No seating move selected.');
    const before=new Map(room.objects.map(o=>[o.id,hashString(stableJsonStringify(o))]));
    for(const p of entry.changes){
      const o=room.objects.find(item=>item.id===p.id);
      if(geometry){
        if(!o||!['x','y','rotation'].includes(p.field)||before.get(o.id)!==p.signature||o[p.field]!==p.to||
           !Number.isFinite(p.from)||ClassroomEngine.fixed(room,o))throw Error('The furniture changed. Review the room before undoing.');
        o[p.field]=p.from;
        continue;
      }
      if(!o || p.field!=='assignedStudentId' || ClassroomEngine.fixed(room,o) || (o.assignedStudentId??null)!==p.to || (p.from&&!state.students.some(s=>s.id===p.from)))throw Error('This seat has changed. Review the chart before undoing.');
      o.assignedStudentId=p.from;
    }
    if(geometry){
      const previous=ClassroomEngine.hits(state.freeformLayout);
      if([...ClassroomEngine.hits(room)].some(id=>!previous.has(id)))throw Error('Undo would overlap furniture. Review the room first.');
      for(const item of room.objects.filter(o=>entry.changes.some(p=>p.id===o.id))){
        const b=freeformObjectBounds(item);
        if(b.x<0||b.y<0||b.x+b.width>room.canvas.width||b.y+b.height>room.canvas.height)throw Error('Undo would place furniture outside the room.');
      }
    }
    ClassroomEngine.commit(room,'Reverse '+entry.text,geometry);
  }
  function comparison(entry){
    if(!entry.changes?.length)return '';
    if(entry.changes.some(p=>p.field!=='assignedStudentId')){
      const changes=entry.changes.map(p=>{
        const o=state.freeformLayout.objects.find(o=>o.id===p.id);
        return '<li>'+esc(o?ClassroomEngine.title(o):'Removed item')+' · '+esc(String(p.field))+' · '+Number(p.from)+' → '+Number(p.to)+'</li>';
      });
      return '<details><summary>Compare furniture positions</summary><ul>'+changes.join('')+'</ul></details>';
    }
    const seats=ClassroomEngine.seats(state.freeformLayout);
    const name=id=>id?esc(getStudent(id)?studentDisplay(getStudent(id)):'Former student'):'Empty';
    return '<details><summary>Compare '+entry.changes.length+' places</summary><table><thead><tr><th>Seat</th><th>Before</th><th>After</th></tr></thead><tbody>'+
      entry.changes.map(p=>'<tr><th>'+(seats.findIndex(s=>s.id===p.id)+1||'Removed')+'</th><td>'+name(p.from)+'</td><td>'+name(p.to)+'</td></tr>').join('')+'</tbody></table></details>';
  }
  function open(historyFirst=false){
    const cls=activeClassRecord();
    const groups=[['Room',state.freeformLayout.objects.map((o,i)=>[o.id,o.label||o.type+' '+(i+1)])],['Student',state.students.map(s=>[s.id,studentDisplay(s)])],['Group',state.groups.map(g=>[g.id,g.name])]];
    const targets=[['class',cls.name],...groups.flatMap(([kind,list])=>list.map(([id,label])=>[kind+':'+id,kind+' · '+label]))];
    const items=[...log()].reverse();
    const lock=cls.teamReservation?.until>Date.now()?cls.teamReservation:null;
    const node=ClassroomHome.panel(historyFirst?'History & team activity':'Team activity',`<h3>${esc(cls.name)}</h3>
      <p>${esc(googleDriveConfig().fileName||'Local planner')} · ${esc(uiState.driveSyncLabel||'No active transfer')} · ${esc(uiState.driveVersionNotice||APP_REVISION)}</p>
      <div class="hubBar"><button class="secondary" data-hub="access">Sharing & permissions</button><button class="secondary" data-hub="follow">Work together</button></div>
      ${cls.protectedNotes?'<button data-hub="notes">Protected notes</button>':''}
      <p>History includes the last 300 entries in this classroom. Search by editor, date or change below. Offline edits appear as This device.</p>
      <details ${historyFirst?'':'open'}><summary>Comments, suggestions and room reservations</summary>
      <p>Editing access · ${['classes','setup','room','seating','save'].filter(k=>SharedDriveCollaborationV64.currentUserCanEdit(k)).join(', ')||'View only'}. Decisions record agreement. Apply agreed changes in the chart.</p>
      <p>${lock?'Room reserved by '+esc(lock.author)+' until '+new Date(lock.until).toLocaleTimeString():'Reserve the layout for 10 minutes during a redesign. Other editors see the reservation after syncing.'}</p>
      <button data-hub="reserve">${lock?'Release reservation':'Reserve room'}</button>
      <label>Discuss <select id="teamTarget">${targets.map(([,label],i)=>'<option value="'+i+'">'+esc(label)+'</option>').join('')}</select></label>
      <button class="secondary" data-hub="itemHold">Reserve or release selected room item</button>
      <p>${held(cls).map(h=>esc(h.author)+' · '+esc(targets.find(([k])=>k==='Room:'+h.id)?.[1]||'Item')+' until '+new Date(h.until).toLocaleTimeString()).join(' / ')||'Select a Room item above to reserve it for 10 minutes. Reservations follow saved changes.'}</p>
      <textarea id="teamMessage" maxlength="500" placeholder="Leave a comment for the teaching team"></textarea>
      <div class="hubBar"><button data-hub="comment">Post comment</button><button class="secondary" data-hub="suggestion">Suggest a change</button></div>
      <p>Comments are included in the encrypted planner. Save to Drive to share them.</p></details>
      <div class="hubBar"><input id="teamSearch" type="search" placeholder="Search team activity" aria-label="Search team activity"><label><input type="checkbox" id="teamOpenOnly"> Unresolved discussions</label></div>
      ${items.length?'':'<p>No changes recorded yet. Classroom changes will appear here.</p>'}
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
      }else if(a==='undo'){
        const entry=items[b.dataset.index];
        if(!b.dataset.reviewed){
          b.closest('article').querySelector('details').open=true;
          b.textContent='Confirm undo'+(cls.roomLink&&entry.changes.some(p=>p.field!=='assignedStudentId')?' across linked periods':'');
          b.dataset.reviewed='yes';return;
        }
        revert(entry);
      }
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
      renderAll();scheduleLinkedAutoSave();open(historyFirst);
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
    const people=new Map(a.students.map(s=>[s.id,s]));
    const updated=new Set(b.students.filter(s=>stableJsonStringify(people.get(s.id)||null)!==stableJsonStringify(s)).map(s=>s.id));
    const prior=new Map(a.freeformLayout.objects.map(o=>[o.id,o]));
    const changed=new Set(b.freeformLayout.objects.filter(o=>fields.some(f=>prior.get(o.id)?.[f]!==o[f])).map(o=>o.id));
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(uiState.visibilityMode||uiState.pageLocked||state.activeClassId!==b.id)return;
      document.querySelectorAll('#cpList [data-pupil]').forEach(item=>{
        if(!updated.has(state.students[+item.dataset.pupil]?.id))return;
        const tag=document.createElement('small');
        tag.textContent='Updated';item.append(tag);
        setTimeout(()=>tag.remove(),10000);
      });
      document.querySelectorAll('#cpPaper [data-item]').forEach(g=>{
        const item=state.freeformLayout.objects[g.dataset.item];
        if(changed.has(item?.id)||updated.has(item?.assignedStudentId))g.classList.add('teamChanged');
      });
    }));
  }
  return {open,track,checkItems,heldByOthers,record,revert,highlight,assertFree,color};
})();
