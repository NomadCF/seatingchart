  const current=()=>room.objects.filter(o=>selected.has(o.id));
  function select(o,extend=false){
    if(!extend)selected.clear();
    if(o){
      const linked=E.linked(room,o),drop=extend&&selected.has(o.id);
      for(const item of linked)drop?selected.delete(item.id):selected.add(item.id);
      inspected=drop?'':E.unit(room,o).id;
    }
    if(!o||!inspected)inspected=selected.size?E.unit(room,current()[0]).id:'';
    armed='';
  }
  function locked(items){
    if(items.some(o=>E.fixed(room,o)))throw Error('Unlock this selection before editing it.');
  }
  function adjust(items){
    if(items.length&&!StudioModel.constrain(items,room.canvas))throw Error('This selection needs a larger room or smaller dimensions.');
  }
  function saveEdit(label,geometry=true){
    guard();E.commit(room,label,geometry);start=false;render();
  }
  function designItem(edit){
    guard();
    const item=edit?get(inspected):null;
    if(item)locked(current());
    ItemDesigner.open({item,guard,updateArtwork:(source,design)=>{
      const copy=E.fresh(),matches=copy.objects.filter(o=>o.designId===source);
      if(!matches.length)throw Error('No linked items in this room.');
      for(const o of matches){
        locked(E.linked(copy,o));
        if((o.type==='table'&&o.shape==='round'?'round':o.type)!==design.kind)throw Error('Keep the same behavior when updating linked items.');
        o.art=deepClone(design.art);
      }
      E.commit(copy,'Update linked artwork',true);room=E.fresh();
    },refresh:type=>{
      select(null);armed=type;render();if(type)notify('Tap the floor to place your item.');
    },apply:(draft,label)=>{
      const copy=E.fresh(),o=copy.objects.find(v=>v.id===item.id);
      if(!o)throw Error('The item changed. Reopen the designer.');
      locked(E.linked(copy,o));
      E.resizeAround(o,draft.width,draft.height);o.label=label;o.art=draft.art;Object.assign(o,ItemDesigner.furnitureData(draft));delete o.designId;
      if(o.type==='table')E.table(copy,o,draft.capacity);
      if(!StudioModel.constrain(E.linked(copy,o),copy.canvas))throw Error('Choose a smaller size or enlarge the room.');
      E.commit(copy,'Customize room item',true);room=E.fresh();select(get(o.id));render();
    }});
  }
  function placeObject(type,point){
    guard();
    const o=E.add(room,type,point.x,point.y);
    select(o);saveEdit('Place '+StudioModel.furniture(type)[0]);
  }
  function updateObject(){
    const o=get(inspected),items=current();locked(items);
    const seat=o.type==='seat';
    const w=Number($('W').value),h=Number($('H').value);
    if(![w,h].every(Number.isInteger)||w<(seat?160:28)||h<(seat?100:24)||Math.max(w,h)>2000)throw Error('Choose dimensions from '+(seat?'160 × 100':'28 × 24')+' to 2000 × 2000.');
    o.label=$('Label').value.trim();
    const resized=w!==Math.round(o.width)||h!==Math.round(o.height);
    const angle=Number($('Degrees').value);
    if(!Number.isFinite(angle))throw Error('Enter a rotation in degrees.');
    const delta=angle===Math.round(o.rotation)?0:angle-o.rotation;
    if(delta)StudioModel.turn(items,delta);
    if(resized)E.resizeAround(o,w,h);
    if(seat||o.type==='table'){o.surface=$('Height').value;o.accessible=$('ADA').checked;}
    if(o.type==='table'){
      if(o.shape!==$('Shape').value&&$('Shape').value==='round')E.resizeAround(o,Math.min(w,h),Math.min(w,h));
      const n=Number($('Capacity').value);
      if(resized||o.shape!==$('Shape').value||n!==E.chairs(room,o).length){
        o.shape=$('Shape').value;E.table(room,o,n);
      }else for(const chair of E.chairs(room,o)){chair.surface=o.surface;chair.accessible=o.accessible||!!o.chairPlan?.[E.chairs(room,o).indexOf(chair)]?.accessible;}
      select(o);
    }
    adjust(current());saveEdit('Edit room item');notify('Changes applied.');
  }
  function attachItems(table,items){
    locked([...E.linked(room,table),...items]);
    if(!items.length||items.some(a=>a.type==='seat'||a.type==='table'||a.tableRef&&a.tableRef!==table.id))throw Error('Choose furniture that is not already attached to another table.');
    if(!table.groupId){
      table.groupId=uid('table');
      room.groups.push({id:table.groupId,name:E.title(table),locked:false,color:'#3071a9'});
    }
    for(const item of items){item.tableRef=table.id;item.groupId=table.groupId;}
    multi=false;select(table);saveEdit('Attach furniture to table');dismiss();
    notify('Attached. Move or rotate the table to move the set.');
  }
  function attachmentPicker(){
    const t=get(inspected),c=E.center(t);
    const candidates=room.objects.filter(a=>!['empty','seat','table'].includes(a.type)&&!a.tableRef&&!a.groupId&&!E.fixed(room,a));
    const distance=a=>Math.hypot(E.center(a).x-c.x,E.center(a).y-c.y);
    candidates.sort((a,b)=>distance(a)-distance(b));
    if(!candidates.length)return notify('Place another item in the room first, then attach it to this table.');
    modal('Attach to '+esc(E.title(t)),`<p>Choose an item already in the room. The closest items are listed first.</p>
      <label>Item<select id="cpLink">${candidates.map(a=>option(room.objects.indexOf(a),E.title(a)+' · '+Math.round(E.center(a).x)+', '+Math.round(E.center(a).y))).join('')}</select></label>
      <div id="cpLinkMap"></div>${btn('confirmLink','Attach item','check','primary')}`);
    $('Link').onchange=()=>$('LinkMap').innerHTML=F.plan(room,{prefix:'attach',selected:new Set([t.id,room.objects[Number($('Link').value)].id]),names:false});
    $('Link').onchange();
  }
  function duplicate(){
    const items=current(),ids=new Map(),groups=new Map(),copies=[];
    if(!items.length)return;
    for(const o of items)ids.set(o.id,uid('room'));
    for(const o of items){
      if(o.groupId&&!groups.has(o.groupId)){
        const g={id:uid('table'),name:'Copy',locked:false,color:'#4188bf'};
        room.groups.push(g);groups.set(o.groupId,g.id);
      }
      const c={...deepClone(o),id:ids.get(o.id),assignedStudentId:null,manual:false,locked:false,cellKey:'',zoneIds:[],anchorGroupIds:[],comment:'',
        tableRef:ids.get(o.tableRef)||'',groupId:groups.get(o.groupId)||'',zIndex:room.objects.length+1};
      if(o.type==='table'){
        let j=1;while(room.objects.some(t=>t.label==='Table '+j))j++;
        c.label='Table '+j;
      }
      copies.push(c);room.objects.push(c);
    }
    const b=StudioModel.bounds(copies);
    const delta=[[b.width+35,0],[0,b.height+35],[-b.width-35,0],[0,-b.height-35]].find(([x,y])=>
      b.left+x>=0&&b.right+x<=room.canvas.width&&b.top+y>=0&&b.bottom+y<=room.canvas.height)||[60,60];
    if(!StudioModel.freePosition(copies,room,{exclude:new Set(copies.map(c=>c.id))}))StudioModel.move(copies,...delta);
    adjust(copies);
    selected=new Set(ids.values());inspected=ids.get(inspected)||copies[0].id;saveEdit('Duplicate furniture');
  }
