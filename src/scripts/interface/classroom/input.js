  function point(e){
    const svg=$('Paper').querySelector('svg');
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const d=room.canvas.snap?room.canvas.gridSize:1;
    return {x:Math.round(p.x/d)*d,y:Math.round(p.y/d)*d};
  }
  function objectAt(target){
    const g=target?.closest?.('#cpPaper [data-item]');
    return g?room.objects[Number(g.dataset.item)]:null;
  }
  let skipClick=false,transfer=null;
  function down(e){
    skipClick=false;
    if(armed||e.button!==0||!live||!e.isPrimary)return;
    const o=objectAt(e.target);
    if(!o)return;
    if(page==='chart'&&o.assignedStudentId){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,o,moved:false,student:o.assignedStudentId};
      e.target.setPointerCapture(e.pointerId);
      return;
    }
    if(page!=='design')return;
    const extend=multi||e.shiftKey||e.ctrlKey||e.metaKey;
    const items=selected.has(o.id)?current():[...new Set([...(extend?current():[]),...E.linked(room,o)])];
    const ids=new Set(items.map(s=>room.objects.indexOf(s)));
    const nodes=Array.from($('Paper').querySelectorAll('[data-item]')).filter(g=>ids.has(+g.dataset.item)).map(g=>[g,g.getAttribute('transform')]);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,point:point(e),items,nodes,moved:false,o,extend};
    e.target.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    if(drag.student){
      if(!drag.moved){
        const tag=document.createElement('div');
        tag.id='cpFloatingName';tag.textContent=studentDisplay(getStudent(drag.student));
        root.append(tag);drag.moved=true;
      }
      const label=$('FloatingName');
      label.style.left=e.clientX+'px';label.style.top=e.clientY+'px';
      root.querySelector('.drop-here')?.classList.remove('drop-here');
      document.elementFromPoint(e.clientX,e.clientY)?.closest('#cpPaper :is([data-kind=seat],[data-kind=table])')?.classList.add('drop-here');
      return;
    }
    const p=point(e);drag.moved=true;
    drag.dx=p.x-drag.point.x;drag.dy=p.y-drag.point.y;
    for(const [g,tr] of drag.nodes)g.setAttribute('transform',`translate(${drag.dx} ${drag.dy}) ${tr}`);
  }
  function up(e){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(e.type==='pointercancel'){render();return;}
    if(!d.moved)return;
    skipClick=true;
    if(d.student){
      $('FloatingName')?.remove();
      root.querySelector('.drop-here')?.classList.remove('drop-here');
      const o=objectAt(document.elementFromPoint(e.clientX,e.clientY));
      if(!o||o===d.o)return;
      run(()=>{chosen=d.student;assignTo(o);});
      if(chosen)render();
      return;
    }
    for(const [g,tr] of d.nodes)g.setAttribute('transform',tr);
    run(()=>{
      locked(d.items);selected=new Set(d.items.map(o=>o.id));inspected=E.unit(room,d.o).id;
      StudioModel.move(d.items,d.dx,d.dy);adjust(d.items);saveEdit('Move furniture');
    });
  }
  function click(e){
    const b=e.target.closest('[data-cp]');
    if(b&&b.closest('#classroom,#cpPopover,#cpCover')){
      e.preventDefault();run(()=>action(b.dataset.cp));return;
    }
    if(!live||!e.target.closest('#cpPaper')||skipClick)return;
    const o=objectAt(e.target);
    run(()=>{
      if(page==='design'){
        if(armed==='set')return placeSet(point(e));
        if(armed)return placeObject(armed,point(e));
        select(o,multi||e.shiftKey||e.ctrlKey||e.metaKey);render();
      }else if(o)assignTo(o);
      else{chosen='';render();}
    });
  }
  function drop(e){
    if(!transfer||!e.target.closest('#cpPaper'))return;
    e.preventDefault();e.stopPropagation();
    const data=transfer;transfer=null;
    run(()=>{
      if(data.set)return addRoomSet(data.set,point(e));
      if(data.kit)return placeObject(data.kit,point(e));
      if(!data.id)return;
      const o=objectAt(e.target);
      if(!o)return notify('Drop on a desk, table or chair.');
      chosen=data.id;assignTo(o);
    });
  }
  function key(e){
    if(document.querySelector('dialog[open]'))return;
    if(live&&visible()&&!document.querySelector('.modal-backdrop.show')){
      if(drawer&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();action('menu');return;}
      const area=e.target.closest('#cpAreas');
      if(area&&['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
        const options=Array.from(area.querySelectorAll('button')),i=options.indexOf(e.target.closest('button'));
        const next={Home:0,End:options.length-1,ArrowDown:i+1,ArrowUp:i-1}[e.key];
        e.preventDefault();e.stopImmediatePropagation();options[(next+options.length)%options.length].focus();return;
      }
      if(drawer&&e.key==='Tab'){
        const buttons=Array.from(root.querySelectorAll('.cp-rail button,.cp-rail select')).filter(n=>!n.disabled&&n.getClientRects().length);
        if(buttons.length&&e.target===(e.shiftKey?buttons[0]:buttons.at(-1))){
          e.preventDefault();(e.shiftKey?buttons.at(-1):buttons[0]).focus();return;
        }
      }
    }
    if(detail){
      if(e.key==='Escape'&&drawer){action('menu');$('DetailMenu').focus();}
      return;
    }
    if(!live||!visible()||document.querySelector('.modal-backdrop.show')||e.target.closest('textarea,input,select,[contenteditable]'))return;
    if(e.key==='Escape'){reset();render();return;}
    if(page!=='design'||!selected.size)return;
    const shifts={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(!shifts[e.key]&&e.key!=='Delete'&&!(e.key.toLowerCase()==='d'&&(e.metaKey||e.ctrlKey)))return;
    e.preventDefault();e.stopImmediatePropagation();
    run(()=>{
      if(e.key==='Delete')return action('remove');
      if(!shifts[e.key])return duplicate();
      locked(current());
      const d=e.shiftKey?1:room.canvas.gridSize;
      StudioModel.move(current(),...shifts[e.key].map(x=>x*d));adjust(current());saveEdit('Nudge selection');
    });
  }
