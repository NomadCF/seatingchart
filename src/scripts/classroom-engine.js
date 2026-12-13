// A table is one physical group, with a real planner seat for each place.
// The room editor works on a copy. Only commit() writes to the active class.
const ClassroomEngine=(()=>{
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
  const title=o=>o.label||catalog[o.type]?.[0]||objectLabel(o.type);
  const center=StudioModel.center;
  const seats=l=>l.objects.filter(o=>o.type==='seat');
  const chairs=(l,t)=>seats(l).filter(o=>o.tableRef===t.id);
  const tableOf=(l,o)=>o?.tableRef?l.objects.find(t=>t.type==='table'&&t.id===o.tableRef):null;
  const unit=(l,o)=>tableOf(l,o)||o;
  const linked=(l,o)=>StudioModel.expand(l,[o]);
  const fixed=(l,o)=>!!(o.locked||o.manual||l.groups.some(g=>g.id===o.groupId&&g.locked));
  const soft=o=>['carpet','walkway','ada','light','teacherArea','empty'].includes(o.type);
  function hits(l){
    const items=l.objects.filter(o=>!soft(o));
    const set=new Set();
    const boxes=items.map(o=>({o,...freeformObjectBounds(o)})).sort((a,b)=>a.x-b.x);
    for(let i=0;i<boxes.length;i++){
      const a=boxes[i];
      for(let j=i+1;j<boxes.length&&boxes[j].x<a.x+a.width-1;j++){
        const b=boxes[j];
        if(b.y>=a.y+a.height-1||a.y>=b.y+b.height-1||unit(l,a.o)===unit(l,b.o))continue;
        if(freeformRectOverlaps(a.o,b.o,{padding:0})){set.add(a.o.id);set.add(b.o.id);}
      }
    }
    return set;
  }
  function fresh(){
    const layout=normalizeFreeformLayout(state.freeformLayout);
    if(state.layoutMode==='grid'){
      layout.objects=createFreeformObjectsFromGrid().filter(o=>o.type!=='empty');
      layout.groups=[];
      layout.canvas.width=state.cols*250+100;layout.canvas.height=state.rows*185+125;
      for(const o of layout.objects){
        const cell=state.cells[o.cellKey];
        o.x=50+(cell.col-.5)*250-o.width/2;
        o.y=60+(cell.row-.5)*185-o.height/2;
        if(o.type!=='seat'&&catalog[o.type])o.label=catalog[o.type][0];
      }
    }
    const byId=new Map(layout.objects.map(o=>[o.id,o]));
    const taken=new Set(seats(layout).map(o=>o.assignedStudentId).filter(Boolean));
    for(const s of layout.objects){
      if(s.tableRef&&byId.get(s.tableRef)?.type!=='table')s.tableRef='';
      if(s.type!=='seat')continue;
      const c=freeformSeatFallbackCell(s);
      if(!s.assignedStudentId&&c?.assignedStudentId&&!taken.has(c.assignedStudentId)){
        s.assignedStudentId=c.assignedStudentId;s.manual=c.manual;taken.add(c.assignedStudentId);
      }
    }
    // Recognize single-table groups from older layouts without changing their geometry.
    const tables=layout.objects.filter(o=>o.type==='table');
    for(const t of tables){
      if(!t.capacity&&t.groupId&&tables.filter(q=>q.groupId===t.groupId).length===1){
        const members=seats(layout).filter(o=>o.groupId===t.groupId&&!o.tableRef);
        if(members.length<=16)members.forEach(o=>o.tableRef=t.id);
      }
      t.capacity=chairs(layout,t).length;
    }
    for(const members of StudioModel.units(layout,{infer:state.layoutMode==='freeform'})){
      const anchors=members.filter(o=>o.type==='table');
      if(anchors.length!==1)continue;
      const [t]=anchors;
      const places=members.filter(o=>o.type==='seat');
      if(!t.capacity&&places.length<=16){
        for(const s of places)s.tableRef=t.id;
        t.capacity=places.length;
      }
      for(const item of members)if(item!==t&&item.type!=='seat')item.tableRef=t.id;
    }
    return {...layout,zones:deepClone(state.zones)};
  }
  function make(kind,x,y){
    const [label,width,height]=catalog[kind];
    const o=normalizeFreeformObject({type:kind==='round'?'table':kind,width,height,shape:kind==='round'?'round':'rect',label:kind==='seat'?'':label});
    o.x=x-width/2;o.y=y-height/2;
    return o;
  }
  function put(l,type,x,y,rotation=0){
    const o=make(type,x,y);o.rotation=rotation;o.zIndex=l.objects.length+1;
    l.objects.push(o);return o;
  }
  function resizeAround(o,w,h){
    const c=center(o);o.width=w;o.height=h;o.x=c.x-w/2;o.y=c.y-h/2;
  }
  function table(l,t,n){
    if(!Number.isInteger(n)||n<1||n>16)throw Error('Choose between 1 and 16 places.');
    const current=chairs(l,t);
    const protectedSeat=s=>!!(s.assignedStudentId||fixed(l,s)||s.anchorGroupIds.length||s.comment);
    const keep=current.filter(protectedSeat);
    if(keep.length>n)throw Error('Move students or clear reserved, locked or annotated places before reducing capacity.');
    if(current.length>n){
      const remove=current.filter(s=>!protectedSeat(s)).slice(n-keep.length);
      l.objects=l.objects.filter(o=>!remove.includes(o));
    }
    if(!t.groupId){
      t.groupId=uid('table');
      l.groups.push({id:t.groupId,name:title(t),color:'#3a79ae',locked:false});
    }
    const places=chairs(l,t);
    while(places.length<n)places.push(put(l,'seat',0,0));
    const count=Math.ceil(n/2),round=t.shape==='round';
    const d=Math.max(320,Math.ceil(201/Math.sin(Math.PI/Math.max(2,n)))-106);
    const w=round?Math.max(d,t.width,t.height):Math.max(255,count*213+26,t.width);
    resizeAround(t,w,round?w:Math.max(180,t.height));
    const c=center(t),rad=t.rotation*Math.PI/180;
    places.forEach((s,i)=>{
      const upper=i<count,m=upper?count:n-count;
      const a=i*2*Math.PI/n;
      const x=round?Math.sin(a)*(w/2+64):((i%count+.5)/m-.5)*w;
      const y=round?-Math.cos(a)*(w/2+64):(upper?-1:1)*(t.height/2+60);
      const angle=t.rotation+(round?180+360*i/n:upper?180:0);
      Object.assign(s,{width:178,height:112,rotation:angle%360,tableRef:t.id,groupId:t.groupId,
        x:c.x+x*Math.cos(rad)-y*Math.sin(rad)-89,y:c.y+y*Math.cos(rad)+x*Math.sin(rad)-56,
        surface:t.surface,accessible:t.accessible});
    });
    t.capacity=n;
  }
  function add(l,type,x,y,n=4,rotation=0){
    const o=put(l,type,x,y,rotation);
    if(o.type==='table'){
      let j=1;while(l.objects.some(q=>q.label==='Table '+j))j++;
      o.label='Table '+j;table(l,o,n);
    }
    if(!StudioModel.constrain(linked(l,o),l.canvas))throw Error('This piece needs more space. Try fewer places or a larger room.');
    return o;
  }
  const outfits=['teams','rows','circle','mixed','empty'];
  function template(kind,count=24){
    const l=normalizeFreeformLayout({initialized:true,canvas:{width:2440,height:1620,roomArt:true,snap:true,gridSize:10}});
    l.zones=[];
    if(kind==='empty')return l;
    const rows=Math.ceil(count/6);
    if(kind==='rows')l.canvas.height=Math.max(1620,Math.min(10000,550+rows*230));
    const h=l.canvas.height;
    const fixture=(type,x,y,angle=0)=>put(l,type,x,y,angle);
    fixture('board',1200,46);
    fixture('teacherArea',429,201);
    fixture('teacher',415,186,180);
    fixture('plant',111,98);fixture('plant',2326,105);
    fixture('shelf',1970,67);
    for(const [x,y] of [[23,525],[23,h-457],[2417,564]])resizeAround(fixture('window',x,y),35,335);
    resizeAround(fixture('door',100,h-92,0),144,144);
    fixture('cabinet',1725,h-68);
    fixture('plant',2309,h-111);
    fixture('shelf',1127,h-60);
    if(kind==='teams'||kind==='mixed'){
      const rug=fixture('carpet',2208,937,0);resizeAround(rug,327,691);
      const sofa=fixture('sofa',2285,941,270);resizeAround(sofa,366,142);
      fixture('cushion',2141,745);fixture('cushion',2141,1124);
      fixture('plant',2237,406);
      const aisle=fixture('walkway',710,911);
      resizeAround(aisle,129,1090);
      for(let i=0;i<6;i++){
        const x=400+(i%3)*625,y=i<3?620:1200;
        if(kind==='mixed'&&i<3){
          for(const dx of [-128,128])for(const dy of [-108,108])fixture('seat',x+dx,y+dy);
        }else add(l,kind==='mixed'?'round':'table',x,y,4);
      }
    }else if(kind==='circle'){
      const rug=fixture('carpet',1220,898);resizeAround(rug,840,565);
      for(let i=0;i<16;i++){
        const a=i*2*Math.PI/16;
        resizeAround(fixture('seat',1220+885*Math.sin(a),905+520*Math.cos(a),-i*360/16),164,106);
      }
    }else{
      const aisle=fixture('walkway',1220,(h+180)/2);
      resizeAround(aisle,210,h-510);
      for(let i=0;i<count;i++)fixture('seat',315+i%6*314+(i%6>=3?243:0),460+Math.floor(i/6)*(h-740)/Math.max(1,rows-1));
    }
    return l;
  }
  function rules(l){return ModernizationSuite.buildGeneratorSeats(l);}
  function alerts(l){
    return evaluateCurrentRuleViolations({seats:rules(l),includeUnseated:false});
  }
  function shuffled(items){
    const list=[...items];
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  // Find a maximum matching first. A student with no eligible place remains waiting.
  // Then improve preferences without trading away any hard requirement.
  function arrange(l,filter=null){
    const roster=seatingStudents(),pool=new Set(roster.map(s=>s.id));
    const all=freeformObjectsSorted(seats(l)),info=rules(l);
    const at=new Map(),assigned=new Map(),open=[];
    const req=new Map(roster.map(s=>[s.id,effectiveStudentRequirements(s)]));
    const groups=new Map(roster.map(s=>[s.id,state.groups.filter(g=>g.studentIds.includes(s.id))]));
    all.forEach((s,i)=>{
      if(fixed(l,s)||(s.assignedStudentId&&!pool.has(s.assignedStudentId))||(filter&&(s.assignedStudentId||!filter.target.has(s.id)))){
        if(s.assignedStudentId)assigned.set(s.assignedStudentId,i);
      }else open.push(i);
    });
    function eligible(id,i){
      const r=req.get(id),d=info[i];
      return (!r.ada||d.nearAda)&&(r.surface==='any'||r.surface===d.surface)
        &&(r.front!=='require'||d.frontRatio<=.42)&&!r.excludedZoneIds.some(z=>d.zoneIds.includes(z))
        &&(!d.anchorGroupIds.length||groups.get(id).some(g=>d.anchorGroupIds.includes(g.id)));
    }
    function cost(id,i){
      const r=req.get(id),d=info[i];
      let v=0;
      if(r.aisle&&!d.edge)v+=8;
      if(r.front==='prefer'&&d.frontRatio>.45)v+=8;
      if(r.side==='left'&&d.sideRatio>.5||r.side==='right'&&d.sideRatio<.5)v+=6;
      if(r.nearTeacher&&d.teacherDistance>2.5)v+=10;
      if(r.awayDoor&&d.doorDistance<3)v+=9;
      if(r.awayWindow&&d.windowDistance<3)v+=9;
      if(r.preferredZoneIds.length&&!d.zoneIds.some(z=>r.preferredZoneIds.includes(z)))v+=14;
      for(const other of r.minDistanceStudentIds)if(assigned.has(other)&&ruleSeatDistance(d,info[assigned.get(other)])<3)v+=80;
      for(const g of groups.get(id)){
        if(g.zoneId&&!d.zoneIds.includes(g.zoneId))v+=45;
        if(g.type==='awayDoor'&&d.doorDistance<3||g.type==='awayWindow'&&d.windowDistance<3)v+=12;
        if(g.anchorSeats?.length&&!g.anchorSeats.includes(d.key))v+=20;
        if(g.type==='front'&&d.frontRatio>.45||g.type==='back'&&d.frontRatio<.55||g.type==='nearTeacher'&&d.teacherDistance>2.5||g.type==='nearBoard'&&d.boardDistance>2.5)v+=10;
        for(const other of g.studentIds){
          if(other===id||!assigned.has(other))continue;
          const j=assigned.get(other),dist=ruleSeatDistance(d,info[j]);
          const shared=all[i].tableRef&&all[i].tableRef===all[j].tableRef;
          if(g.type==='avoid'||g.type==='spread')v+=shared||dist<2?70:dist<3?12:0;
          if(g.type==='together'||g.type==='special')v+=shared?0:dist>4?16:4;
        }
      }
      return v;
    }
    const waiting=shuffled(roster.map(s=>s.id).filter(id=>!assigned.has(id)&&(!filter||filter.ids.has(id))));
    const matches=new Map(waiting.map(id=>[id,shuffled(open.filter(i=>eligible(id,i)))]));
    waiting.sort((a,b)=>matches.get(a).length-matches.get(b).length);
    function place(id,seen){
      const ranked=matches.get(id);
      for(const i of ranked)if(!seen.has(i)&&!at.has(i)){at.set(i,id);assigned.set(id,i);return true;}
      for(const i of ranked)if(!seen.has(i)){
        seen.add(i);
        if(place(at.get(i),seen)){at.set(i,id);assigned.set(id,i);return true;}
      }
      return false;
    }
    for(const id of waiting){
      const ranked=matches.get(id).map(i=>[i,cost(id,i)]).sort((a,b)=>a[1]-b[1]);
      matches.set(id,ranked.map(pair=>pair[0]));
      place(id,new Set());
    }
    if(open.length<=150)for(let pass=0;pass<3;pass++){
      for(const i of shuffled(open)){
        const a=at.get(i);if(!a)continue;
        for(const j of shuffled(open)){
          const b=at.get(j);
          if(i===j||!eligible(a,j)||(b&&!eligible(b,i)))continue;
          const before=cost(a,i)+(b?cost(b,j):0);
          if(!before)continue;
          assigned.set(a,j);if(b)assigned.set(b,i);
          if(cost(a,j)+(b?cost(b,i):0)<before){at.set(j,a);at.set(i,b);break;}
          assigned.set(a,i);if(b)assigned.set(b,j);
        }
      }
    }
    for(const i of open)all[i].assignedStudentId=at.get(i)||null;
    return waiting.filter(id=>!assigned.has(id)).length;
  }
  function commit(l,reason,geometry=false,additions=[]){
    const ss=seats(l),ids=ss.map(o=>o.assignedStudentId).filter(Boolean);
    if(ss.length>900)throw Error('The room supports up to 900 places.');
    if(new Set(ids).size!==ids.length)throw Error('A student appears twice. Check the seating chart.');
    const grid=state.layoutMode==='grid';
    if(grid&&geometry&&state.freeformLayout?.initialized&&state.freeformLayout.objects.length){
      throw Error('There is a saved Freeform room. Switch to Freeform in Room controls before editing the room.');
    }
    pushUndoSnapshot(reason);
    additions.forEach(addStudent);
    if(grid&&!geometry){
      for(const s of ss){const cell=state.cells[s.cellKey];if(cell){
        Object.assign(cell,{manual:s.manual,assignedStudentId:s.assignedStudentId,zoneIds:s.zoneIds,surface:s.surface,accessible:s.accessible});
      }}
    }else{
      const keys=new Set(ss.map(o=>o.cellKey).filter(Boolean));
      const empty=gridSeatEntriesSorted().filter(([key,c])=>!keys.has(key)&&!c.anchorGroupIds.length&&!c.comment);
      for(const s of ss)if(!s.cellKey&&empty.length){s.cellKey=empty.shift()[0];keys.add(s.cellKey);}
      l.omittedGridKeys=Object.keys(state.cells).filter(k=>!l.objects.some(o=>o.cellKey===k));
      l.groups=l.groups.filter(g=>l.objects.some(o=>o.groupId===g.id));
      state.layoutMode='freeform';state.freeformLayout=normalizeFreeformLayout({...l,initialized:true});
      if(grid)state.freeformLayout.canvas.roomArt=true;
      for(const [key,c] of gridSeatEntriesSorted())if(!keys.has(key)){c.assignedStudentId=null;c.manual=false;}
      for(const s of ss){
        const c=state.cells[s.cellKey];
        if(c?.type==='seat')Object.assign(c,{assignedStudentId:s.assignedStudentId,manual:s.manual,
          zoneIds:[...s.zoneIds],anchorGroupIds:[...s.anchorGroupIds],accessible:s.accessible,surface:s.surface});
      }
      resetFreeformGeometryCache();
      window.ActivityLayoutsV701.saveActive({persist:false});
      persistFreeformGeometrySession(reason);
    }
    state.zones=l.zones;renderAll();
  }
  return {catalog,center,title,seats,chairs,tableOf,unit,linked,fixed,soft,hits,fresh,make,add,table,resizeAround,template,outfits,rules,alerts,shuffled,arrange,commit};
})();
