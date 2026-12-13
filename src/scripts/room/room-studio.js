// The draft owns only editable geometry and zone links. Photos, history, rotations and
// saved activity layouts stay with the live class until a single explicit commit.
const RoomStudio = (() => {
  const M=StudioModel;
  let wallStart=null;
  let seating,baseline,lastTap,modal,draft,origin,selection,history,future,gesture,conflicts,mode,armed,zoom;
  const $=id=>modal.querySelector('#rs'+id);
  const selected=()=>M.expand(draft,draft.objects.filter(o=>selection.has(o.id)),{tablesOnly:true,infer:true});
  const desks=()=>ClassroomEngine.seats(draft);
  const locked=o=>o.locked || draft.groups.some(g=>g.id===o.groupId && g.locked);
  const say=message=>{ $('Message').textContent=message; };
  const snapshot=()=>({objects:deepClone(draft.objects),canvas:{...draft.canvas},groups:deepClone(draft.groups),zones:deepClone(draft.zones),ids:[...selection]});
  const signature=()=>JSON.stringify([state.activeClassId,state.students.map(s=>[s.id,s.archived,s.requirements]),state.groups,state.todaySession,state.layoutMode,state.rows,state.cols,state.cells,state.zones,
    state.freeformLayout?.objects,state.freeformLayout?.groups,state.freeformLayout?.canvas,state.freeformLayout?.physicalRoom,ClassroomState.stamp()]);
  const button=(name,label,tip='')=>`<button type="button" data-do="${name}" title="${tip||label}">${label}</button>`;
  const palette=(key,label)=>`<button type="button" data-kit="${escapeHtml(key)}" title="Drag or select ${escapeHtml(label)}">${StudioDrawing.icon(key)}<span>${escapeHtml(label)}</span></button>`;
  function markup(){
    const tools=M.furnitureGroups().map(([title,types])=>
      '<h3>'+escapeHtml(title)+'</h3><div class="rs-palette">'+
      types.map(key=>palette(key,M.furniture(key)[0])).join('')+'</div>').join('');
    const patterns=Object.entries(M.patterns).map(([key,label])=>palette(key,label)).join('');
    return `<div class="modal rs-shell">
      <div class="rs-head"><div><strong id="rsTitle">Arrange a draft</strong><small>Apply to update your classroom</small></div>
        <span id="rsCount"></span><button type="button" id="rsCancel" data-dialog-close data-do="cancel">Cancel</button>
        <button type="button" class="rs-primary" data-do="apply">Apply room</button></div>
      <div class="rs-bar">${button('undo','↶ Undo')}${button('redo','↷ Redo')}${button('all','Select desks','Select all movable desks')}${button('multi','Multi-select','Tap several objects or hold Shift')}${button('box','Box select','Drag a rectangle around objects')}${button('turnLeft','↶ 15°','Rotate selection left')}${button('turnRight','↷ 15°','Rotate selection right')}${button('turn90','90°','Turn selection clockwise')}${button('copy','Duplicate')}${button('delete','Remove')}${button('clear','Deselect')}</div>
      <div class="rs-layout"><aside class="rs-side">
        <nav><button type="button" data-tab="build">Build</button><button type="button" data-tab="edit">Edit</button><button type="button" data-tab="zones">Zones</button><button type="button" data-tab="seat">Seat</button></nav>
        <section id="rsseat" hidden>
          <h3 id="rsProgress"></h3>
          <input id="rsSearch" type="search" placeholder="Name, ID or grade: 5" aria-label="Find a student">
          <select id="rsGroup" aria-label="Filter by group"></select>
          <label class="rs-check"><input id="rsWaiting" type="checkbox"> Waiting only</label>
          <div class="rs-assignment"><b id="rsChosen"></b>
            <select id="rsDest" aria-label="Assign desk"></select>
            <button type="button" id="rsUnseat">Return to waiting list</button></div>
          <details id="rsIssues" hidden></details>
          <div id="rsRoster"></div>
        </section>
        <section id="rsbuild">
          <p>Drag a set onto the floor or tap it, then tap the room.</p>
          <div class="rs-two"><label>Desks per set<input id="rsQty" type="number" min="1" max="36" value="4"></label>
          <label>Facing<select id="rsAngle"><option value="0">↑ North</option><option value="90">→ East</option><option value="180">↓ South</option><option value="270">← West</option><option value="45">↗ 45°</option><option value="-45">↖ −45°</option></select></label></div>
          <label>Spacing<select id="rsGap"><option value="16">Close</option><option value="36" selected>Standard</option><option value="90">Wide</option></select></label>
          ${button('pods','Arrange class in table pods','Use existing unlocked desks, up to 8 per pod')}
          <h3>Desk arrangements</h3><div class="rs-palette">${patterns}</div>
          <h3>Walls and openings</h3>
          ${button('walls','Draw wall segments')}
          <small>Tap two points for a wall, then add corners. Finish and start again to leave a door opening. Rotate a door to face into the room.</small>
          ${tools}
        </section>
        <section id="rsedit">
          <h3 id="rsSelection">Selection</h3><p>Move a selection together. Double-click an object to select just that piece.</p>
          <div class="rs-two">${button('group','Group')}${button('ungroup','Ungroup')}${button('lock','Lock')}${button('unlock','Unlock')}</div>
          <div id="rsSingle"><label>Object label<input id="rsLabel" maxlength="80"></label>
            <div class="rs-two"><label>Width<input type="number" id="rsWidth" max="2000"></label><label>Depth<input type="number" id="rsHeight" max="2000"></label></div>
            <label>Rotation in degrees<input type="number" id="rsRotation" min="-360" max="360"></label>
            <label id="rsDoor" hidden>Door hinge<select id="rsHinge"><option value="left">Left</option><option value="right">Right</option></select></label>
            <small id="rsMeasure"></small>${button('resize','Update object')}</div>
          <label>Align selected furniture<select id="rsAlign">
            <option value="align-left">Left edges</option><option value="align-right">Right edges</option>
            <option value="align-top">Top edges</option><option value="align-bottom">Bottom edges</option>
            <option value="center-horizontal">Center in column</option><option value="center-vertical">Center in row</option>
            <option value="distribute-horizontal">Equal horizontal gaps</option><option value="distribute-vertical">Equal vertical gaps</option>
          </select></label>
          ${button('align','Align selection')}
          <label class="rs-check"><input type="checkbox" id="rsGuides"> Snap edges and centers while dragging</label>
          ${button('pathways','Routes and views')}
          <h3>Rearrange existing desks</h3><p>Keep students in their desks. Select at least two unlocked desks, then choose a layout.</p>
          <label>Arrangement<select id="rsArrange"><option value="banks">Rows with center aisle</option><option value="pairs">Partners</option><option value="arc">Horseshoe</option><option value="circle">Discussion circle</option><option value="row">One row</option></select></label>
          ${button('reflow','Arrange selected desks')}
          <h3>Room</h3><label>Front wall<select id="rsFront"><option value="top">North</option><option value="right">East</option><option value="bottom">South</option><option value="left">West</option></select></label>
          <label class="rs-check"><input type="checkbox" id="rsSnap"> Snap to grid</label>

          <p>Use Digital Twin in Room Design for physical dimensions and floor plans.</p>
        </section>
        <section id="rszones"><h3>Seating zones</h3>
          <p>Box select desks to make an area. A desk can belong to more than one zone. Use a smaller selection to subdivide it.</p>
          <b id="rsZoneCount"></b><label>New zone name<input id="rsZoneName" maxlength="32" placeholder="Reading corner"></label>
          <label>Zone color<input id="rsColor" type="color" value="#168f86"></label>${button('zone','Create from selection')}
          ${button('podZones','Make a zone for each table','Create zones from grouped tables and desks')}
          <h3>Existing zones</h3><div id="rsZoneList"></div>
          <p>Apply the room, then use Split into groups to link students to a zone.</p>
        </section>
      </aside>
      <div class="rs-stage">
        <div class="rs-view"><label class="rs-check" style="margin-right:auto"><input type="checkbox" id="rsNames"> Names</label><span id="rsScale"></span>${button('out','−','Zoom out')}${button('fit','Fit')}${button('in','+','Zoom in')}</div>
        <div id="rsScroll"><svg id="rsFloor" tabindex="0" aria-label="Editable classroom floor. Use arrow keys to move selected furniture." xmlns="http://www.w3.org/2000/svg"></svg></div>
        <div class="rs-foot"><div><span id="rsMessage" role="status"></span><div id="rsImpact" hidden></div></div><b id="rsConflicts"></b></div>
      </div></div></div>`;
  }

  function open(startTab){
    if(modal || !studioAccess('room')) return;
    draft=ClassroomEngine.fresh();
    baseline=new Map(desks().map(o=>[o.id,{id:o.assignedStudentId,key:o.cellKey,manual:o.manual}]));
    origin=signature();history=[];future=[];selection=new Set();mode='move';zoom=1;
    modal=document.createElement('div');
    modal.id='roomStudio';modal.className='modal-backdrop show no-print';
    modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','rsTitle');
    modal.innerHTML=markup();document.body.append(modal);
    modal.addEventListener('click',click);
    modal.addEventListener('pointerdown',start);
    modal.addEventListener('pointermove',drag);
    modal.addEventListener('pointerup',end);
    modal.addEventListener('pointercancel',abort);
    modal.addEventListener('keydown',key);
    $('Floor').addEventListener('dblclick',e=>{
      const piece=e.target.closest('[data-piece]');
      if(piece&&!seating.active()){selection=new Set(M.expand(draft,[draft.objects[piece.dataset.piece]],{tablesOnly:true,infer:true}).map(o=>o.id));tab('edit');render();}
    });
    $('Front').onchange=()=>change(()=>{draft.canvas.frontSide=$('Front').value;});
    $('Snap').onchange=()=>change(()=>{draft.canvas.snap=$('Snap').checked;});
    $('Names').disabled=!studioAccess('setup') || !studioAccess('seating');
    $('Names').onchange=render;
    $('zones').querySelectorAll('button,input').forEach(b=>b.disabled=!studioAccess('setup'));
    seating=createStudioSeating({root:modal,draft,change,draw,say,locked});
    modal.querySelector('[data-tab=seat]').disabled=$('Names').disabled;
    tab('build');render();
    say('Drag to move. Shift-click to select more. Apply saves the draft to your room.');
    if(startTab==='seat')tab('seat');
    DialogManager.synchronize();
  }
  function close(){
    if(!modal)return;
    modal.remove();modal=seating=baseline=lastTap=null;draft=origin=history=future=selection=gesture=armed=conflicts=null;
    DialogManager.synchronize();
  }
  function tab(name){
    finishWalls();
    if(name==='seat' && (!studioAccess('seating')||!studioAccess('setup')))return;
    const wasSeating=seating.active();
    seating.reset();
    mode='move';armed=null;
    for(const node of modal.querySelectorAll('[data-tab]')){
      node.setAttribute('aria-pressed',String(node.dataset.tab===name));
      $(node.dataset.tab).hidden=node.dataset.tab!==name;
    }
    $('build').parentElement.scrollTop=0;
    if(name==='seat'||wasSeating){
      selection.clear();
      modal.classList.toggle('rs-seating',name==='seat');
      if(name==='seat'){
        $('Names').checked=true;
        say('Drag a student to a desk or tap a name and a desk. Tap two occupied desks to swap.');
      }else say('Select furniture to move or edit.');
      render();
    }
  }
  function draw(){
    const focus=seating.active()?new Set([seating.current()?.id]):selection;
    StudioDrawing.draw($('Floor'),draft,focus,conflicts,$('Names').checked && studioAccess('setup') && studioAccess('seating'));
  }
  function render(){
    conflicts=M.conflicts(draft.objects);
    const chosen=selected(),seats=desks(),count=chosen.filter(o=>o.type==='seat').length;
    $('Count').textContent=seats.length+' desks · '+(seating.active()?seats.filter(o=>!o.assignedStudentId).length+' open':chosen.length+' selected');
    $('Selection').textContent=chosen.length+' selected';
    $('Conflicts').textContent=conflicts.size?conflicts.size+' overlapping items':'';
    $('ZoneCount').textContent=count+' desks selected';
    $('Front').value=draft.canvas.frontSide;$('Snap').checked=draft.canvas.snap;
    $('Scale').textContent=(draft.physicalRoom.enabled?draft.physicalRoom.width+' × '+draft.physicalRoom.height+' '+draft.physicalRoom.unit+' · ':'')+Math.round(zoom*100)+'%';
    $('Floor').style.touchAction=zoom>1&&mode!=='box'?'pan-x pan-y':'none';
    $('Floor').style.width=zoom*100+'%';$('Floor').style.height=zoom*100+'%';
    $('Single').hidden=chosen.length!==1;
    if(chosen.length===1){
      const o=chosen[0],room=draft.physicalRoom;
      $('Label').value=o.label;$('Width').value=o.width;$('Height').value=o.height;$('Rotation').value=Math.round(o.rotation);
      $('Door').hidden=o.type!=='door';$('Hinge').value=o.doorHinge||'left';
      const [a,b,,d]=freeformObjectPolygon(o);
      const length=p=>Math.hypot((a.x-p.x)*room.width/draft.canvas.width,(a.y-p.y)*room.height/draft.canvas.height).toFixed(2);
      $('Measure').textContent=room.enabled?length(b)+' × '+length(d)+' '+room.unit:'Dimensions in canvas units';
    }
    $('ZoneList').innerHTML=draft.zones.map((zone,i)=>`<div><button type="button" data-zone="${i}" data-do="pickZone"><i style="background:${safeColor(zone.color,'#3080cc')}"></i>${escapeHtml(zone.name)} · ${seats.filter(s=>s.zoneIds.includes(zone.id)).length}</button>
      <div class="rs-two"><button type="button" data-zone="${i}" data-do="joinZone">Add desks</button><button type="button" data-zone="${i}" data-do="leaveZone">Remove desks</button></div></div>`).join('') || '<small>No zones yet</small>';
    for(const b of modal.querySelectorAll('[data-do]')){
      const a=b.dataset.do;
      if(['multi','box'].includes(a)) b.setAttribute('aria-pressed',String(mode===a));
      if(['delete','copy','turnLeft','turnRight','turn90','lock','unlock','clear','ungroup'].includes(a)) b.disabled=!chosen.length;
      if(a==='group'||a==='align')b.disabled=chosen.length<2;
      if(a==='undo')b.disabled=!history.length;
      if(a==='redo')b.disabled=!future.length;
      if(['zone','joinZone','leaveZone'].includes(a))b.disabled=!count||!studioAccess('setup');
    }
    seating.render();draw();
    $('Impact').hidden=!history.length;
    $('Impact').textContent=history.length?ClassroomState.impact(draft)+' · Undo available':'';

  }
  function restore(s){
    seating.reset();
    const {ids,...values}=s;Object.assign(draft,values);selection=new Set(ids);render();
  }
  function record(previous){
    history.push(previous);if(history.length>40)history.shift();future=[];render();
  }
  function change(action){
    const previous=snapshot();
    const error=action();
    if(typeof error==='string'){restore(previous);say(error);return;}
    record(previous);say('Draft updated. Apply room to keep your changes.');
  }
  function pickGroup(item){
    return M.expand(draft,[item],{infer:true});
  }
  function group(items,name){
    const id=uid('freeform-group');
    draft.groups.push({id,name,color:defaultGroupColor(draft.groups.length),locked:false});
    items.forEach(o=>o.groupId=id);
  }
  function add(kind,point){
    change(()=>{
      const qty=Math.round(clampNumber(Number($('Qty').value)||4,1,36));
      if(M.furniture(kind)){
        try {
          if((kind==='table'||kind==='round')&&qty>16)return 'Use up to 16 places per table.';
          const item=ClassroomEngine.add(draft,kind,point.x,point.y,qty,Number($('Angle').value));
          selection=new Set(ClassroomEngine.linked(draft,item).map(o=>o.id));
        } catch(error){return error.message;}
        return;
      }
      if(qty<2)return 'Choose at least two desks for an arrangement.';
      if(kind==='pod'&&qty>16)return 'Use up to 16 desks per table. Add another pod for a larger class.';
      const items=M.pattern(kind,qty,Number($('Gap').value));
      if(items.length>1) group(items,M.patterns[kind]);
      M.turn(items,Number($('Angle').value));
      if(!M.place(items,point,draft.canvas))return 'This set is too large. Reduce the desk count or spacing.';
      insert(items);
    });
  }
  function insert(items){
    let z=Math.max(0,...draft.objects.map(o=>o.zIndex));
    items.forEach(o=>o.zIndex=++z);
    draft.objects.push(...items);selection=new Set(items.map(o=>o.id));
  }
  function arrangePods(){
    const fixedTables=M.units(draft,{infer:true}).filter(items=>items.some(o=>o.type==='table'&&!o.id.startsWith('studio-pod-'))||items.some(o=>o.tableRef||locked(o)));
    const fixedIds=new Set(fixedTables.flat().map(o=>o.id));
    const seats=desks().filter(s=>!fixedIds.has(s.id));
    const size=Math.round(Number($('Qty').value));
    if(size<2||size>8)return 'Choose 2 to 8 desks per set for class pods.';
    if(seats.length<2)return 'Add or unlock at least two desks first.';
    const count=Math.ceil(seats.length/size);
    const {width,height,frontSide}=draft.canvas;
    const left=frontSide==='left'?240:60, top=frontSide==='top'?240:60;
    const w=width-left-(frontSide==='right'?240:60),h=height-top-(frontSide==='bottom'?240:60);
    // Only replace unmodified helper tables belonging to these desks.
    const oldGroups=new Set(seats.map(s=>s.groupId).filter(Boolean));
    const protectedGroups=new Set(desks().filter(locked).map(s=>s.groupId));
    draft.objects=draft.objects.filter(o=>!(oldGroups.has(o.groupId)&&o.type==='table'&&
      o.id.startsWith('studio-pod-')&&!locked(o)&&!o.comment&&o.label==='Table'&&
      !protectedGroups.has(o.groupId)));
    const sets=Array.from({length:count},(_,i)=>{
      const members=seats.slice(Math.round(i*seats.length/count),Math.round((i+1)*seats.length/count));
      const items=M.pattern('pod',members.length,Number($('Gap').value),members);
      items[0].id=uid('studio-pod');
      M.turn(items,Number($('Angle').value));
      return items;
    });
    const boxes=sets.map(M.bounds);
    const minW=Math.max(...boxes.map(b=>b.width)),minH=Math.max(...boxes.map(b=>b.height));
    let cols=0,best=-1;
    for(let c=1;c<=count;c++){
      const clearance=Math.min(w/c-minW,h/Math.ceil(count/c)-minH);
      if(clearance>best){best=clearance;cols=c;}
    }
    if(!cols)return 'These pods need more space. Try closer spacing or a different set size.';
    const rows=Math.ceil(count/cols);
    for(const [i,items] of sets.entries()){
      const row=Math.floor(i/cols),across=Math.min(cols,count-row*cols);
      const center={x:left+w*(i%cols+.5)/across,y:top+h*(row+.5)/rows};
      if(!M.place(items,center,draft.canvas))return 'Try another orientation or closer spacing.';
      group(items,'Table '+(i+1));draft.objects.push(items[0]);
    }
    selection.clear();
  }
  function modify(a,items){
    const {canvas}=draft;
    if(!items.length)return 'Select a desk or furnishing first.';
    if(a==='unlock'||a==='lock'){
      if(items.some(o=>o.assignedStudentId)&&!studioAccess('seating'))return 'Seating access is required.';
      const ids=new Set(items.map(o=>o.groupId));
      draft.groups.filter(g=>ids.has(g.id)).forEach(g=>g.locked=a==='lock');
      items.forEach(o=>{o.locked=a==='lock';if(o.type==='seat'&&o.assignedStudentId)o.manual=o.locked;});
      return;
    }
    if(a==='align'){
      const ids=new Set(items.map(o=>o.id));
      const sets=M.units(draft,{infer:true}).filter(group=>group.some(o=>ids.has(o.id)));
      if(sets.length<2)return 'Choose separate groups or furnishings to align.';
      if(sets.flat().some(o=>locked(o)||o.manual))return 'Unlock each selected group first.';
      const action=$('Align').value;
      if(action.startsWith('distribute')){
        if(sets.length<3)return 'Spacing requires at least three groups or furnishings.';
        const key=action.endsWith('horizontal')?'width':'height';
        if(M.bounds(sets.flat())[key]<sets.reduce((s,g)=>s+M.bounds(g)[key],0))return 'Move the end items farther apart to leave room for the others.';
      }
      if(!M.arrangeRoomUnits(draft,sets,action))return 'Selection would extend outside the room.';
      const after=M.conflicts(draft.objects);
      if([...after].some(id=>!conflicts.has(id)))return 'That alignment would overlap furniture. Move objects apart first.';
      return;
    }
    if(items.some(locked)&&a!=='copy')return 'Unlock the selection before changing it.';
    if(a==='delete'){
      if(items.some(o=>o.assignedStudentId || o.anchorGroupIds.length))return 'Unassign students and clear reservations before removing those desks.';
      draft.objects=draft.objects.filter(o=>!items.includes(o));selection.clear();return;
    }
    if(a==='copy'){
      const copies=items.map(o=>({...deepClone(o),id:uid('freeform-object'),assignedStudentId:null,cellKey:'',manual:false,locked:false,comment:'',anchorGroupIds:[],zoneIds:[],groupId:''}));
      const links=new Map(items.map((o,i)=>[o.id,copies[i].id]));
      const groupIds=new Map();
      for(const [i,o] of items.entries()){
        copies[i].tableRef=links.get(o.tableRef)||'';
        if(!o.groupId)continue;
        if(!groupIds.has(o.groupId)){group([copies[i]],'Copy');groupIds.set(o.groupId,copies[i].groupId);}
        else copies[i].groupId=groupIds.get(o.groupId);
      }
      const b=M.bounds(items);
      const offsets=[[b.width+30,0],[0,b.height+30],[-b.width-30,0],[0,-b.height-30],[40,40]];
      for (const [dx,dy] of offsets){
        M.place(copies,{x:b.x+dx,y:b.y+dy},canvas);
        if(!copies.some(c=>draft.objects.some(o=>freeformRectOverlaps(o,c,{padding:0}))))break;
      }
      insert(copies);return;
    }
    if(a==='group')return group(items,'Furniture '+(draft.groups.length+1));
    if(a==='ungroup'){items.forEach(o=>o.groupId='');return;}
    if(a==='resize'){
      const o=items[0];
      const width=Number($('Width').value),height=Number($('Height').value),rotation=Number($('Rotation').value);
      if(width<(o.type==='seat'?160:28)||height<(o.type==='seat'?100:24)||Math.max(width,height)>2000||Math.abs(rotation)>360)
        return 'Check the dimensions. Desks need at least 160 × 100 units. Maximum size is 2000 per side.';
      if(o.type==='door')o.doorHinge=$('Hinge').value;
      Object.assign(o,{width,height,rotation,label:$('Label').value.trim()});
    } else if(a==='reflow'){
      if(items.length<2||items.some(o=>o.type!=='seat'))return 'Select at least two desks without other furniture.';
      const target=M.bounds(items);
      const prior=new Set(items.map(o=>o.groupId).filter(Boolean));
      items.forEach(o=>o.groupId='');
      draft.objects=draft.objects.filter(o=>!(o.type==='table' && o.id.startsWith('studio-pod-') &&
        prior.has(o.groupId) && !locked(o) && !o.comment && o.label==='Table' && !desks().some(s=>s.groupId===o.groupId)));
      M.pattern($('Arrange').value,items.length,Number($('Gap').value),items);
      M.turn(items,Number($('Angle').value));
      if(!M.place(items,target,canvas))return 'That arrangement will not fit. Try fewer desks or closer spacing.';
    } else M.turn(items,{turnLeft:-15,turnRight:15,turn90:90}[a]);
    if(!M.constrain(items,canvas))return 'The selection would extend outside the room.';
  }
  function zoneAction(a,i){
    let zone=draft.zones[i];
    if(a==='pickZone'){
      selection=new Set(desks().filter(o=>o.zoneIds.includes(zone.id)).map(o=>o.id));render();return;
    }
    if(!studioAccess('setup'))return;
    change(()=>{
      if(a==='zone'){
        const name=$('ZoneName').value.trim();
        if(!name || draft.zones.some(z=>z.name.toLowerCase()===name.toLowerCase()))return 'Choose a unique zone name.';
        zone=normalizeZoneRecord({name,color:$('Color').value});
        draft.zones.push(zone);$('ZoneName').value='';
      }
      for(const o of selected().filter(o=>o.type==='seat')){
        o.zoneIds=o.zoneIds.filter(id=>id!==zone.id);
        if(a!=='leaveZone')o.zoneIds.push(zone.id);
      }
    });
  }
  function markKit(){
    for(const b of modal.querySelectorAll('[data-kit]'))b.setAttribute('aria-pressed',String(armed===b.dataset.kit));
  }
  function finishWalls(){
    if(mode==='walls')mode='move';
    wallStart=null;
    $('Floor').querySelector('[data-corner]')?.remove();
    const b=modal.querySelector('[data-do=walls]');
    b.setAttribute('aria-pressed','false');b.textContent='Draw wall segments';
  }
  function corner(p){
    const {canvas}=draft;
    if(canvas.snap){
      p.x=Math.round(p.x/canvas.gridSize)*canvas.gridSize;
      p.y=Math.round(p.y/canvas.gridSize)*canvas.gridSize;
    }
    const drawPoint=()=>{$('Floor').insertAdjacentHTML('beforeend',`<circle data-corner="" cx="${p.x}" cy="${p.y}" r="12" fill="#1266ba" stroke="white" stroke-width="4"/>`);wallStart=p;};
    if(!wallStart){drawPoint();say('Tap the next corner of this wall.');return;}
    const dx=p.x-wallStart.x,dy=p.y-wallStart.y,len=Math.hypot(dx,dy);
    if(len<28)return say('Choose a longer wall segment.');
    const pieces=[],n=Math.ceil(len/2000),axis=len/n;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,x=wallStart.x+dx*t,y=wallStart.y+dy*t;
      const o=M.make('wall',x,y,Math.atan2(dy,dx)*180/Math.PI);
      Object.assign(o,{width:axis,height:24,x:x-axis/2,y:y-12});
      const box=M.bounds([o]);
      if(o.x<0||o.y<0||o.x>10000||o.y>10000||box.left<0||box.top<0||box.right>canvas.width||box.bottom>canvas.height)
        return say('Leave space inside the room edge. Use shorter segments near an edge.');
      pieces.push(o);
    }
    change(()=>insert(pieces));drawPoint();say('Tap another corner or finish walls. Review overlapping items before applying.');
  }
  function click(e){
    const b=e.target.closest('button');if(!b)return;
    if(mode==='walls'&&b.dataset.do!=='walls')finishWalls();
    if(b.dataset.kit){if(e.detail)return;armed=b.dataset.kit;markKit();say('Tap the floor to place this item.');return;}
    armed=null;
    if(b.dataset.tab)return tab(b.dataset.tab);
    markKit();
    const a=b.dataset.do;
    if(a==='cancel'){if(!history.length || confirm('Discard the room draft?'))close();return;}
    if(a==='pods')return change(arrangePods);
    if(a==='walls'){
      if(mode==='walls'){finishWalls();say('Wall drawing finished.');return;}
      b.textContent='Finish walls';b.setAttribute('aria-pressed','true');
      mode='walls';say('Tap the first corner inside the room.');return;
    }
    if(a==='pathways'){
      if(!draft.physicalRoom.enabled)return say('Enable Room measurements before opening this draft.');
      return RoomClearance.open(draft);
    }
    if(a==='apply')return apply();
    if(a==='undo'||a==='redo'){
      const from=a==='undo'?history:future;
      if(from.length){(a==='undo'?future:history).push(snapshot());restore(from.pop());say('Draft restored.');}
      return;
    }
    if(a==='podZones'&&studioAccess('setup'))return change(()=>{
      const tables=new Set(draft.objects.filter(o=>o.type==='table'&&o.groupId).map(o=>o.groupId));
      const seats=desks();
      let added=0;
      for(const id of tables){
        const members=seats.filter(o=>o.groupId===id);
        if(!members.length || draft.zones.some(z=>seats.every(o=>o.zoneIds.includes(z.id)===(o.groupId===id))))continue;
        let n=1;
        while(draft.zones.some(z=>z.name.toLowerCase()==='table '+n))n++;
        const zone=normalizeZoneRecord({name:'Table '+n},draft.zones.length);
        draft.zones.push(zone);
        members.forEach(o=>o.zoneIds.push(zone.id));
        added++;
      }
      if(!added)return 'No new table groups. Arrange class in table pods first, or group desks with a table.';
    });
    if(a==='zone'||a?.endsWith('Zone'))return zoneAction(a,Number(b.dataset.zone));
    if(a==='clear'){selection.clear();mode='move';say('Drag furniture into the room or select a desk to edit.');}
    else if(a==='multi'||a==='box'){mode=mode===a?'move':a;say(mode==='box'?'Drag around the items you want to select.':'Tap a piece to select it.');}
    else if(a==='all'){selection=new Set(desks().filter(o=>!locked(o)).map(o=>o.id));tab('edit');}
    else if(['fit','in','out'].includes(a))zoom=a==='fit'?1:clampNumber(zoom+(a==='in'?.5:-.5),1,4);
    else if(a)return change(()=>modify(a,selected()));
    render();
  }
  function point(e){
    return new DOMPoint(e.clientX,e.clientY).matrixTransform($('Floor').getScreenCTM().inverse());
  }
  function inside(e){
    const r=$('Scroll').getBoundingClientRect(),p=point(e);
    return e.clientX>=r.left && e.clientX<r.right && e.clientY>=r.top && e.clientY<r.bottom &&
      p.x>=0 && p.x<=draft.canvas.width && p.y>=0 && p.y<=draft.canvas.height;
  }
  function start(e){
    if(gesture || e.button!==0)return;
    const kit=e.target.closest('[data-kit]'),floor=e.target.closest('#rsFloor');
    if(!kit&&!floor)return;
    const g={pointer:e.pointerId,at:point(e),x:e.clientX,y:e.clientY,kit:kit?.dataset.kit};
    if(kit){
      if(mode==='walls')finishWalls();
      gesture=g;kit.setPointerCapture(e.pointerId);return;
    }
    if(mode==='walls'){if(inside(e))corner(g.at);return;}
    if(armed){
      if(inside(e)){add(armed,g.at);armed=null;markKit();}
      else say('Tap inside the room walls to place your selection.');
      return;
    }
    const piece=e.target.closest('[data-piece]');
    if(seating.active()){
      if(piece)seating.place(draft.objects[piece.dataset.piece]);
      return;
    }
    if(!piece && zoom>1 && mode!=='box')return;
    floor.focus({preventScroll:true});floor.setPointerCapture(e.pointerId);
    if(mode==='box'||(!piece && e.shiftKey)){
      g.box=true;g.additive=e.shiftKey;gesture=g;return;
    }
    if(!piece){selection.clear();render();return;}
    const o=draft.objects[piece.dataset.piece];
    const single=e.altKey || (lastTap?.id===o.id && e.timeStamp-lastTap.time<350 && mode==='move'&&!e.shiftKey);
    lastTap={id:o.id,time:e.timeStamp};
    const items=single?M.expand(draft,[o],{tablesOnly:true,infer:true}):pickGroup(o);
    if(mode==='multi'||e.shiftKey){
      const remove=selection.has(o.id);
      items.forEach(i=>remove?selection.delete(i.id):selection.add(i.id));
      render();return;
    }
    if(!selection.has(o.id)||single)selection=new Set(items.map(i=>i.id));
    if(single)tab('edit');
    render();
    if(selected().some(locked)){say('Selection locked. Open Edit to unlock.');return;}
    selection=new Set(selected().map(o=>o.id));g.previous=snapshot();gesture=g;
  }
  function drag(e){
    const g=gesture;if(!g||g.pointer!==e.pointerId)return;
    if(!g.moved && Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return;
    g.moved=true;
    const p=point(e);
    if(g.kit){
      if(!g.ghost){
        g.ghost=document.createElement('div');g.ghost.className='rs-ghost';
        g.ghost.innerHTML=StudioDrawing.icon(g.kit);modal.append(g.ghost);
      }
      g.ghost.style.transform='translate('+(e.clientX-38)+'px,'+(e.clientY-32)+'px)';
      return;
    }
    if(g.box){
      $('Floor').querySelector('.rs-marquee')?.remove();
      $('Floor').insertAdjacentHTML('beforeend',`<rect class="rs-marquee" x="${Math.min(p.x,g.at.x)}" y="${Math.min(p.y,g.at.y)}" width="${Math.abs(p.x-g.at.x)}" height="${Math.abs(p.y-g.at.y)}" fill="#407df529" stroke="#2860c9" stroke-width="4"/>`);
      return;
    }
    const snap=value=>draft.canvas.snap?Math.round(value/draft.canvas.gridSize)*draft.canvas.gridSize:value;
    draft.objects.forEach((o,i)=>{
      if(selection.has(o.id)){o.x=g.previous.objects[i].x;o.y=g.previous.objects[i].y;}
    });
    const items=selected();
    M.move(items,snap(p.x-g.at.x),snap(p.y-g.at.y));
    if($('Guides').checked){
      const b=M.bounds(items),canvas=draft.canvas;
      const x=[b.left,b.x,b.right],y=[b.top,b.y,b.bottom];
      const threshold=7*canvas.width/Math.max(1,$('Floor').getBoundingClientRect().width);
      const best={};
      const match=(axis,source,target)=>{
        for(const a of source)for(const value of target){
          const delta=value-a;
          if(Math.abs(delta)<Math.abs(best[axis]?.delta??threshold))best[axis]={delta,value};
        }
      };
      for(const other of draft.objects){
        if(selection.has(other.id))continue;
        const q=M.bounds([other]);
        match('x',x,[q.left,q.x,q.right]);match('y',y,[q.top,q.y,q.bottom]);
      }
      M.move(items,best.x?.delta||0,best.y?.delta||0);
      $('Floor').querySelectorAll('[data-guide-line]').forEach(n=>n.remove());
      for(const [axis,{value}] of Object.entries(best)){
        const path=axis==='x'?'M'+value+' 0V'+canvas.height:'M0 '+value+'H'+canvas.width;
        $('Floor').insertAdjacentHTML('beforeend','<path data-guide-line="" d="'+path+'" stroke="#1362c9" stroke-width="4" pointer-events="none"/>');
      }
      const unit=draft.physicalRoom;
      if(unit.enabled){
        const pos=M.bounds(items);
        say('Left '+(pos.left*unit.width/canvas.width).toFixed(2)+' · Top '+(pos.top*unit.height/canvas.height).toFixed(2)+' '+unit.unit);
      }
    }
    g.valid=M.constrain(items,draft.canvas);
    const dx=items[0].x-g.previous.objects[draft.objects.indexOf(items[0])].x;
    const dy=items[0].y-g.previous.objects[draft.objects.indexOf(items[0])].y;
    for(const node of $('Floor').querySelectorAll('[data-piece]')){
      if(!selection.has(draft.objects[node.dataset.piece].id))continue;
      node.dataset.origin ||= node.getAttribute('transform');
      node.setAttribute('transform',`translate(${dx} ${dy}) `+node.dataset.origin);
    }
  }
  function end(e){
    const g=gesture;if(!g||g.pointer!==e.pointerId)return;
    gesture=null;g.ghost?.remove();
    if(g.kit){
      if(g.moved && inside(e)){add(g.kit,point(e));armed=null;markKit();}
      else if(!g.moved){armed=g.kit;markKit();say('Tap the floor to place this item.');}
      return;
    }
    if(g.box){
      const p=point(e);
      if(!g.additive)selection.clear();
      for(const o of draft.objects){
        const c=M.center(o);
        if(o.type!=='empty' && (p.x-c.x)*(g.at.x-c.x)<=0 && (p.y-c.y)*(g.at.y-c.y)<=0)selection.add(o.id);
      }
      mode='move';render();say('Drag the selection or use Edit to change it.');
    }else if(g.moved){
      if(g.valid)record(g.previous);else restore(g.previous);
    }
  }
  function abort(){const g=gesture;gesture=null;g?.ghost?.remove();if(g?.previous)restore(g.previous);else render();}
  function key(e){
    if(e.target.closest('input,select,textarea'))return;
    if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
      e.preventDefault();e.stopPropagation();
      const undo=e.key.toLowerCase()==='z'&&!e.shiftKey;
      modal.querySelector(undo?'[data-do="undo"]':'[data-do="redo"]').click();return;
    }
    const vector={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
    if(seating.active()||!vector||e.target!==$('Floor'))return;
    e.preventDefault();e.stopPropagation();
    const items=selected();if(!items.length||items.some(locked))return;
    change(()=>{
      const step=e.shiftKey?1:draft.canvas.gridSize;
      M.move(items,vector[0]*step,vector[1]*step);
      if(!M.constrain(items,draft.canvas))return 'Outside the room.';
    });
  }
  function apply(){
    if(!studioAccess('room') || origin!==signature())return say('The class or access changed. Cancel and reopen this draft.');
    if(!studioAccess('seating') && desks().some(o=>o.assignedStudentId&&baseline.get(o.id)?.manual!==o.manual))return say('Seating permissions changed. Reopen the room.');
    if(!studioAccess('setup') && (JSON.stringify(draft.zones)!==JSON.stringify(state.zones) ||
      desks().some(o=>JSON.stringify(o.zoneIds)!==JSON.stringify((state.freeformLayout?.objects?.find(s=>s.id===o.id)||state.cells[o.cellKey])?.zoneIds||[]))))return say('Setup access changed. Reopen the room.');
    if(gesture)return;
    if(desks().length>900)return say('The planner supports a maximum of 900 linked desks.');
    const ids=desks().map(o=>o.assignedStudentId).filter(Boolean);
    if(ids.length!==new Set(ids).size)return say('An assignment appears twice. Check the original chart first.');
    const assignmentsChanged=desks().some(o=>(baseline.get(o.id)?.id||null)!==o.assignedStudentId);
    if(assignmentsChanged||Array.from(baseline.values()).some(o=>o.id&&!ids.includes(o.id))){
      if(!studioAccess('setup')||!studioAccess('seating'))return say('Seating permissions changed. Reopen the room.');
      const messages=seats=>evaluateCurrentRuleViolations({includeUnseated:false,seats}).map(f=>f.severity+':'+f.message);
      const warning=buildCollisionWarning(messages(currentRuleSeatDescriptors()),messages(ModernizationSuite.buildGeneratorSeats(draft)),'Applying the draft');
      if(warning&&!confirm(warning))return;
    }
    if(conflicts.size && !confirm('Some items overlap. Apply this layout with overlaps?'))return;
    const next=normalizeFreeformLayout({...state.freeformLayout,initialized:true,canvas:draft.canvas,objects:draft.objects,
      groups:draft.groups.filter(g=>draft.objects.some(o=>o.groupId===g.id))});
    const linked=desks().map(o=>o.cellKey).filter(Boolean);
    const keys=new Set(linked);
    if(keys.size!==linked.length)return say('Two desks share a seat reference. Check the desks before applying.');
    next.omittedGridKeys=[...new Set([...next.omittedGridKeys,...Array.from(baseline.values(),s=>s.key)])].filter(key=>key&&!keys.has(key));
    const firstDesign=state.freeformLayout.pendingLayout || !state.freeformLayout.initialized;
    next.pendingLayout=false;
    if(firstDesign)next.canvas.roomArt=true;
    const destination=seating.active()?'seating':'room';
    try{ClassroomState.validateRoom(next,true,{allowUnlock:true});}catch(error){return say(error.message);}
    pushUndoSnapshot('Before applying room draft');
    ClassroomTeam.record(next,'Apply room draft');
    state.layoutMode='freeform';state.freeformLayout=next;state.zones=draft.zones;
    for(const o of next.objects){
      const cell=state.cells[o.cellKey];
      if(o.type==='seat'&&cell?.type==='seat'){
        cell.zoneIds=[...o.zoneIds];
        cell.assignedStudentId=o.assignedStudentId;
        cell.manual=o.manual;
      }
    }
    uiState.designMode=false;
    resetFreeformGeometryCache();
    window.ActivityLayoutsV701.saveActive({persist:false});
    close();
    ProductExperience.setWorkflow(destination);
    ClassPeriods.publish();
    commitFreeformLayoutChange('room-studio',{fullRender:true});
    const classId=state.activeClassId;
    if(firstDesign)requestAnimationFrame(()=>{
      const wrap=freeformScroller();
      if(classId!==state.activeClassId||uiState.pageLocked||state.layoutMode!=='freeform'||!wrap?.clientWidth||!wrap.clientHeight)return;
      const canvas=state.freeformLayout.canvas;
      const fit=Math.min((wrap.clientWidth-44)/canvas.width,(wrap.clientHeight-44)/canvas.height,1);
      setSeatViewZoom(Math.floor(100*fit));
      wrap.scrollTo(0,0);
    });
    setLiveStatusMessage('Room applied. Review your seating plan before sharing.');
  }
  return {open,close};
})();
