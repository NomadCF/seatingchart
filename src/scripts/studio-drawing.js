// One set of scalable plan symbols for palette, drag previews and the working floor.
const StudioDrawing = (() => {
  const defs = `<defs>
    <linearGradient id="rsWood" x2="0" y2="1"><stop stop-color="#ffe5b7"/><stop offset="1" stop-color="#e9b578"/></linearGradient>
    <linearGradient id="rsChair" x2="0" y2="1"><stop stop-color="#669dd9"/><stop offset="1" stop-color="#3169ac"/></linearGradient>
    <pattern id="rsFloorPattern" width="310" height="96" patternUnits="userSpaceOnUse">
      <path fill="#f7f3eb" d="M0 0H310V96H0Z"/><path fill="#f1ecdf" d="M0 0H310V32H0Z"/>
      <path d="M0 0H310M0 32H310M0 64H310M40 0v32m140 0v32M80 64v32" stroke="#e7dfd3" stroke-width="2"/>
    </pattern>
    <pattern id="rsRug" width="24" height="24" patternUnits="userSpaceOnUse"><path fill="#9bcfc5" d="M0 0H24V24H0Z"/><path d="M0 12L12 0L24 12L12 24Z" fill="none" stroke="#80b8b3" stroke-width="2"/></pattern>
    <pattern id="rsHatch" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path fill="#e7dcd7" d="M0 0H24V24H0Z"/><path stroke="#c6b6af" stroke-width="8" d="M0 0V24"/></pattern>
  </defs>`;
  const rect=(x,y,w,h,r,fill,stroke='none',sw=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  function symbol(o) {
    const {type,width:w,height:h}=o;
    const wood=(x,y,width,height)=>rect(x,y+5,width,height,8,'#aa794b')+rect(x,y,width,height,8,'url(#rsWood)','#bb885a',3)+
      `<path d="M${x+10} ${y+6}h${width-20}" stroke="#ffefcf" stroke-width="4"/>`;
    const chair=rect(w*.29,h*.48,w*.42,h*.5,14,o.assignedStudentId?'#2ba99d':'url(#rsChair)','#295486',3)+rect(w*.29,h*.86,w*.42,h*.12,6,'#244a7c');
    const label=(str,color='#30425a')=>`<text x="${w/2}" y="${h/2}" fill="${color}" font-size="${Math.min(26,h*.29,w/(str.length*.63))}" text-anchor="middle" dominant-baseline="central" font-weight="700">${escapeHtml(str)}</text>`;
    switch(type){
      case 'seat':return chair+wood(3,2,w-6,h*.65)+rect(w*.12,h*.15,w*.22,h*.31,3,'#fffcf4','#cdad86')+rect(w*.13,h*.17,w*.025,h*.27,1,'#6090cb')+rect(w*.77,h*.15,w*.035,h*.33,2,'#bf7341');
      case 'teacher':return chair+wood(3,2,w-6,h*.68)+rect(w*.32,10,w*.36,h*.28,5,'#42516a','#243957')+rect(w*.34,15,w*.32,h*.20,3,'#91cbe1')+rect(w*.35,h*.41,w*.3,h*.13,2,'#edeae5','#a0aabb')+rect(w*.09,h*.13,w*.13,h*.31,3,'#eff9ff','#d0b48e')+`<circle cx="${w*.85}" cy="${h*.25}" r="${h*.09}" fill="#753e25" stroke="#f7fafc" stroke-width="6"/>`;
      case 'door':return `<path d="M3 3V${h-3}A${w-6} ${h-6} 0 0 0 ${w-3} 3Z" fill="#9eb6c239" stroke="#81949d" stroke-width="3" stroke-dasharray="10 6"/>`+rect(0,0,10,h,3,'#8b603b');
      case 'window':return rect(0,0,w,h,3,'#bde7fa','#557d98',4)+rect(w*.49,0,6,h,1,'#638eaa')+rect(4,h*.4,w-8,4,1,'white');
      case 'wall':return rect(0,0,w,h,2,'#748199','#465874',4);
      case 'board':return rect(0,0,w,h,6,'#23635e','#ae875e',6)+rect(w*.15,h-6,w*.7,6,2,'#ece9d8');
      case 'table':return wood(2,2,w-4,h-8);
      case 'shelf':return wood(1,1,w-2,h-7)+Array.from({length:Math.floor((w-18)/14)},(_,i)=>rect(10+i*14,8,12,h-20,2,['#34798e','#c66751','#8cae85','#f3d596','#395990'][i%5])).join('');
      case 'cabinet':return wood(1,1,w-2,h-7)+rect(w/2,2,3,h-8,1,'#a07b56')+rect(w*.2,h*.7,w*.14,5,2,'#724733')+rect(w*.68,h*.7,w*.14,5,2,'#724733');
      case 'sink':return rect(0,0,w,h,6,'#b7c8d0','#8397a3')+rect(w*.17,h*.14,w*.66,h*.74,10,'#e5f3f8','#96adb9',4)+rect(w*.46,2,w*.08,h*.4,4,'#78929e');
      case 'carpet':return rect(0,0,w,h,14,'url(#rsRug)','#488f88',5)+rect(10,10,w-20,h-20,10,'none','#eaffe7',4);
      case 'walkway':return rect(0,0,w,h,4,'#79bfc94d','#6ea4af')+label('Aisle');
      case 'ada':return rect(0,0,w,h,12,'#bddcf677','#709dc1')+label('Access');
      case 'blocked':return rect(0,0,w,h,4,'url(#rsHatch)')+label('Blocked');
      case 'projector':return rect(0,0,w,h,9,'#fff','#5d7085',4)+rect(w*.4,-3,w*.3,h*.28,5,'#465771');
      case 'station':case 'lab':return rect(1,1,w-2,h-2,12,type==='lab'?'#426075':'#377f80','#324c64',5)+label(o.label||StudioModel.catalog[type][0],'white');
      default:return rect(0,0,w,h,8,safeColor(o.color,'#d1dbec'),'#8297ac')+label(o.label||objectLabel(type));
    }
  }
  function icon(key) {
    const items=StudioModel.pattern(key,key==='row'?3:key==='pod'?4:6,24);
    const b=StudioModel.bounds(items);
    return `<svg aria-hidden="true" viewBox="${b.left-8} ${b.top-8} ${b.width+16} ${b.height+16}">${items.map(o=>`<g transform="translate(${o.x} ${o.y}) rotate(${o.rotation} ${o.width/2} ${o.height/2})">${symbol(o)}</g>`).join('')}</svg>`;
  }
  // Namespace the shared classroom artwork. A floor preview, a studio draft and
  // the live canvas can all be mounted at the same time.
  function roomResources(prefix){
    return ClassroomFloor.defs.replaceAll('id="cf','id="'+prefix+'cf').replaceAll('url(#cf','url(#'+prefix+'cf');
  }
  function roomPiece(o,prefix){
    if(o.type==='lab'||o.type==='station'||!Object.hasOwn(ClassroomEngine.catalog,o.type))return symbol(o);
    return ClassroomFloor.symbol(o,!!o.tableRef).replaceAll('url(#cf','url(#'+prefix+'cf');
  }
  function draw(svg,draft,selected,collisions,showNames) {
    const {width,height,frontSide}=draft.canvas;
    svg.setAttribute('viewBox',`-35 -35 ${width+70} ${height+70}`);
    const front={top:[width/2,2,0],bottom:[width/2,height-2,180],left:[2,height/2,-90],right:[width-2,height/2,90]}[frontSide];
    const bg=draft.physicalRoom?.background;
    const layer=bg?.visible && /^data:image\/(png|jpeg|webp);base64,/.test(bg.dataUrl)
      ? `<image href="${escapeHtml(bg.dataUrl)}" width="${width}" height="${height}" opacity="${bg.opacity}" transform="translate(${width*(.5+bg.offsetXPct/100)} ${height*(.5+bg.offsetYPct/100)}) rotate(${bg.rotation}) scale(${bg.scalePct/100}) translate(${-width/2} ${-height/2})"/>`:'';
    const zones=new Map(draft.zones.map(z=>[z.id,z]));
    const pupils=new Map(showNames?state.students.map(s=>[String(s.id),studentDisplay(s)]):[]);
    const tables=new Map();
    for(const seat of draft.objects){
      if(seat.type!=='seat'||!seat.groupId)continue;
      const members=tables.get(seat.groupId)||[];
      members.push(seat);
      tables.set(seat.groupId,members);
    }
    const rank=o=>['walkway','carpet','ada'].includes(o.type)?-1:o.zIndex;
    const objects=draft.objects.map((o,index)=>({o,index})).sort((a,b)=>rank(a.o)-rank(b.o));
    const parts=objects.map(({o,index})=>{
      if(o.type==='empty') return '';
      const active=selected.has(o.id), warning=collisions.has(o.id);
      const {width:w,height:h}=o;
      const name=pupils.get(o.assignedStudentId);
      const edge=active?'#135cda':warning?'#cb433a':'none';
      const zone=(o.zoneIds||[]).map(id=>zones.get(id)).filter(Boolean);
      const members=o.type==='table'&&tables.get(o.groupId);
      const common=members && members[0].zoneIds.map(id=>zones.get(id)).filter(z=>z&&members.every(m=>m.zoneIds.includes(z.id)));
      const area=common && common[common.length-1];
      const caption=members && w>=155 && h>=90 ?
        `<g class="rs-caption" transform="translate(${w/2} ${h/2}) rotate(${Math.abs(o.rotation)%360>90&&Math.abs(o.rotation)%360<270?180:0})">
        ${rect(-74,-34,148,68,16,'#fffaf0',safeColor(area?.color,'#c58d51'),4)}
        <text text-anchor="middle" y="-4" fill="#293e54" font-weight="700" font-size="21">${escapeHtml((o.label&&o.label!=='Table'?o.label:area?.name||'Table').slice(0,11))}</text>
        <text text-anchor="middle" y="20" fill="#44566a" font-size="18">${members.filter(m=>m.assignedStudentId).length} / ${members.length} seated</text></g>`:'';
      const text=name||o.label||StudioModel.catalog[o.type]?.[0]||o.type;
      return `<g ${o.type==='seat'?'data-seat=""':''} data-piece="${index}" transform="translate(${o.x} ${o.y}) rotate(${o.rotation} ${w/2} ${h/2})">
        <title>${escapeHtml(text+(zone.length?' · '+zone.map(z=>z.name).join(', '):''))}</title>
        ${rect(0,0,w,h,4,'transparent')}
        <g class="rs-piece">${roomPiece(o,'studio')}</g>${caption}
        ${zone.map((z,i)=>rect(2+i*w/zone.length,0,w/zone.length-2,11,3,safeColor(z.color,'#447fcd'))).join('')}
        ${active||warning?rect(-6,-6,w+12,h+12,12,'none',edge,6):''}
        ${o.locked?`<path d="M6 14V8a7 7 0 0 1 14 0v6M2 14H24V31H2Z" fill="#26476c" stroke="#fff" stroke-width="3"/>`:''}
        ${name?`<g transform="translate(${w/2} ${h*.4}) rotate(${-o.rotation})">${rect(-75,-19,150,38,8,'#fff','#85a7ae')}<text text-anchor="middle" y="7" font-size="${Math.min(25,240/Math.min(name.length,14))}" font-weight="700" fill="#162f4c">${escapeHtml(name.length>14?name.slice(0,13)+'…':name)}</text></g>`:''}
      </g>`;
    });
    svg.innerHTML=defs+roomResources('studio')+rect(0,0,width,height,6,'url(#rsFloorPattern)','#6e8096',14)+layer+
      `<g transform="translate(${front[0]} ${front[1]}) rotate(${front[2]})">${rect(-138,-19,276,42,12,'#274664')}<text fill="white" y="11" text-anchor="middle" font-size="26" letter-spacing="4">FRONT</text></g>`+parts.join('');
  }
  // Render decoration under the existing interactive nodes so seat actions,
  // accommodations, drag targets and print content stay with the planner.
  function decorate(grid,layout){
    const enabled=layout.canvas.roomArt===true;
    const toggle=el('studioArtToggle');
    if(toggle)toggle.setAttribute('aria-pressed',String(enabled));
    grid.classList.toggle('illustrated',enabled);
    grid.classList.toggle('room-overview',layout.canvas.zoom<=.65);
    grid.style.setProperty('--map-label-size',Math.min(32,Math.max(15,11/layout.canvas.zoom))+'px');
    if(!enabled)return;
    const resources=roomResources('detail')+defs.replaceAll('id="rs','id="map');
    grid.insertAdjacentHTML('afterbegin','<svg class="map-resources no-print" aria-hidden="true" width="0" height="0">'+resources+'</svg>');
    const objects=new Map(layout.objects.map(o=>[String(o.id),o]));
    for(const node of grid.querySelectorAll('.freeform-object')){
      const o=objects.get(node.dataset.objectId);
      if(!o || !Object.hasOwn(ClassroomEngine.catalog,o.type))continue;
      // Only generic symbols belong in this layer. Custom labels stay in native text.
      const art=roomPiece({...o,label:''},'detail').replaceAll('url(#rs','url(#map');
      node.insertAdjacentHTML('afterbegin',`<svg class="map-furniture no-print" aria-hidden="true" viewBox="0 0 ${o.width} ${o.height}" preserveAspectRatio="none">${art}</svg>`);
    }
  }
  return {draw,icon,decorate};
})();
