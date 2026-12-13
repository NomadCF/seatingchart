const RoomClearance=(()=>{
  const cm={cm:1,m:100,in:2.54,ft:30.48};
  function measure(room,unit){
    const m=room.physicalRoom;
    if(!m?.enabled)return [];
    const x=m.width*cm[m.unit]/room.canvas.width/cm[unit],y=m.height*cm[m.unit]/room.canvas.height/cm[unit];
    const items=StudioModel.units(room).map(group=>group.filter(StudioModel.solid)).filter(g=>g.length)
      .map(g=>({box:StudioModel.bounds(g),name:ClassroomEngine.title(g[0])}));
    return items.map(({box:a,name},i)=>{
      let gap=Math.min(a.left*x,(room.canvas.width-a.right)*x,a.top*y,(room.canvas.height-a.bottom)*y),near='wall';
      items.forEach(({box:b,name:other},j)=>{
        if(i===j)return;
        const d=Math.hypot(Math.max(0,a.left-b.right,b.left-a.right)*x,Math.max(0,a.top-b.bottom,b.top-a.bottom)*y);
        if(d<gap){gap=d;near=other+' #'+(j+1);}
      });
      return {name:name+' #'+(i+1),width:a.width*x,depth:a.height*y,gap,near};
    }).sort((a,b)=>a.gap-b.gap);
  }
  function open(){
    const room=ClassroomEngine.fresh(),esc=escapeHtml;
    const node=ClassroomHome.panel('Furniture clearances',`
      <p>Estimated edge gaps for solid furniture and grouped items. Rotated items use bounding boxes. Verify paths in the physical room.</p>
      <div class="hubBar"><label>Units<select id="clearUnit"><option>cm</option><option>in</option><option>ft</option><option>m</option></select></label>
      <label>Highlight gaps below<input type="number" min="0" id="clearGap" step="any" value="90"></label>
      <button data-hub="measure">Room measurements</button></div><div id="clearResults"></div>`,()=>{
        ClassroomHome.close();window.ClassroomDigitalTwinV700.open();
      });
    let unit='cm';
    function render(){
      const next=el('clearUnit').value,threshold=el('clearGap');
      if(next!==unit)threshold.value=+(Number(threshold.value)*cm[unit]/cm[next]).toFixed(3);
      unit=next;
      const rows=measure(room,unit);
      el('clearResults').innerHTML=!room.physicalRoom?.enabled?'Enable room measurements and set the dimensions first.':
        '<p>'+rows.filter(r=>r.gap<+threshold.value).length+' of '+rows.length+' below threshold</p>'+rows.map(r=>
        '<p><strong>'+(r.gap<+threshold.value?'Check · ':'')+esc(r.name)+'</strong> · '+r.width.toFixed(2)+' × '+r.depth.toFixed(2)+' '+unit+' · '+r.gap.toFixed(2)+' '+unit+' to '+esc(r.near)+'</p>').join('');
    }
    node.oninput=render;render();
  }
  return {open,measure};
})();
