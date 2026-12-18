  const exampleNames=names.slice(0,3).map(esc).join('\n');
  function fillControl(id,label='Fill order'){
    const order=FillOrder.current();
    return `<label class="cp-fill-order">${label}<select id="cp${id}" data-version="${ClassroomState.stamp()}"
      title="Student needs, restrictions and locked seats take priority over fill order.">
      ${FillOrder.options.map(([key,name])=>option(key,name,order)).join('')}</select></label>`;
  }
  // Count the same physical positions the engine uses. A destination filter
  // changes the available desks, never the row's starting position.
  function spacingInfo(layout,mode,filter=null){
    const info=FillOrder.protect(E.rules(layout));
    const skippedIds=FillOrder.skipped(info,mode,layout.canvas.frontSide);
    const present=new Set(seatingStudents().map(s=>s.id));
    let available=0,skipped=0,fixed=0;
    info.forEach(d=>{
      if(filter&&!filter.target.has(d.id))return;
      const skip=skippedIds.has(d.id);
      if(d.manual||d.assignedStudentId&&(filter||!present.has(d.assignedStudentId))){
        if(skip&&d.assignedStudentId)fixed++;
      }else if(skip)skipped++;
      else available++;
    });
    const capacity=quantity(available,filter?'open seat':'seat')+' in the pattern · '+skipped+' skipped.';
    const retained=fixed?quantity(fixed,'occupied seat')+(fixed===1?' stays':' stay')+' outside the pattern.':'';
    return {capacity,retained,skipped};
  }
  function spacingHint(mode,layout,filter=null){
    if(!FillOrder.spaced(mode))return '';
    const {capacity,retained}=spacingInfo(layout,mode,filter);
    const zigzag=mode==='zigzag';
    const example=Array.from({length:27},(_,i)=>{
      const row=Math.floor(i/9),col=i%9;
      const used=(col+(zigzag?row:0))%2===0;
      return `<rect x="${col*11+1}" y="${row*11+1}" width="8" height="8" rx="2" stroke="currentColor" fill="${used?'currentColor':'none'}" opacity="${used?1:.4}"/>`;
    }).join('');
    return `<div class="cp-spacing"><svg viewBox="0 0 99 33" aria-hidden="true">${example}</svg>
      <div><strong>${zigzag?'Start at the second desk in every other row.':'Use desks 1, 3, 5 and so on in each row.'}</strong>
      <small>${capacity} ${retained}</small></div></div>`;
  }
  function showSpacing(mode,layout,filter=null){
    const hint=$('Spacing');
    hint.hidden=!FillOrder.spaced(mode);
    hint.innerHTML=spacingHint(mode,layout,filter);
  }
  const spacingSlot='<div id="cpSpacing" aria-live="polite" hidden></div>';
  function seatOptions(){
    toolMenu('Seat options',['today','plans','generate','section-requirements','needOrder','nav-review','clearSeats'],
      `${fillControl('MenuFillOrder','Fill order for this class')}${spacingSlot}
      <p>Choose the order for future placements. Needs, restrictions and locks still apply.</p>
      <small>Every other seat leaves gaps in each row. Zigzag offsets alternate rows by one desk. If students do not fit, review who would wait before using skipped seats.</small>`);
    const select=$('MenuFillOrder');
    showSpacing(select.value,room);
    select.onchange=()=>run(()=>saveFillOrder(select));
  }
  function saveFillOrder(select){
    const order=FillOrder.normalize(select.value);
    try{
      guard();
      ClassroomState.change(select.dataset.version,'seating','Change seat fill order',()=>activeClassRecord().fillOrder=order);
    }finally{
      select.value=FillOrder.current();
      if(select===$('MenuFillOrder'))showSpacing(select.value,room);
    }
    render();
    if(select===$('MenuFillOrder'))select.dataset.version=ClassroomState.stamp();
    else $('FillOrder')?.focus({preventScroll:true});
    const hint=FillOrder.spaced(order)?spacingInfo(room,order).capacity:'Needs and locks come first.';
    notify(FillOrder.label()+' saved. Use Shuffle seats to apply. '+hint);
  }
  function starterRoom(count,mode){
    if(!start)return room;
    const places=FillOrder.spaced(mode)?count*2:count;
    return E.template('rows',Math.max(6,Math.min(places,240)));
  }
  function addNames(){
    modal('Add students',`<p>Enter one student per line. Use First Last or Last, First.</p>
      <label>Student names<textarea id="cpPaste" rows="7" placeholder="${exampleNames}" autocomplete="off"></textarea></label>
      ${field('Grade','Grade for this list (optional)','','maxlength="30"')}
      ${fillControl('AddFillOrder','Fill order for Add & seat only')}${spacingSlot}
      <small>Add & seat shuffles all unlocked seats. Student needs and restrictions come first.</small>
      <div class="cp-actions">${btn('import','Import file','share')}${btn('append','Add only')}${btn('append-assign','Add & seat','shuffle','primary')}</div>`);
    const select=$('AddFillOrder');
    const update=()=>showSpacing(select.value,starterRoom(listNames('Paste').length,select.value));
    select.onchange=update;
    if(start)$('Paste').oninput=()=>{if(FillOrder.spaced(select.value))update();};
    update();
  }
  function parseStudent(name,grade){
    const parts=name.split(/\s+/),comma=name.indexOf(',');
    return normalizeStudent(comma>=0?{firstName:name.slice(comma+1),lastName:name.slice(0,comma),grade}:
      {firstName:parts.shift(),lastName:parts.join(' '),grade});
  }
  function populate(auto){
    guard();
    const select=$('AddFillOrder');
    ClassroomState.assertCurrent(select.dataset.version,'setup');
    const next=listNames('Paste').map(n=>parseStudent(n,$('Grade').value)).filter(s=>s.firstName||s.lastName);
    if(!next.length)throw Error('Enter at least one name.');
    const layout=starterRoom(next.length,auto?select.value:'random');
    if(auto&&E.seats(layout).length)return placeStudents(select,layout,null,next);
    E.commit(layout,'Add students',start,next);
    start=false;
    dismiss();renderAll();go('chart');
    if(auto)notify('Students added to the waiting list. Add desks or tables in Room designer first.');
  }
  function shuffleSeats(){
    if(!seatList().length)throw Error('Add desks or tables in Room designer first.');
    return placeStudents($('FillOrder'),room);
  }

  // Keep the user's form and the reviewed layouts intact until a choice is
  // made. Re-running a shuffle on confirmation could displace someone else.
  function reviewSpacing(title,html,choices){
    const form=$('Popover')?.querySelector('.cp-dialog');
    const oldTitle=$('DialogTitle')?.textContent;
    let previous;
    if(form){
      $('Error').hidden=true;
      previous=document.createDocumentFragment();
      for(const node of [...form.childNodes])if(node!==form.firstElementChild&&node!==$('Error'))previous.append(node);
      $('DialogTitle').textContent=title;
    }else modal(title,'');
    const section=document.createElement('section');
    section.className='cp-spacing-review';
    section.innerHTML=html+`<div class="cp-actions"><button type="button" id="cpCancelFill">${form?'Back':'Cancel'}</button></div>`;
    $('Error').before(section);
    $('CancelFill').onclick=()=>{
      if(!form)return dismiss();
      section.replaceWith(previous);
      $('DialogTitle').textContent=oldTitle;
      $('Error').hidden=true;
      ($('WaitingFillOrder')||$('AddFillOrder'))?.focus();
    };
    for(const [id,apply] of choices)$(id).onclick=()=>run(apply);
    $('CancelFill').focus({preventScroll:true});
    section.parentElement.scrollTop=0;
  }
  function placeStudents(select,layout,filter=null,additions=[]){
    guard();
    const stamp=select.dataset.version,mode=select.value,spaced=FillOrder.spaced(mode);
    const adding=!!additions.length,geometry=adding&&start;
    ClassroomState.assertCurrent(stamp,'seating');
    const roster=filter?seatingStudents().filter(s=>filter.ids.has(s.id)):[...seatingStudents(),...additions];
    const seatsByStudent=l=>new Map(E.seats(l).filter(d=>d.assignedStudentId).map(d=>[d.assignedStudentId,d.id]));
    const before=seatsByStudent(layout);
    const spacing=spaced?spacingInfo(layout,mode,filter):null;
    function draft(allowSkipped){
      const next=deepClone(layout);
      E.arrange(next,filter,null,mode,allowSkipped,additions);
      const after=seatsByStudent(next);
      const waiting=roster.filter(s=>!after.has(s.id)),displaced=waiting.filter(s=>before.has(s.id));
      const placed=roster.length-waiting.length;
      const {gaps,overflow}=FillOrder.exceptions(next,mode);
      const summary=filter?placed+' placed · '+waiting.length+' still waiting.':
        placed+' of '+roster.length+' seated · '+waiting.length+' waiting.';
      return {next,waiting,displaced,placed,gaps,overflow,summary};
    }
    const strict=draft(false);
    function commit(plan){
      guard();
      ClassroomState.assertCurrent(stamp,'seating');
      if(adding)ClassroomState.assertCurrent(stamp,'setup');
      const label=adding?'Add and seat students':filter?'Seat waiting students':'Shuffle seats';
      E.commit(plan.next,label,geometry,additions);
      start=false;chosen='';dismiss();
      if(adding){renderAll();go('chart');}else render();
      const message=[plan.summary];
      if(spaced){
        if(spacing.retained)message.push(spacing.retained);
        if(plan!==strict)message.push('Used '+quantity(plan.overflow-strict.overflow,'skipped seat')+' this time.');
        else message.push(quantity(spacing.skipped,'skipped seat')+' left open.');
      }else if(plan.gaps)message.push(quantity(plan.gaps,'earlier seat')+' left open to respect needs, restrictions or locks.');
      const checks=E.alerts(plan.next).length;
      if(checks)message.push('Review '+quantity(checks,'seating alert')+'.');
      notify(message.join(' '));
    }
    if(!strict.displaced.length&&(!spaced||!strict.waiting.length)){
      if(filter&&!strict.placed)throw Error('No suitable open places here. Choose another area or check the requirements.');
      return commit(strict);
    }
    const extra=spacing?.skipped?draft(true):null;
    const choices=[];
    function card(plan,id,label){
      const lost=plan.displaced;
      const changed=ClassroomState.compare(layout,plan.next).moved;
      const canApply=plan.placed||adding;
      if(canApply)choices.push([id,()=>commit(plan)]);
      return `<article><strong>${plan.summary}</strong>
        ${lost.length?`<p>Moving to the waiting list · ${esc(lost.map(studentDisplay).join(', '))}</p>`:''}
        <small>${changed?quantity(changed,'student')+' changing seats. ':''}${plan===strict?'':'Uses '+quantity(plan.overflow-strict.overflow,'skipped seat')+' for this placement only.'}</small>
        ${canApply?`<button type="button" id="cp${id}" class="${plan===strict?'primary':''}">${label}</button>`:''}</article>`;
    }
    const offer=extra&&extra.overflow>strict.overflow&&extra.placed>strict.placed;
    const title=spaced?FillOrder.label(mode):'Review seat changes';
    const intro=adding?'Add '+quantity(additions.length,'student')+' and shuffle unlocked seats. ':filter?'Existing assignments stay in place. ':'';
    reviewSpacing(title,`${spaced?spacingHint(mode,layout,filter):''}
      <p>${intro}Some students need a suitable place. ${filter?'Try another area':'Add desks in Room designer'} or review needs and locks.</p>
      ${card(strict,'KeepSpacing',spaced?'Keep spacing':'Apply shuffle')}
      ${offer?card(extra,'UseSkipped','Use skipped seats once'):''}
      <small>Undo restores the previous ${adding?'roster and ':''}seating chart.</small>`,choices);
  }
  function loadLayout(kind,sample=false){
    guard();
    if(sample&&state.students.length)throw Error('Use an empty class for sample data.');
    if(sample)return reviewSampleData(()=>applyLayout(kind,true),{dashboard:true});
    applyLayout(kind,false);
  }
  function applyLayout(kind,sample){
    guard();
    const l=E.template(kind);
    if(!start&&!sample){
      if(room.objects.some(o=>E.fixed(room,o)||o.anchorGroupIds?.length||o.comment))throw Error('Save a copy and clear locks, reservations and comments before replacing this room.');
      if(!window.confirm('Replace the active room and clear seat assignments? Your students and groups will stay in this class.'))return;
    }
    for(const key of ['activityLayouts','stationRotations','testingMode','physicalRoom','zones'])l[key]=room[key];
    const people=sample?names.map(n=>parseStudent(n,'5')):[];
    if(sample)E.seats(l).forEach((s,i)=>s.assignedStudentId=people[i].id);
    E.commit(l,'Create room',true,people);
    newRooms.add(activeId);
    start=false;dismiss();renderAll();go(kind==='empty'||page==='design'?'design':'chart');
  }
