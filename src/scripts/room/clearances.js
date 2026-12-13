const RoomClearance=(()=>{
  const cm={cm:1,m:100,in:2.54,ft:30.48};
  const esc=escapeHtml;
  const destination=o=>['seat','ada','teacherArea','station','board','teacher'].includes(o.type);
  const screen=o=>['board','teacherArea','teacher','station','projector'].includes(o.type);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const line=(p,a,b)=>{
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
  };
  function separation(a,b){
    if(freeformPolygonsOverlap(a,b))return 0;
    let best=Infinity;
    for(const [one,two] of [[a,b],[b,a]])
      for(const p of one)for(let i=0;i<two.length;i++)
        best=Math.min(best,line(p,two[i],two[(i+1)%two.length]));
    return best;
  }
  function bounds(points){
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    return {left,right,top,bottom,width:right-left,depth:bottom-top};
  }
  function metric(room,unit){
    const m=room.physicalRoom,ratio=cm[m.unit]/cm[unit],w=m.width*ratio,h=m.height*ratio;
    const scale=p=>({x:p.x*w/room.canvas.width,y:p.y*h/room.canvas.height});
    const items=room.objects.map((o,i)=>{
      const points=freeformFootprint(o).map(scale),box=bounds(points);
      const name=ClassroomEngine.title(o)+' #'+(i+1);
      return {o,i,name,points,box,center:scale(StudioModel.center(o)),solid:StudioModel.solid(o)};
    });
    return {w,h,items,scale};
  }
  function measure(room,unit){
    if(!room.physicalRoom?.enabled)return [];
    const {w,h,items}=metric(room,unit),byId=new Map(items.map(t=>[t.o.id,t]));
    const groups=StudioModel.units(room).map(group=>group.filter(StudioModel.solid).map(o=>byId.get(o.id))).filter(g=>g.length)
      .map(parts=>({box:bounds(parts.flatMap(t=>t.points)),parts,name:parts[0].name}));
    return groups.map(({box:a,name,parts},i)=>{
      let gap=Math.min(a.left,w-a.right,a.top,h-a.bottom),near='wall';
      groups.forEach(({box:b,name:other,parts:otherParts},j)=>{
        if(i===j||gap<=0||Math.max(a.left-b.right,b.left-a.right,a.top-b.bottom,b.top-a.bottom)>=gap)return;
        for(const s of parts)for(const t of otherParts){
          const d=separation(s.points,t.points);
          if(d<gap){gap=d;near=other;}
        }
      });
      return {name,width:a.width,depth:a.depth,gap,near};
    }).sort((a,b)=>a.gap-b.gap);
  }

  // Convex half-planes allow one row at a time to be rasterized, even for rotated
  // and custom furniture. Inflate obstacles by the path radius and half a cell
  // diagonal so that the whole strip between successive centers stays clear.
  function planes(points){
    const signed=points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a.x*b.y-b.x*a.y;},0);
    return points.map((a,i)=>{
      const b=points[(i+1)%points.length],len=(dist(a,b)||1)*Math.sign(signed||1);
      const x=(b.y-a.y)/len,y=(a.x-b.x)/len;
      return {x,y,c:x*a.x+y*a.y};
    });
  }
  function intersects(start,end,edges){
    let low=0,high=1;
    for(const e of edges){
      const r=e.c-start.x*e.x-start.y*e.y;
      const direction=(end.x-start.x)*e.x+(end.y-start.y)*e.y;
      if(Math.abs(direction)<1e-9){if(r<0)return false;}
      else if(direction>0)high=Math.min(high,r/direction);
      else low=Math.max(low,r/direction);
      if(low>high)return false;
    }
    return true;
  }
  function views(items,board,eyeHeight){
    if(!board)return [];
    const tall=items.filter(t=>t!==board&&t.o.type!=='seat'&&
      (t.o.heightCm?t.o.heightCm>=eyeHeight:['wall','shelf','cabinet','board'].includes(t.o.type)))
      .map(t=>({...t,edges:planes(t.points)}));
    return items.filter(t=>t.o.type==='seat').map(seat=>({
      seat,blocked:tall.find(t=>intersects(seat.center,board.center,t.edges))
    }));
  }
  function routes(room,minWidth,start=-1){
    if(!room.physicalRoom?.enabled||!(minWidth>0&&minWidth<=1000))throw Error('Enable measurements and enter a route width up to 10 m.');
    const {w,h,items,scale}=metric(room,'cm');
    const size=Math.max(2,Math.max(w,h)/300),cols=Math.ceil(w/size),rows=Math.ceil(h/size);
    const total=cols*rows,prev=new Int32Array(total).fill(-1),queue=new Int32Array(total);
    const radius=minWidth/2,pad=radius+size*Math.SQRT1_2;
    const center=k=>({x:(k%cols+.5)*size,y:(Math.floor(k/cols)+.5)*size});
    const obstacles=items.filter(t=>t.solid&&t.o.type!=='door');
    for(let k=0;k<total;k++){
      const {x,y}=center(k);
      if(Math.min(x,y,w-x,h-y)<radius)prev[k]=-2;
    }
    for(const t of obstacles){
      const {left,right,top,bottom}=t.box,edges=planes(t.points);
      for(let j=Math.max(0,Math.floor((top-pad)/size));j<rows&&j*size<=bottom+pad;j++){
        let lo=left-pad,hi=right+pad;
        for(const e of edges){
          const b=e.c+pad-(j+.5)*size*e.y;
          if(Math.abs(e.x)<1e-9){if(b<0){hi=-1;break;}}
          else if(e.x<0)lo=Math.max(lo,b/e.x);
          else hi=Math.min(hi,b/e.x);
        }
        const x0=Math.max(0,Math.ceil(lo/size-.5)),x1=Math.min(cols,Math.floor(hi/size-.5)+1);
        if(x1>x0)prev.fill(-2,j*cols+x0,j*cols+x1);
      }
    }
    let head=0,tail=0;
    const doors=items.filter(t=>t.o.type==='door'&&(start<0||t.i===start));
    for(const door of doors){
      const [a,b,,d]=freeformObjectPolygon(door.o).map(scale);
      const block=obstacles.find(t=>freeformPolygonsOverlap(t.points,door.points));
      door.issue=dist(a,b)<minWidth?'Opening narrower than route':block?'Swing crosses '+block.name:'';
      if(door.issue)continue;
      // The local top edge is the opening. Start just inside the doorway.
      const inset=(radius+size)/(dist(a,d)||1);
      const x=Math.floor(((a.x+b.x)/2+inset*(d.x-a.x))/size),y=Math.floor(((a.y+b.y)/2+inset*(d.y-a.y))/size);
      const k=y*cols+x;
      if(x<0||y<0||x>=cols||y>=rows||prev[k]===-2){door.issue='Check space inside the entrance';continue;}
      if(prev[k]===-1){prev[k]=k;queue[tail++]=k;}
    }
    const visit=(k,p)=>{if(prev[k]===-1){prev[k]=p;queue[tail++]=k;}};
    while(head<tail){
      const k=queue[head++];
      if(k%cols)visit(k-1,k);
      if(k%cols<cols-1)visit(k+1,k);
      if(k>=cols)visit(k-cols,k);
      if(k+cols<total)visit(k+cols,k);
    }
    const targets=items.filter(t=>destination(t.o));
    for(const t of targets){
      const edges=planes(t.points),limit=t.solid?pad+size*1.5:0;
      const {left,right,top,bottom}=t.box;
      let winner=-1,best=Infinity;
      // An approach must actually reach the item's edge. An intervening
      // obstacle or a wall may own the nearest open cell instead.
      for(let y=Math.max(0,Math.floor((top-limit)/size));y<rows&&y*size<=bottom+limit;y++)
        for(let x=Math.max(0,Math.floor((left-limit)/size));x<cols&&x*size<=right+limit;x++){
          const k=y*cols+x;
          if(prev[k]<0)continue;
          const p=center(k),d=dist(p,t.center);
          if(d>=best||edges.some(e=>e.x*p.x+e.y*p.y>e.c+limit))continue;
          if(t.solid&&!t.points.some((a,i)=>line(p,a,t.points[(i+1)%t.points.length])<=limit))continue;
          best=d;winner=k;
        }
      t.end=winner;
    }
    function trace(t){
      const path=[];
      for(let k=t.end;k>=0;k=prev[k]){path.push(center(k));if(k===prev[k])break;}
      return path.reverse();
    }
    return {w,h,items,doors,targets,trace,size};
  }
  function open(draft=null){
    const room=draft||ClassroomEngine.fresh();
    const options=filter=>room.objects.map((o,i)=>filter(o)?'<option value="'+i+'">'+esc(ClassroomEngine.title(o))+' #'+(i+1)+'</option>':'').join('');
    const node=ClassroomHome.panel('Furniture clearances',`
      <p>Estimate walking routes and views using ${draft?'this room draft':'the active room'}. Check measurements in person. This planning view cannot certify accessibility.</p>
      <div class="hubBar"><label>Units<select id="clearUnit"><option>cm</option><option>in</option><option>ft</option><option>m</option></select></label>
      <label>Route width and gap limit<input type="number" min="0" id="clearGap" step="any" value="90"></label>
      ${draft?'':'<button data-hub="measure">Room measurements</button>'}</div>
      ${room.physicalRoom?.enabled?`<div class="hubBar">
      <label>Entrance<select id="clearDoor"><option value="-1">Any door</option>${options(o=>o.type==='door')}</select></label>
      <label>Destination<select id="clearSeat">${options(destination)}</select></label>
      <label>Teaching area<select id="clearBoard"><option value="-1">No sightlines</option>${options(screen)}</select></label>
      <label>Eye height (cm)<input type="number" min="1" max="300" step="1" id="clearEye" value="110"></label></div>
      <button data-hub="check">Check routes and views</button>
      <div id="clearPlan"></div>
      <p>Routes lead to the edge of furniture or into an access area. Rotated walls, door swings and furniture footprints affect the result. Narrow turns may need more space. Views use a straight line to the center of a teaching area. Shelves, walls, cabinets and boards count as tall unless a height is specified.</p>`:''}
      <div id="clearResults"></div>`,action=>{
        if(action==='check')return analyze();
        ClassroomHome.close();window.ClassroomDigitalTwinV700.open();
      });
    let unit='cm',rows=measure(room,unit);
    function render(){
      const next=el('clearUnit').value,threshold=el('clearGap');
      if(next!==unit){
        threshold.value=+(Number(threshold.value)*cm[unit]/cm[next]).toFixed(3);
        unit=next;rows=measure(room,unit);
      }
      if(el('clearPlan'))el('clearPlan').textContent='Choose Check routes and views to update the map.';
      el('clearResults').innerHTML=!room.physicalRoom?.enabled?'Enable room measurements and set the dimensions first.':
        '<details><summary>'+rows.filter(r=>r.gap<+threshold.value).length+' of '+rows.length+' gaps below limit</summary>'+rows.map(r=>
        '<p><strong>'+(r.gap<+threshold.value?'Check · ':'')+esc(r.name)+'</strong> · '+r.width.toFixed(2)+' × '+r.depth.toFixed(2)+' '+unit+' · '+r.gap.toFixed(2)+' '+unit+' to '+esc(r.near)+'</p>').join('')+'</details>';
    }
    function analyze(){
      const eye=Number(el('clearEye').value);
      if(eye<1||eye>300)throw Error('Enter an eye height between 1 and 300 cm.');
      const plan=routes(room,+el('clearGap').value*cm[unit],+el('clearDoor').value);
      const {items,targets,doors,w,h}=plan,target=targets.find(t=>t.i===Number(el('clearSeat').value));
      const path=target?plan.trace(target):[],board=items[+el('clearBoard').value],checks=views(items,board,eye);
      const label=t=>esc(t.name),blocked=checks.filter(v=>v.blocked),missed=targets.filter(t=>t.end<0);
      const points=pts=>pts.map(p=>p.x+','+p.y).join(' '),stroke=Math.max(w,h)/300;
      const visible=checks.find(v=>v.seat===target);
      const reach=!doors.length?'Add a door to estimate routes.':!target?'Add a destination.':
        path.length?'Route to '+label(target)+' · '+((path.length-1)*plan.size/cm[unit]).toFixed(1)+' '+unit:'No route found to '+label(target)+'.';
      const title=visible?(visible.blocked?'View obstructed by '+label(visible.blocked):'No view obstruction detected'):'';
      el('hubStatus').textContent='';
      el('clearPlan').innerHTML=`<p role="status"><strong>${reach}</strong> ${title}</p>
        <svg role="img" aria-label="Walking path and selected sightline" viewBox="0 0 ${w} ${h}" style="width:100%;max-height:50vh;background:#f3f6f8">
          ${items.map(t=>`<polygon points="${points(t.points)}" stroke="#38506a" stroke-width="${stroke}" fill="${t===target?'#ffd064':t===board?'#9eafff':t.issue?'#ffaaa3':t.o.type==='door'?'#a2eac7':t.end<0?'#f9c3ba':t.solid?'#b4c6d7':'none'}"/>`).join('')}
          ${visible?`<polyline points="${points([target.center,board.center])}" fill="none" stroke="${visible.blocked?'#ac2520':'#3053aa'}" stroke-dasharray="${stroke*4}" stroke-width="${stroke*2}"/>`:''}
          ${path.length?`<polyline points="${points(path)}" fill="none" stroke="#057455" stroke-width="${stroke*3}" stroke-linejoin="round"/><circle cx="${path[0].x}" cy="${path[0].y}" r="${stroke*4}" fill="#057455"/>`:''}
        </svg>
        <p>Green path from entrance · Gold destination · Dashed sightline · Grid interval ${(plan.size/cm[unit]).toFixed(2)} ${unit}</p>
        ${doors.filter(d=>d.issue).map(d=>'<p>'+label(d)+' · '+esc(d.issue)+'</p>').join('')}
        ${doors.length?'<details><summary>'+missed.length+' of '+targets.length+' destinations without a route</summary>'+missed.map(t=>label(t)).join(', ')+'</details>':''}
        ${board?'<details><summary>'+blocked.length+' of '+checks.length+' views obstructed</summary>'+blocked.map(v=>'<p>'+label(v.seat)+' · '+label(v.blocked)+'</p>').join('')+'</details>':''}`;
    }
    node.oninput=render;render();
    if(room.physicalRoom?.enabled)analyze();
  }
  return {open,measure,routes,views};
})();
