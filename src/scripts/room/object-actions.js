function addFreeformObject(type = null, overrides = {}) {
  ensureFreeformLayout();
  const selectedType = type || el('freeformObjectTool')?.value || 'seat';
  const centerX = 80 + (state.freeformLayout.objects.length % 8) * (DEFAULT_FREEFORM_GRID_CELL_WIDTH + DEFAULT_FREEFORM_GRID_GAP);
  const centerY = 80 + Math.floor(state.freeformLayout.objects.length / 8) * (DEFAULT_FREEFORM_GRID_CELL_HEIGHT + DEFAULT_FREEFORM_GRID_GAP);
  const obj = normalizeFreeformObject({
    type: selectedType,
    label: selectedType === 'seat' ? '' : objectLabel(selectedType),
    x: freeformSnap(overrides.x ?? centerX),
    y: freeformSnap(overrides.y ?? centerY),
    width: overrides.width ?? (selectedType === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : selectedType === 'table' ? 240 : 160),
    height: overrides.height ?? (selectedType === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : selectedType === 'wall' ? 42 : 110),
    assignedStudentId: overrides.assignedStudentId || null,
    manual: Boolean(overrides.manual),
    locked: Boolean(overrides.locked),
    zIndex: state.freeformLayout.nextZ++,
    color: objectTypeColor(selectedType)
  }, state.freeformLayout.objects.length);
  positionFreeformObjectWithoutOverlap(obj, { startX: obj.x, startY: obj.y });
  state.freeformLayout.initialized = true;
  state.freeformLayout.objects.push(obj);
  selectFreeformObject(obj.id);
  rememberFreeformGeometry([obj]);
  commitFreeformLayoutChange('freeform-add-object', { render: true, syncToGrid: false });
  return obj;
}

function placeRoomCopies(layout,copies,commit,adding=false) {
  const version=ClassroomState.stamp();
  if(StudioModel.freePosition(copies,layout,{preferCurrent:adding}))return applyCopy();
  const {width,height}=layout.canvas;
  const box=StudioModel.bounds(copies);
  const options=[
    {width:Math.ceil(width+box.width+48),height,dx:width+24-box.left,dy:0},
    {height:Math.ceil(height+box.height+48),width,dy:height+24-box.top,dx:0}
  ];
  const space=options.find(area=>area.width<=12000 && area.height<=12000 &&
    box.left+area.dx>=0 && box.top+area.dy>=0 && box.right+area.dx<=area.width && box.bottom+area.dy<=area.height &&
    copies.every(o=>o.x+area.dx<=10000 && o.y+area.dy<=10000));
  if(!space)return showInAppConfirm('Move furniture to make space and try again. Nothing changed.',null,{title:adding?'No space for this set':'No space for a copy',confirmText:'OK'});
  const link=activeClassRecord()?.roomLink;
  const linked=link?state.classes.filter(c=>c.roomLink===link).map(c=>c.name).join(', '):'';
  showInAppConfirm(`This set needs more space. Enlarge the room from ${width} × ${height} to ${space.width} × ${space.height} and add ${copies.length} empty objects? Existing furniture stays in place. ${linked?'Linked classes affected: '+linked+'. ':''}Undo reverses both changes.`,
    ()=>applyCopy(space),{title:adding?'Make room for this set?':'Make room for the copy?',confirmText:adding?'Enlarge and add':'Enlarge and duplicate'});

  function applyCopy(area) {
    try { ClassroomState.assertCurrent(version,'room'); }
    catch(error){return showInAppConfirm(error.message,null,{title:adding?'Placement cancelled':'Copy cancelled',confirmText:'OK'});}
    if(area)StudioModel.move(copies,area.dx,area.dy);
    commit(area?{width:area.width,height:area.height}:null);
  }
}

function duplicateSelectedFreeformObject() {
  if(!studioAccess('room'))return;
  const layout=state.freeformLayout;
  const selected=StudioModel.expand(layout,layout.objects.filter(o=>uiState.freeformSelectedObjectIds?.has(o.id)),{tablesOnly:true,infer:true});
  if(!selected.length||StudioModel.locked(layout,selected))return;
  const ids=new Map(selected.map(o=>[o.id,uid('freeform-object')]));
  const groupMap=new Map();
  const copies=selected.map((o,i)=>{
    if(o.groupId&&!groupMap.has(o.groupId))groupMap.set(o.groupId,uid('freeform-group'));
    return normalizeFreeformObject({...deepClone(o),id:ids.get(o.id),tableRef:ids.get(o.tableRef)||'',
      groupId:groupMap.get(o.groupId)||'',cellKey:'',zIndex:layout.nextZ+i,assignedStudentId:null,manual:false,locked:false});
  });
  placeRoomCopies(layout,copies,size=>{
    pushUndoSnapshot('Before freeform duplicate');
    if(size)Object.assign(state.freeformLayout.canvas,size);
    state.freeformLayout.nextZ+=copies.length;
    groupMap.forEach((newId, oldId) => {
      const oldGroup = state.freeformLayout.groups?.find(group => group.id === oldId);
      state.freeformLayout.groups.push({ id:newId, name:`${oldGroup?.name || 'Group'} Copy`, color:oldGroup?.color || defaultGroupColor(state.freeformLayout.groups.length), locked:false });
    });
    state.freeformLayout.objects.push(...copies);
    uiState.freeformSelectedObjectIds = new Set(copies.map(copy => copy.id));
    rememberFreeformGeometry(copies);
    commitFreeformLayoutChange('freeform-duplicate-object', { render: true, syncToGrid: false });
    const bounds=StudioModel.bounds(copies);
    centerFreeformCanvasPoint(bounds.x,bounds.y);
    setLiveStatusMessage('Copy selected. Use Undo to remove it.');
  });
}

function deleteSelectedFreeformObject() {
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  ensureFreeformLayout();
  const selectedIds = new Set(uiState.freeformSelectedObjectIds || []);
  if (!selectedIds.size) return;
  const targets=StudioModel.expand(state.freeformLayout,state.freeformLayout.objects.filter(o=>selectedIds.has(o.id)),{tablesOnly:true});
  const removableIds=new Set(StudioModel.locked(state.freeformLayout,targets)?[]:targets.map(o=>o.id));
  if (!removableIds.size) {
    setLiveStatusMessage('The selected Freeform objects are locked. Unlock them before deleting.');
    return;
  }
  pushUndoSnapshot('Before deleting freeform objects');
  state.freeformLayout.objects = (state.freeformLayout.objects || []).filter(obj => !removableIds.has(obj.id));
  state.freeformLayout.initialized = true;
  const usedGroupIds = new Set(state.freeformLayout.objects.map(obj => String(obj.groupId || '')).filter(Boolean));
  state.freeformLayout.groups = (state.freeformLayout.groups || []).filter(group => usedGroupIds.has(String(group.id)));
  forgetFreeformGeometry(removableIds);
  uiState.freeformSelectedObjectIds = new Set();
  commitFreeformLayoutChange('freeform-delete-object', { render: true, syncToGrid: false });
  setLiveStatusMessage(`${removableIds.size} Freeform object${removableIds.size === 1 ? '' : 's'} deleted.`);
}

function clearFreeformRoom() {
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  ensureFreeformLayout();
  const objectCount = (state.freeformLayout.objects || []).length;
  if (!objectCount) {
    setLiveStatusMessage('The room is already blank.');
    return;
  }
  showInAppConfirm(
    `Remove all ${objectCount} Freeform object${objectCount === 1 ? '' : 's'}, including seats and defined room objects?

Students, groups, zones and saved room history are kept. You can also use Undo immediately after clearing.`,
    () => {
      pushUndoSnapshot('Before clearing freeform room');
      state.freeformLayout.objects = [];
      state.freeformLayout.groups = [];
      state.freeformLayout.initialized = true;
      state.freeformLayout.nextZ = 1;
      uiState.freeformSelectedObjectIds = new Set();
      resetFreeformGeometryCache();
      clearFreeformGeometrySession();
      commitFreeformLayoutChange('freeform-clear-room', { render: true, syncToGrid: false });
      setLiveStatusMessage('room cleared. The blank canvas is ready for a new floor plan.');
    },
    { title: 'Clear Classroom?', confirmText: 'Clear Room', cancelText: 'Cancel' }
  );
}

function rotateFreeformObject(id, degrees = 15) {
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  const targets = freeformRotationTargets(id);
  if (!targets.length) return;
  const candidates=freeformRotationPreview(targets,degrees);
  if(!candidates){
    setLiveStatusMessage('The selection needs more room to rotate. Move nearby furniture or enlarge the room.');
    return;
  }
  pushUndoSnapshot('Before freeform rotation');
  for(const item of targets)Object.assign(item,candidates.get(item.id));
  uiState.freeformSelectedObjectIds=new Set(candidates.keys());
  rememberFreeformGeometry(targets);
  commitFreeformLayoutChange('freeform-rotate-object', { render: true, syncToGrid: false });
}


function lockSelectedFreeformObject(toggle = true) {
  restoreFreeformGeometryFromCache();
  const selectedIds = new Set(uiState.freeformSelectedObjectIds || []);
  const selected = (state.freeformLayout?.objects || []).filter(obj => selectedIds.has(obj.id));
  if (!selected.length) return;
  pushUndoSnapshot('Before freeform lock change');
  const shouldLock = toggle ? !selected.every(obj => obj.locked) : true;
  selected.forEach(obj => {
    obj.locked = shouldLock;
    if (obj.type === 'seat') {
      obj.manual = Boolean(obj.assignedStudentId && shouldLock);
      const cell = obj.cellKey ? state.cells?.[obj.cellKey] : null;
      if (cell && cell.type === 'seat') cell.manual = obj.manual;
    }
  });
  rememberFreeformGeometry(selected);
  commitFreeformLayoutChange('freeform-lock-object', { render: true, syncToGrid: false });
}

