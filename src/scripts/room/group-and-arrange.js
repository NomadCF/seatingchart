  function openFreeformWorkspaceTools() {
    ensureFreeformLayout();
    populateFreeformGroupControls();
    populateFreeformFindStudent();
    renderRoomHistory();
    syncFreeformPrintControls();
    onFreeformSelectionChanged();
    el('freeformWorkspaceModal')?.classList.add('show');
  }

  function createFreeformGroup(nameOverride = '') {
    const selected=freeformSelectedObjects({includeLocked:true});
    if(selected.length<2){setLiveStatusMessage('Select at least two objects to create a named group.');return;}
    pushUndoSnapshot('Before creating freeform group');
    const defaultName=`Group ${(state.freeformLayout.groups||[]).length+1}`;
    const name=String(nameOverride||el('freeformGroupNameInput')?.value||'').trim().slice(0,60)||defaultName;
    const oldGroupIds=new Set(selected.map(obj=>String(obj.groupId||'')).filter(Boolean));
    const group={id:uid('freeform-group'),name,color:defaultGroupColor((state.freeformLayout.groups||[]).length+5),locked:false};
    state.freeformLayout.groups.push(group);
    selected.forEach(obj=>{obj.groupId=group.id;});
    if(oldGroupIds.size){
      const used=new Set((state.freeformLayout.objects||[]).map(obj=>String(obj.groupId||'')).filter(Boolean));
      state.freeformLayout.groups=(state.freeformLayout.groups||[]).filter(item=>used.has(String(item.id)));
    }
    commitFreeformLayoutChange('freeform-create-group',{render:true});
    populateFreeformGroupControls();
    setLiveStatusMessage(`${name} created with ${selected.length} objects. Drag any member to move the full group. Alt-click selects only one member.`);
  }

  function quickCreateFreeformGroup() {
    const selected=freeformSelectedObjects({includeLocked:true});
    if(selected.length<2){setLiveStatusMessage('Box-select or Shift-click at least two seats or room objects first.');return;}
    const suggested=`Group ${(state.freeformLayout.groups||[]).length+1}`;
    if(typeof openTextInputModal==='function'){
      openTextInputModal({title:'Group Selected Objects',label:'Group name',value:suggested,confirmText:'Create Group',onConfirm:name=>createFreeformGroup(name)});
    } else createFreeformGroup(suggested);
  }

  function toggleSelectedFreeformGroupLock() {
    const selected=freeformSelectedObjects({includeLocked:true});
    const groupIds=new Set(selected.map(obj=>String(obj.groupId||'')).filter(Boolean));
    if(!groupIds.size){setLiveStatusMessage('Group the selected objects before locking the group.');return;}
    const targets=(state.freeformLayout.objects||[]).filter(obj=>groupIds.has(String(obj.groupId||'')));
    if(!targets.length)return;
    pushUndoSnapshot('Before changing Freeform group lock');
    const shouldLock=!targets.every(obj=>obj.locked);
    targets.forEach(obj=>{
      obj.locked=shouldLock;
      if(obj.type==='seat'){
        obj.manual=Boolean(obj.assignedStudentId&&shouldLock);
        const cell=obj.cellKey?state.cells?.[obj.cellKey]:null;
        if(cell&&cell.type==='seat')cell.manual=obj.manual;
      }
    });
    (state.freeformLayout.groups||[]).forEach(group=>{if(groupIds.has(String(group.id)))group.locked=shouldLock;});
    rememberFreeformGeometry(targets);
    commitFreeformLayoutChange('freeform-lock-group',{render:true});
    populateFreeformGroupControls();
    setLiveStatusMessage(`${groupIds.size===1?'Group':'Groups'} ${shouldLock?'locked':'unlocked'}.`);
  }

  function ungroupFreeformSelection() {
    const selected=freeformSelectedObjects({includeLocked:true});
    const affectedGroupIds=new Set(selected.map(obj=>String(obj.groupId||'')).filter(Boolean));
    if(!affectedGroupIds.size){setLiveStatusMessage('Select a grouped Freeform seat or room object first.');return false;}
    pushUndoSnapshot('Before ungrouping freeform objects');
    let changed=0;
    (state.freeformLayout.objects||[]).forEach(obj=>{
      if(affectedGroupIds.has(String(obj.groupId||''))){obj.groupId='';changed+=1;}
    });
    state.freeformLayout.groups=(state.freeformLayout.groups||[]).filter(group=>!affectedGroupIds.has(String(group.id||'')));
    commitFreeformLayoutChange('freeform-ungroup',{render:true});
    populateFreeformGroupControls();
    onFreeformSelectionChanged();
    setLiveStatusMessage(`Ungrouped ${changed} Freeform object${changed===1?'':'s'} from ${affectedGroupIds.size} group${affectedGroupIds.size===1?'':'s'}.`);
    return changed>0;
  }

  function selectFreeformGroupFromControl() {
    const id=String(el('freeformGroupSelect')?.value||'');
    if(!id)return;
    uiState.freeformSelectedObjectIds=new Set((state.freeformLayout.objects||[]).filter(obj=>obj.groupId===id).map(obj=>obj.id));
    updateFreeformSelectionVisuals();
  }

  function populateFreeformGroupControls() {
    const select=el('freeformGroupSelect');
    if(!select)return;
    const current=select.value;
    select.innerHTML='<option value="">Select named group…</option>'+((state.freeformLayout?.groups||[]).map(group=>`<option value="${escapeHtml(group.id)}">${escapeHtml(group.name)}</option>`).join(''));
    if(Array.from(select.options).some(option=>option.value===current))select.value=current;
  }

  function moveFreeformLayer(action) {
    const selected=freeformSelectedObjects();
    if(!studioAccess('room')||!selected.length||StudioModel.locked(state.freeformLayout,selected))return;
    const ids=new Set(selected.map(o=>o.id));
    const all=[...state.freeformLayout.objects].sort((a,b)=>a.zIndex-b.zIndex);
    const reverse=action==='back'||action==='backward';
    if(reverse)all.reverse();
    if(action==='front'||action==='back'){
      all.sort((a,b)=>Number(ids.has(a.id))-Number(ids.has(b.id)));
    }else{
      // Swap each selected run with one adjacent layer without introducing ties.
      for(let i=all.length-2;i>=0;i--){
        if(ids.has(all[i].id)&&!ids.has(all[i+1].id))[all[i],all[i+1]]=[all[i+1],all[i]];
      }
    }
    if(reverse)all.reverse();
    const order=new Map(all.map((o,i)=>[o.id,i+1]));
    pushUndoSnapshot('Before freeform layer change');
    state.freeformLayout.objects.forEach(o=>{o.zIndex=order.get(o.id);});
    state.freeformLayout.nextZ=all.length+1;
    commitFreeformLayoutChange(`freeform-layer-${action}`,{render:true});
  }

  function applyFreeformArrange(action) {
    const layout=ClassroomEngine.fresh(),chosen=uiState.freeformSelectedObjectIds||new Set();
    const sets=StudioModel.units(layout,{infer:true}).flatMap(items=>items.some(o=>o.type==='table')?[items]:items.map(o=>[o]))
      .filter(items=>items.some(o=>chosen.has(o.id)));
    if(sets.length<2)return setLiveStatusMessage('Select two or more unlocked desks, tables or furnishings to arrange them.');
    const objects=sets.flat();
    if(objects.some(o=>ClassroomEngine.fixed(layout,o)))return setLiveStatusMessage('Unlock the selected items before moving them.');
    const conflicts=StudioModel.conflicts(layout.objects);
    if(!StudioModel.arrangeRoomUnits(layout,sets,action))return setLiveStatusMessage('The selection would extend outside the room.');
    const targetIds=new Set(objects.map(obj=>obj.id)),external=layout.objects.filter(obj=>!targetIds.has(obj.id));
    const collision=objects.some(obj=>findFreeformOverlap(obj,null,external,{phase:'drop',excludeIds:targetIds}));
    if(collision||[...StudioModel.conflicts(layout.objects)].some(id=>!conflicts.has(id)))
      return setLiveStatusMessage('This arrangement would overlap a room object. Leave more space first.');
    try{
      ClassroomState.validateRoom(layout,true);
      if(!confirm(ClassroomState.impact(layout)+'\nApply this arrangement? Undo restores the previous layout.'))return;
      ClassroomEngine.commit(layout,'Arrange furniture',true);
    }catch(error){setLiveStatusMessage(error.message);}
  }
