// A table is one physical group, with a real planner seat for each place.
// The room editor works on a copy. Only commit() writes to the active class.
const ClassroomEngine=(()=>{
  const catalog=StudioModel.catalog;
  const title=o=>o.label||catalog[o.type]?.[0]||objectLabel(o.type);
  const center=StudioModel.center;
  const seats=l=>l.objects.filter(o=>o.type==='seat');
  const chairs=(l,t)=>seats(l).filter(o=>o.tableRef===t.id);
  const tableOf=(l,o)=>o?.tableRef?l.objects.find(t=>t.type==='table'&&t.id===o.tableRef):null;
  const unit=(l,o)=>tableOf(l,o)||o;
  const linked=(l,o)=>StudioModel.expand(l,[o]);
  const fixed=(l,o)=>!!(o.locked||o.manual||l.groups.some(g=>g.id===o.groupId&&g.locked));
  const soft=o=>!StudioModel.solid(o);
  const hits=layout=>StudioModel.conflicts(layout.objects);
  function fresh(){
    upgradeLegacyRoom();
    const layout=normalizeFreeformLayout(state.freeformLayout);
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
    for(const members of StudioModel.units(layout,{infer:true})){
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
  const make=StudioModel.make;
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
      const adjustment=t.chairPlan?.[i];
      const px=x+(adjustment?.dx||0),py=y+(adjustment?.dy||0);
      const angle=t.rotation+(adjustment?.turn||0)+(round?180+360*i/n:upper?180:0);
      Object.assign(s,{width:178,height:112,rotation:angle%360,tableRef:t.id,groupId:t.groupId,
        x:c.x+px*Math.cos(rad)-py*Math.sin(rad)-89,y:c.y+py*Math.cos(rad)+px*Math.sin(rad)-56,
        surface:t.surface,accessible:t.accessible||!!adjustment?.accessible});
    });
    t.capacity=n;
  }
  function add(l,type,x,y,n=4,rotation=0){
    const o=put(l,type,x,y,rotation);
    if(o.type==='table'){
      let j=1;while(l.objects.some(q=>q.label==='Table '+j))j++;
      if(!o.art)o.label='Table '+j;
      table(l,o,o.art?o.capacity:n);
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
  function shuffled(items,random=Math.random){
    const list=[...items];
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  // Find a maximum matching first. A student with no eligible place remains waiting.
  // Then improve preferences without trading away any hard requirement.
  function eligible(student,d,r=effectiveStudentRequirements(student),groups=state.groups.filter(g=>g.studentIds.includes(student.id))){
    return (!r.ada||d.nearAda)&&(r.surface==='any'||r.surface===d.surface)
      &&(r.front!=='require'||d.frontRatio<=.42)&&!r.excludedZoneIds.some(z=>d.zoneIds.includes(z))
      &&(!d.anchorGroupIds.length||groups.some(g=>d.anchorGroupIds.includes(g.id)));
  }
  const fits=eligible;
  function arrange(l,filter=null,repeat=null,fillOrder=FillOrder.current(),allowSkipped=false,additions=[]){
    const all=freeformObjectsSorted(seats(l)),info=FillOrder.protect(rules(l));
    const fill=FillOrder.allocation(info,fillOrder,l.canvas?.frontSide,allowSkipped);
    const roster=seatingStudents().concat(additions).map(s=>({id:s.id,requirements:effectiveStudentRequirements(s,{zones:l.zones})}));
    const result=matchSeats(roster,state.groups,info,NeedPriority.order(),{filter,repeat,...fill});
    for(const [i,id] of result.placements)all[i].assignedStudentId=id;
    return result.waiting;
  }

  // Both shuffle and the seeded generator solve against the same descriptors.
  // Keep this independent of the live document so it can also run in the worker.
  function matchSeats(roster,rules,info,priority,{filter,repeat,fillRanks=[],fillLimit=info.length,random=Math.random,passes=3}={}){
    const separate=separationIndex(roster,rules);
    const at=new Map(),assigned=new Map(),open=[],cleared=[];
    const req=new Map(roster.map(s=>[s.id,{surface:'any',excludedZoneIds:[],preferredStudentIds:[],...s.requirements}]));
    const {ranks}=NeedPriority.placementRanks(req,separate,priority);
    const groups=new Map(roster.map(s=>[s.id,rules.filter(g=>g.studentIds.includes(s.id))]));
    const preferred=new Map(roster.map(s=>[s.id,new Set()]));
    for(const [id,r] of req)for(const other of r.preferredStudentIds||[]){
      if(!preferred.has(other)||separate.get(id)?.has(other))continue;
      preferred.get(id).add(other);preferred.get(other).add(id);
    }
    info.forEach((s,i)=>{
      if(s.manual||(s.assignedStudentId&&!req.has(s.assignedStudentId))||(filter&&(s.assignedStudentId||!filter.target.has(s.id)))){
        if(s.assignedStudentId)assigned.set(s.assignedStudentId,i);
      }else if(fillRanks[i]>=fillLimit){
        // A previous assignment on a skipped desk must be removed from the
        // draft even if all allowed desks fill up. Never touch a fixed seat.
        if(s.assignedStudentId)cleared.push([i,null]);
      }else open.push(i);
    });
    function eligible(id,i){
      return fits(null,info[i],req.get(id),groups.get(id));
    }
    const seatOf=id=>info[assigned.get(id)];
    const missed=(id,d)=>missedSeatNeeds(req.get(id),d,preferred.get(id),seatOf);
    function cost(id,i){
      const d=info[i];
      let v=0;
      const rotation=repeat?repeat.get(JSON.stringify([id,d.id]))||0:0;
      if(filter?.prior?.has(id)&&filter.prior.get(id)!==d.id)v+=filter.mode==='stable'?180:35;
      if(filter?.mode==='view'&&filter.blocked.has(d.id))v+=50;
      if(filter?.mode==='rotate'){
        const h=filter.past.get(id);
        v+=Math.min(12,h.seats.get(d.id)||0)*8;
        if(d.frontRatio>.65&&h.back>=2&&h.back*2>=h.count)v+=18;
        if(d.tableRef)for(const [other,count] of h.partners){
          if(d.tableRef===info[assigned.get(other)]?.tableRef&&!preferred.get(id).has(other))v+=Math.min(count,3)*7;
        }
      }
      let violation=false;
      for(const [other,limit] of separate.get(id)||[]){
        const j=assigned.get(other);
        if(j===undefined)continue;
        const sameTable=d.tableRef&&d.tableRef===info[j].tableRef;
        if(ruleSeatDistance(d,info[j])<limit||sameTable&&limit>=3)violation=true;
      }
      for(const g of groups.get(id)){
        if(g.zoneId&&!d.zoneIds.includes(g.zoneId))v+=45;
        if(g.type==='awayDoor'&&d.doorDistance<3||g.type==='awayWindow'&&d.windowDistance<3)v+=12;
        if(g.anchorSeats?.length&&!g.anchorSeats.includes(d.key))v+=20;
        if(g.type==='front'&&d.frontRatio>.45||g.type==='back'&&d.frontRatio<.55||g.type==='nearTeacher'&&d.teacherDistance>2.5||g.type==='nearBoard'&&d.boardDistance>2.5)v+=10;
        for(const other of g.studentIds){
          if(other===id||!assigned.has(other))continue;
          const j=assigned.get(other),dist=ruleSeatDistance(d,info[j]);
          const shared=d.tableRef&&d.tableRef===info[j].tableRef;
          if(g.type==='avoid'&&shared)violation=true;
          if(g.type==='avoid'||g.type==='spread')v+=dist<2?70:dist<3?12:0;
          if(g.type==='together'){
            if(g.priority>=8&&dist>4)violation=true;
            v+=shared?0:dist>4?16:4;
          }
        }
      }
      return {hard:Number(violation),misses:missed(id,d),teacherCost:teacherSeatCost(req.get(id),d),secondary:v,fill:fillRanks[i]||0,rotation};
    }
    function compareNeeds(a,b){
      return compareMissedNeeds(a.misses,b.misses,priority)||a.teacherCost-b.teacherCost;
    }
    function compare(a,b){
      return a.hard-b.hard||compareNeeds(a,b)||a.secondary-b.secondary||a.fill-b.fill||a.rotation-b.rotation;
    }
    function pairCost(a,i,b,j){
      const result=cost(a,i);
      if(b){
        const other=cost(b,j);
        result.hard+=other.hard;
        result.misses.push(...other.misses);
        result.teacherCost+=other.teacherCost;
        result.secondary+=other.secondary;
        result.fill+=other.fill;
        result.rotation+=other.rotation;
      }
      return result;
    }
    const waiting=shuffled(roster.map(s=>s.id).filter(id=>!assigned.has(id)&&(!filter||filter.ids.has(id))),random);
    const matches=new Map(waiting.map(id=>[id,shuffled(open.filter(i=>eligible(id,i)),random)]));
    const requests=new Map(waiting.map(id=>[id,missed(id,null)]));
    // Protect scarce eligible places, then give first choice to higher priorities.
    waiting.sort((a,b)=>matches.get(a).length-matches.get(b).length||ranks.get(a)-ranks.get(b)||
      compareMissedNeeds(requests.get(b),requests.get(a),priority)||separate.get(b).size-separate.get(a).size);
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
      const ranked=matches.get(id).map(i=>[i,cost(id,i)]).sort((a,b)=>compare(a[1],b[1]));
      matches.set(id,ranked.map(pair=>pair[0]));
      place(id,new Set());
    }
    function tryMove(i,j,repair=false,protectNeeds=false){
      const a=at.get(i),b=at.get(j);
      if(i===j||!eligible(a,j)||(b&&!eligible(b,i)))return false;
      const before=pairCost(a,i,b,j);
      if(!before.hard&&!before.misses.length&&!before.teacherCost&&!before.secondary&&!before.rotation&&
         (b||!(fillRanks[j]<fillRanks[i])))return false;
      assigned.set(a,j);if(b)assigned.set(b,i);
      const after=pairCost(a,j,b,i);
      if(!after.hard&&(repair?(!protectNeeds||compareNeeds(after,before)<=0):compare(after,before)<0)){
        at.set(j,a);at.set(i,b);return true;
      }
      assigned.set(a,i);if(b)assigned.set(b,j);
      return false;
    }
    // A full room may need a cycle: the distant seat belongs to a student
    // needing access, and the other accessible place may also be occupied.
    // Explore short chains on the draft map and commit only a complete path.
    function repairChain(first,protectNeeds){
      const path=[],used=new Set();
      let budget=4*open.length+120;
      const before=new Map();
      if(protectNeeds)for(const [i,id] of at)if(id)before.set(id,cost(id,i));
      function safe(){
        const previous={misses:[],teacherCost:0},next={misses:[],teacherCost:0};
        for(const [id,j] of path){
          const score=cost(id,j);
          if(score.hard)return false;
          if(!protectNeeds)continue;
          previous.misses.push(...before.get(id).misses);
          previous.teacherCost+=before.get(id).teacherCost;
          next.misses.push(...score.misses);
          next.teacherCost+=score.teacherCost;
        }
        return compareNeeds(next,previous)<=0;
      }
      function extend(id,from){
        if(path.length>=8)return false;
        for(const j of matches.get(id)){
          if(used.has(j)||j===from)continue;
          if(--budget<0)return false;
          const occupant=j===first?null:at.get(j);
          if(occupant)assigned.delete(occupant);
          assigned.set(id,j);used.add(j);path.push([id,j]);
          if(!cost(id,j).hard&&(occupant?extend(occupant,j):safe()))return true;
          path.pop();used.delete(j);assigned.set(id,from);
          if(occupant)assigned.set(occupant,j);
        }
        return false;
      }
      if(!extend(at.get(first),first))return;
      at.delete(first);
      for(const [id,j] of path)at.set(j,id);
    }
    // An occupied safe desk can be better than an empty but forbidden one.
    // Give the more flexible classmate the first chance to move or exchange
    // places, preserving fulfilled needs before considering any compromise.
    const flexibleFirst=[...waiting].reverse();
    for(const protectNeeds of [true,false])for(const id of flexibleFirst){
      const i=assigned.get(id);
      if(i===undefined||!cost(id,i).hard)continue;
      const moved=matches.get(id).some(j=>tryMove(i,j,true,protectNeeds));
      if(!moved&&passes)repairChain(i,protectNeeds);
    }
    if(open.length<=150)for(let pass=0;pass<passes;pass++){
      let changed=false;
      for(const i of shuffled(open,random)){
        if(!at.get(i))continue;
        const targets=fillRanks.length?matches.get(at.get(i)):shuffled(open,random);
        for(const j of targets)if(tryMove(i,j)){changed=true;break;}
      }
      if(!changed)break;
    }
    // An augmenting path can change a peer's seat. Recheck pair constraints
    // against the final locations before allowing any assignment to leave here.
    let released=false;
    for(const id of flexibleFirst){
      const i=assigned.get(id);
      if(i===undefined||!cost(id,i).hard)continue;
      at.delete(i);assigned.delete(id);released=true;
    }
    // If a required conflict releases a desk, offer it to the next eligible
    // person. An incompatible pair should not keep a third student waiting.
    if(released)for(const id of waiting)if(!assigned.has(id)){
      const choices=matches.get(id).filter(j=>!at.get(j)).map(j=>[j,cost(id,j)])
        .filter(([,score])=>!score.hard).sort((a,b)=>compare(a[1],b[1]));
      if(!choices.length)continue;
      const j=choices[0][0];at.set(j,id);assigned.set(id,j);
    }
    return {placements:open.map(i=>[i,at.get(i)||null]).concat(cleared),waiting:waiting.filter(id=>!assigned.has(id)).length};
  }
  function commit(l,reason,geometry=false,additions=[]){
    const ss=seats(l),ids=ss.map(o=>o.assignedStudentId).filter(Boolean);
    if(ss.length>900)throw Error('The room supports up to 900 places.');
    if(new Set(ids).size!==ids.length)throw Error('A student appears twice. Check the seating chart.');
    ClassroomState.validateRoom(l,geometry,{additions,allowUnlock:reason==='Unlock'});
    pushUndoSnapshot(reason);
    // Protected notes and retired IDs can cause enrollment to issue a fresh
    // internal ID. Keep previewed seats attached to the actual enrollment.
    if(additions.length){
      const enrolled=new Map(additions.map(s=>[s.id,addStudent(s).id]));
      for(const seat of ss)if(enrolled.has(seat.assignedStudentId))seat.assignedStudentId=enrolled.get(seat.assignedStudentId);
    }
    ClassroomTeam.record(l,reason);
    const keys=new Set(ss.map(o=>o.cellKey).filter(Boolean));
    const empty=gridSeatEntriesSorted().filter(([key,c])=>!keys.has(key)&&!c.anchorGroupIds.length&&!c.comment);
    for(const s of ss)if(!s.cellKey&&empty.length){s.cellKey=empty.shift()[0];keys.add(s.cellKey);}
    l.omittedGridKeys=Object.keys(state.cells).filter(k=>!l.objects.some(o=>o.cellKey===k));
    l.groups=l.groups.filter(g=>l.objects.some(o=>o.groupId===g.id));
    state.layoutMode='freeform';state.freeformLayout=normalizeFreeformLayout({...l,initialized:true,pendingLayout:false});
    for(const [key,c] of gridSeatEntriesSorted())if(!keys.has(key)){c.assignedStudentId=null;c.manual=false;}
    for(const s of ss){
      const c=state.cells[s.cellKey];
      if(c?.type==='seat')Object.assign(c,{assignedStudentId:s.assignedStudentId,manual:s.manual,
        zoneIds:[...s.zoneIds],anchorGroupIds:[...s.anchorGroupIds],accessible:s.accessible,surface:s.surface});
    }
    resetFreeformGeometryCache();
    window.ActivityLayoutsV701.saveActive({persist:false});
    persistFreeformGeometrySession(reason);
    if(geometry)ClassPeriods.publish();
    state.zones=l.zones;renderAll();
  }
  return {eligible,matchSeats,catalog,center,title,seats,chairs,tableOf,unit,linked,fixed,soft,hits,fresh,make,add,table,resizeAround,template,outfits,rules,alerts,shuffled,arrange,commit};
})();
