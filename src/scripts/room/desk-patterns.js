  function roomSize(){
    const c=room.canvas;
    modal('Room settings',`<p>Use the same units as the furniture. A standard desk is 188 × 130. Set the physical scale under Room measurements.</p>
      <div class="cp-duo">${field('RoomW','Width',c.width,num+' min="400" max="10000"')}${field('RoomH','Depth',c.height,num+' min="300" max="10000"')}</div>
      <label>Front of room<select id="cpFront">${['top','right','bottom','left'].map(v=>option(v,v[0].toUpperCase()+v.slice(1),c.frontSide)).join('')}</select></label>
      ${field('Step','Snap spacing',c.gridSize,num+' min="5" max="80"')}${check('Snap','Snap furniture to grid',c.snap)}
      <div class="cp-actions">${btn('twin','Room measurements','design')}${btn('resize','Apply','check','primary')}</div>`);
  }
  function resize(){
    const c=room.canvas;
    for(const id of ['RoomW','RoomH','Step'])if(!$(id).value||!$(id).reportValidity())throw Error('Check the room dimensions and grid spacing.');
    Object.assign(c,{width:Number($('RoomW').value),height:Number($('RoomH').value),frontSide:$('Front').value,gridSize:Number($('Step').value),snap:$('Snap').checked});
    if(room.objects.length){
      const b=StudioModel.bounds(room.objects);
      if(b.right>c.width+.01||b.bottom>c.height+.01)throw Error('Move items inside the new room before shrinking it.');
    }
    saveEdit('Resize room');dismiss();
  }

  function patternDialog(){
    modal('Place a set of desks',`<p>Pick an arrangement, then tap the floor. The desks stay selected so you can move, rotate or copy them together.</p>
      <label>Arrangement<select id="cpPattern">${Object.entries(StudioModel.patterns).filter(([id])=>id!=='pod').map(([id,name])=>option(id,name,'row')).join('')}</select></label>
      <div class="cp-duo">${field('Quantity','Desks',4,num+' min="2" max="36"')}${field('Angle','Rotation (°)',0,num)}</div>
      <label>Spacing<select id="cpGap">${[16,36,65,110].map((n,i)=>option(n,['Close','Standard','Wide','Extra wide'][i],36)).join('')}</select></label>
      ${btn('armSet','Choose location','move','primary')}`);
  }
  function armSet(){
    const n=Number($('Quantity').value),a=Number($('Angle').value);
    if(!Number.isInteger(n)||n<2||n>36||!Number.isFinite(a))throw Error('Choose 2 to 36 desks and a rotation in degrees.');
    const items=StudioModel.pattern($('Pattern').value,n,Number($('Gap').value));
    StudioModel.turn(items,a%360);
    const b=StudioModel.bounds(items);
    if(b.width>room.canvas.width||b.height>room.canvas.height)throw Error('This set needs more room. Try a different arrangement or fewer desks.');
    select(null);batch=items;armed='set';dismiss();render();
  }
  function placeSet(p){
    guard();
    if(!batch||!StudioModel.place(batch,p,room.canvas))throw Error('This set needs more room.');
    selected=new Set(batch.map(o=>o.id));inspected=batch[0].id;
    for(const item of batch){
      item.zIndex=room.objects.length+1;
      room.objects.push(item);
    }
    batch=null;armed='';saveEdit('Place desks');
  }
