// Support ordinary free text and exact grade filters such as "grade: 5" and "grade 05".
function rosterMatcher(query) {
  const normalize = value => String(value ?? '').toLowerCase().trim().replace(/^0+(?=\d)/,'');
  const grades = [];
  const words = query.toLowerCase().replace(/\bgrade(?:\s*:\s*|\s+)([\w-]+)/g, (_,grade) => {
    grades.push(normalize(grade));
    return ' ';
  }).trim().split(/\s+/);
  return (student, extra = '') => {
    if (!student || (grades.length && !grades.includes(normalize(student.grade)))) return false;
    const text = [student.firstName, student.lastName, student.nickName, student.grade, student.schoolId||student.id, extra].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  };
}

const StudioModel = (() => {
  const catalog={
    seat:['Student desk',188,130],table:['Table',460,218],round:['Round table',335,335],
    teacher:['Teacher desk',340,172],teacherArea:['Teacher space',570,298],board:['Whiteboard',680,62],
    wall:['Wall',420,42],door:['Door',184,184],window:['Window',335,35],
    walkway:['Aisle',164,780],ada:['Access area',260,245],blocked:['No seating',240,190],
    carpet:['Carpet',460,345],plant:['Plant',138,138],light:['Light',220,50],
    shelf:['Bookcase',355,90],cabinet:['Cabinet',238,98],sink:['Sink',182,112],
    station:['Activity station',294,202],lab:['Lab bench',440,160],projector:['Projector',113,93],
    cushion:['Floor cushion',116,116],sofa:['Sofa',390,165]
  };
  const paletteGroups={seating:['seat','table','round','teacher','teacherArea','board'],structure:['wall','door','window','walkway','ada','blocked'],furniture:['carpet','plant','light','shelf','sofa','cushion','cabinet','sink','station','lab','projector']};
  function furnitureGroups(){
    const groups=[
      ['Classroom',paletteGroups.seating],['Walls & access',paletteGroups.structure],
      ['Furniture & lighting',paletteGroups.furniture]
    ];
    if(state.customObjects?.length)groups.push(['Custom items',state.customObjects.map(item=>item.type)]);
    return groups;
  }
  function furniture(kind){
    if(Object.hasOwn(catalog,kind))return catalog[kind];
    const custom=customObjectForType(kind);
    return custom?[custom.label,custom.design?.width||180,custom.design?.height||112]:null;
  }
  const patterns = {row:'Row',pairs:'Pairs',pod:'Table pod',arc:'Horseshoe',circle:'Circle',banks:'Split rows'};
  const center = roomObjectCenter;
  function bounds(items) {
    const boxes = items.map(freeformObjectBounds);
    const left = Math.min(...boxes.map(b=>b.x)), top = Math.min(...boxes.map(b=>b.y));
    const right = Math.max(...boxes.map(b=>b.x+b.width)), bottom = Math.max(...boxes.map(b=>b.y+b.height));
    return {left,top,right,bottom,width:right-left,height:bottom-top,x:(left+right)/2,y:(top+bottom)/2};
  }
  // Keep the physical links separate from roster memberships. Explicit chair links
  // survive "ungroup" and also join a table to a group of attached furnishings.
  function units(layout, {infer=false}={}) {
    const items=layout.objects||[],roots=new Map(items.map(o=>[o.id,o.id]));
    const groups=new Map(),byId=new Map(items.map(o=>[o.id,o]));
    function root(id){
      let r=id;
      while(roots.get(r)!==r)r=roots.get(r);
      while(r!==id){const next=roots.get(id);roots.set(id,r);id=next;}
      return r;
    }
    const join=(a,b)=>roots.set(root(a),root(b));
    for(const o of items){
      if(o.groupId){
        if(groups.has(o.groupId))join(o.id,groups.get(o.groupId));
        else groups.set(o.groupId,o.id);
      }
      if(o.tableRef&&byId.get(o.tableRef)?.type==='table')join(o.id,o.tableRef);
    }
    // The older Freeform view also shows ungrouped chairs around inferred tables.
    if(infer&&items.some(o=>o.type==='table'&&!o.groupId&&!o.capacity)){
      for(const pod of window.GroupedSeatingVisualsV681?.associationsForLayout(layout)||[]){
        const t=pod.tables[0];
        if(pod.source!=='inferred-table'||!t||t.capacity||t.groupId)continue;
        for(const s of pod.seats)if(!s.groupId&&!s.tableRef)join(s.id,t.id);
      }
    }
    const sets=new Map();
    for(const o of items){
      const id=root(o.id);
      if(!sets.has(id))sets.set(id,[]);
      sets.get(id).push(o);
    }
    return [...sets.values()];
  }
  function expand(layout,items,{tablesOnly=false,infer=false}={}){
    const ids=new Set(items.map(o=>o.id));
    for(const group of units(layout,{infer})){
      if(group.some(o=>ids.has(o.id))&&(!tablesOnly||group.some(o=>o.type==='table')))
        for(const o of group)ids.add(o.id);
    }
    return layout.objects.filter(o=>ids.has(o.id));
  }
  function locked(layout,items){
    return items.some(o=>o.locked||(layout.groups||[]).some(g=>g.id===o.groupId&&g.locked));
  }
  // The tabletop is the pivot even with an odd number of chairs or an off-centre
  // accessory. One shared pivot also preserves spacing in a multi-table selection.
  function pivot(items){
    const tables=items.filter(o=>o.type==='table');
    if(!tables.length)return bounds(items);
    const points=tables.map(center);
    return {x:points.reduce((s,p)=>s+p.x,0)/points.length,y:points.reduce((s,p)=>s+p.y,0)/points.length};
  }
  function projected(items,degrees,canvas){
    const next=items.map(o=>({...o}));
    turn(next,degrees);
    if(!constrain(next,canvas))return null;
    return new Map(next.map(o=>[o.id,{x:o.x,y:o.y,rotation:o.rotation}]));
  }
  // Find a space for a whole selection, never for individual chairs.
  function freePosition(items,layout,{clearance=24,exclude=new Set(),preferCurrent=false}={}){
    const box=bounds(items),canvas=layout.canvas;
    const outside=layout.objects.filter(o=>!exclude.has(o.id)&&!['carpet','teacherArea','light','empty'].includes(o.type));
    const candidates=[[box.width+clearance,0],[0,box.height+clearance],[-box.width-clearance,0],[0,-box.height-clearance]];
    if(preferCurrent)candidates.unshift([0,0]);
    const step=Math.max(24,Math.min(box.width,box.height)/3);
    for(let y=8;y+box.height<=canvas.height;y+=step)
      for(let x=8;x+box.width<=canvas.width;x+=step)candidates.push([x-box.left,y-box.top]);
    const obstacles=outside.map(o=>({o,...freeformObjectBounds(o)}));
    for(const [dx,dy] of candidates){
      if(box.left+dx<0||box.top+dy<0||box.right+dx>canvas.width||box.bottom+dy>canvas.height)continue;
      if(items.some(o=>o.x+dx<0||o.y+dy<0||o.x+dx>10000||o.y+dy>10000))continue;
      const close=obstacles.filter(b=>b.x+b.width>box.left+dx&&b.x<box.right+dx&&b.y+b.height>box.top+dy&&b.y<box.bottom+dy);
      if(items.some(o=>close.some(b=>freeformRectOverlaps({...o,x:o.x+dx,y:o.y+dy},b.o,{padding:0}))))continue;
      move(items,dx,dy);return true;
    }
    return false;
  }

  function turn(items,degrees,origin=pivot(items)) {
    const angle = degrees * Math.PI/180;
    for (const item of items) {
      const point = center(item), x = point.x-origin.x, y = point.y-origin.y;
      item.x = origin.x + x*Math.cos(angle)-y*Math.sin(angle)-item.width/2;
      item.y = origin.y + x*Math.sin(angle)+y*Math.cos(angle)-item.height/2;
      item.rotation = (item.rotation+degrees)%360;
    }
  }
  function move(items,dx,dy) {
    for (const item of items) { item.x+=dx; item.y+=dy; }
  }
  function constrain(items,canvas) {
    const box = bounds(items);
    if (box.width > canvas.width+.01 || box.height > canvas.height+.01) return false;
    const minX=-Math.min(box.left,...items.map(o=>o.x)),minY=-Math.min(box.top,...items.map(o=>o.y));
    const maxX=Math.min(canvas.width-box.right,...items.map(o=>10000-o.x));
    const maxY=Math.min(canvas.height-box.bottom,...items.map(o=>10000-o.y));
    if(minX>maxX+.001||minY>maxY+.001)return false;
    move(items,Math.max(minX,Math.min(0,maxX)),Math.max(minY,Math.min(0,maxY)));
    return true;
  }
  function make(kind,x,y,rotation=0){
    const custom=isCustomCellType(kind)&&customObjectForType(kind);
    if(custom?.design){
      const spec=ItemDesigner.recipe(custom.design);
      const piece=make(spec.kind,x,y,rotation);
      return Object.assign(piece,{...ItemDesigner.furnitureData(spec),designId:custom.type,label:custom.label,art:spec.art,width:spec.width,height:spec.height,
        x:x-spec.width/2,y:y-spec.height/2,capacity:piece.type==='table'?spec.capacity:0});
    }
    const [label,width,height]=furniture(kind) || [objectLabel(kind),180,112];
    const o=normalizeFreeformObject({rotation,type:kind==='round'?'table':kind,width,height,shape:kind==='round'?'round':'rect',label:kind==='seat'?'':label});
    o.x=x-width/2;o.y=y-height/2;
    return o;
  }
  function pattern(kind,n,gap,existing=null) {
    if (!patterns[kind]) return [make(kind,0,0)];
    const seats = existing || Array.from({length:n},()=>make('seat',0,0));
    const w = Math.max(...seats.map(s=>s.width)), h = Math.max(...seats.map(s=>s.height));
    const half = Math.ceil(n/2), cols = Math.ceil(Math.sqrt(n/2));
    const items = [...seats];
    if (kind==='pod') {
      const table = make('table',(half-1)*(w+gap)/2,0);
      table.width=half*(w+gap)-gap;
      table.x=-w/2;
      items.unshift(table);
    }
    seats.forEach((item,i)=>{
      let x=0,y=0,rotation=0;
      if (kind==='circle'||kind==='arc') {
        const angle = kind==='circle' ? 2*Math.PI*i/n : (i/(n-1)-.5)*Math.PI*1.36;
        const radius = (Math.hypot(w,h)+gap)/(2*Math.sin(kind==='circle'?Math.PI/n:Math.PI*.68/(n-1)));
        x=radius*Math.sin(angle); y=radius*Math.cos(angle); rotation=-angle*180/Math.PI;
      } else if (kind==='pod') {
        x=(i%half)*(w+gap); y=(i<half?-1:1)*(h/2+catalog.table[2]/2+gap);
        rotation=i<half?180:0;
      } else if (kind==='pairs') {
        x=(i%2)*(w+gap)+Math.floor(i/2)%cols*(2*w+gap*2+90);
        y=Math.floor(i/(2*cols))*(h+gap+54);
      } else if (kind==='banks') {
        const c=Math.ceil(Math.sqrt(n*1.3));
        x=(i%c)*(w+gap)+(i%c>=Math.ceil(c/2)?180:0);
        y=Math.floor(i/c)*(h+gap);
      } else x=i*(w+gap);
      Object.assign(item,{x:x-item.width/2,y:y-item.height/2,rotation});
    });
    return items;
  }
  function place(items,target,canvas) {
    const box=bounds(items);
    move(items,target.x-box.x,target.y-box.y);
    return constrain(items,canvas);
  }
  const solid = o=>!['empty','walkway','carpet','ada','teacherArea','light'].includes(o.type);
  function conflicts(items) {
    const obstacles=items.filter(solid).map(item=>({item,b:freeformObjectBounds(item)})).sort((a,b)=>a.b.x-b.b.x);
    const ids=new Set();
    for(let i=0;i<obstacles.length;i++){
      const {item,b}=obstacles[i];
      for(let j=i+1;j<obstacles.length && obstacles[j].b.x<b.x+b.width-.01;j++){
        const other=obstacles[j];
        if(other.b.y>=b.y+b.height || other.b.y+other.b.height<=b.y) continue;
        if((item.tableRef||item.id)===(other.item.tableRef||other.item.id))continue;
        if(freeformRectOverlaps(item,other.item,{padding:0})){ids.add(item.id);ids.add(other.item.id);}
      }
    }
    return ids;
  }
  // Both live and draft arrangements use the same unit boundaries and spacing.
  function arrangeRoomUnits(layout,sets,action) {
    const objects=sets.flat();
    const selection=bounds(objects);
    const boxes=sets.map(items=>({items,...bounds(items)}));
    const horizontal=action==='distribute-horizontal',start=horizontal?'left':'top',size=horizontal?'width':'height';
    boxes.sort((a,b)=>a[start]-b[start]);
    const gap=(selection[size]-boxes.reduce((sum,b)=>sum+b[size],0))/(boxes.length-1);
    let cursor=boxes[0][start];
    for(const b of boxes){
      let dx=0,dy=0;
      if(action==='align-left')dx=selection.left-b.left;
      if(action==='align-right')dx=selection.right-b.right;
      if(action==='align-top')dy=selection.top-b.top;
      if(action==='align-bottom')dy=selection.bottom-b.bottom;
      if(action==='center-horizontal')dx=selection.left+selection.width/2-b.x;
      if(action==='center-vertical')dy=selection.top+selection.height/2-b.y;
      if(action==='distribute-horizontal')dx=cursor-b.left;
      if(action==='distribute-vertical')dy=cursor-b.top;
      cursor+=b[size]+gap;
      move(b.items,dx,dy);
      if(action==='match-width'||action==='match-height'){
        const anchor=items=>items.find(o=>o.type==='table')||items[0];
        const o=anchor(b.items),source=anchor(sets[0]);
        ClassroomEngine.resizeAround(o,action==='match-width'?source.width:o.width,action==='match-height'?source.height:o.height);
      }
      if(!constrain(b.items,layout.canvas))return false;
    }
    return true;
  }

  return {arrangeRoomUnits,catalog,furniture,furnitureGroups,make,solid,patterns,pattern,center,bounds,turn,move,place,constrain,conflicts,units,expand,locked,pivot,projected,freePosition};
})();

function studioAccess(area) {
  return !uiState.pageLocked && !uiState.visibilityMode && !uiState.startupRecoveryPending &&
    !document.querySelector('#welcomeSecurityModal.show') && SharedDriveCollaborationV64.currentUserCanEdit(area);
}
