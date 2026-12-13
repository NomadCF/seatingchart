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
    const selected=freeformSelectedObjects({includeLocked:false});
    if(!selected.length)return;
    pushUndoSnapshot('Before freeform layer change');
    const all=state.freeformLayout.objects||[];
    const zValues=all.map(obj=>Number(obj.zIndex)||1);
    const min=Math.min(...zValues,1),max=Math.max(...zValues,1);
    if(action==='front')selected.forEach(obj=>{obj.zIndex=state.freeformLayout.nextZ++;});
    else if(action==='back'){selected.sort((a,b)=>(a.zIndex||0)-(b.zIndex||0)).forEach((obj,index)=>{obj.zIndex=min-selected.length+index;});}
    else if(action==='forward')selected.forEach(obj=>{obj.zIndex=Math.min(max+selected.length,(Number(obj.zIndex)||1)+1);});
    else if(action==='backward')selected.forEach(obj=>{obj.zIndex=Math.max(1,(Number(obj.zIndex)||1)-1);});
    all.sort((a,b)=>(Number(a.zIndex)||1)-(Number(b.zIndex)||1)).forEach((obj,index)=>{obj.zIndex=index+1;});
    state.freeformLayout.nextZ=all.length+1;
    commitFreeformLayoutChange(`freeform-layer-${action}`,{render:true});
  }

  function applyFreeformArrange(action) {
    const layout=state.freeformLayout;
    const chosen=uiState.freeformSelectedObjectIds||new Set();
    const sets=StudioModel.units(layout,{infer:true}).flatMap(items=>items.some(o=>o.type==='table')?[items]:items.map(o=>[o]))
      .filter(items=>items.some(o=>chosen.has(o.id))&&!StudioModel.locked(layout,items));
    if(sets.length<2){setLiveStatusMessage('Select two or more unlocked desks, tables or furnishings to arrange them.');return;}
    const objects=sets.flat();
    pushUndoSnapshot(`Before freeform ${action}`);
    const selection=selectedFreeformBounds(objects);
    const boxes=sets.map(items=>({items,...StudioModel.bounds(items)}));
    const horizontal=action==='distribute-horizontal',start=horizontal?'left':'top',size=horizontal?'width':'height';
    boxes.sort((a,b)=>a[start]-b[start]);
    const gap=(selection[size]-boxes.reduce((sum,b)=>sum+b[size],0))/(boxes.length-1);
    let cursor=boxes[0][start];
    for(const b of boxes){
      let dx=0,dy=0;
      if(action==='align-left')dx=selection.x-b.left;
      if(action==='align-right')dx=selection.right-b.right;
      if(action==='align-top')dy=selection.y-b.top;
      if(action==='align-bottom')dy=selection.bottom-b.bottom;
      if(action==='center-horizontal')dx=selection.x+selection.width/2-b.x;
      if(action==='center-vertical')dy=selection.y+selection.height/2-b.y;
      if(action==='distribute-horizontal')dx=cursor-b.left;
      if(action==='distribute-vertical')dy=cursor-b.top;
      cursor+=b[size]+gap;
      StudioModel.move(b.items,dx,dy);
      if(action==='match-width'||action==='match-height'){
        const anchor=items=>items.find(o=>o.type==='table')||items[0];
        const o=anchor(b.items),source=anchor(sets[0]);
        ClassroomEngine.resizeAround(o,action==='match-width'?source.width:o.width,action==='match-height'?source.height:o.height);
      }
      if(!StudioModel.constrain(b.items,layout.canvas)){undoLastChange();return;}
    }
    const targetIds=new Set(objects.map(obj=>obj.id));const external=(state.freeformLayout.objects||[]).filter(obj=>!targetIds.has(obj.id));
    const collision=objects.find(obj=>findFreeformOverlap(obj,null,external,{phase:'drop',excludeIds:targetIds}));
    if(collision){undoLastChange();setLiveStatusMessage('The arrangement was undone because it would overlap a protected room object.');return;}
    rememberFreeformGeometry(objects);commitFreeformLayoutChange(`freeform-${action}`,{render:true});
  }
