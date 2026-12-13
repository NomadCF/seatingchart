  function studentList(){
    const enrolled=seatingStudents(),match=rosterMatcher(query);
    const g=state.groups.find(g=>g.id===groupFilter);
    const places=new Map(seatList().map((s,i)=>[s.assignedStudentId,i]));
    const people=enrolled.filter(s=>match(s)&&(!g||g.studentIds.includes(s.id))&&(!onlyWaiting||!places.has(s.id)));
    people.sort((a,b)=>Number(places.has(a.id))-Number(places.has(b.id)));
    return people.map(s=>{
      const i=state.students.indexOf(s),index=places.get(s.id),name=studentDisplay(s);
      return `<div class="cp-student-row"><button draggable="true" type="button" data-pupil="${i}" data-cp="pick-${i}" aria-pressed="${chosen===s.id}">
        <i>${esc((s.firstName[0]||'')+(s.lastName[0]||'')||name.slice(0,2))}</i><b>${esc(name)}</b><small>${index===undefined?'Waiting':'#'+(index+1)}</small></button>
        <button type="button" class="cp-needs" data-cp="needs-${i}" aria-label="Edit seating needs for ${esc(name)}">Needs</button></div>`;
    }).join('')||'<p class="cp-muted">'+(enrolled.length?'No matches. Check filters or attendance.':'No students yet. Paste names to begin.')+'</p>';
  }
  function rosterPanel(){
    const pupil=getStudent(chosen),s=pupil&&assigned(chosen);
    const targetList=pupil?`<div class="cp-target"><b>${esc(studentDisplay(pupil))}</b><select id="cpTarget" aria-label="Choose a desk or table"><option value="">Choose a desk or table…</option>${room.objects.map((o,i)=>o.type==='table'||o.type==='seat'?option(i,o.type==='table'?E.title(o)+' · '+E.chairs(room,o).filter(s=>!s.assignedStudentId&&!E.fixed(room,s)).length+' open':'#'+(seatList().indexOf(o)+1)+' · '+(E.tableOf(room,o)?.label||o.label||'Desk')+(o.assignedStudentId?' · Occupied':'')):'').join('')}</select>
      <div class="cp-actions">${btn('needs-'+state.students.indexOf(pupil),'Needs')}${btn('seatReview','Alternatives')}${s?btn('unseat','Unseat')+btn('pin',E.fixed(room,s)?'Unlock':'Lock','',''):''}${ib('cancel','close','Stop placing')}</div></div>`:'';
    return `<div class="cp-between"><h2>Students</h2>${ib('add','plus','Add students')}</div>
      ${targetList}${find('Filter','Name, ID or grade')}${state.groups.length?'<select id="cpGroup" aria-label="Filter by group"><option value="">All groups</option>'+state.groups.map(g=>option(g.id,g.name,groupFilter)).join('')+'</select>':''}
      ${check('Waiting','Waiting only',onlyWaiting)}<div id="cpList">${studentList()}</div>
      ${state.students.length?'<div class="cp-between">'+btn('fill','Seat waiting','shuffle','primary')+ib('today','students','Attendance')+'</div>':btn('add','Paste names','plus','primary')}`;
  }
  function palette(){
    const o=get(inspected);
    if(o)return inspector(o);
    return `<div class="cp-between"><h2>Furniture</h2>${ib('roomSize','settings','Room settings')}</div>
      <div class="cp-muted">Drag an item or tap it, then tap the floor.</div>
      ${btn('designer','Item designer','design')}${btn('deskSet','Add a set of desks','plus')}<div class="cp-catalog">${StudioModel.furnitureGroups().map(([label,types])=>'<h3>'+esc(label)+'</h3><div>'+types.map(k=>
        `<button type="button" draggable="true" data-kit="${k}" data-cp="kit-${k}" aria-pressed="${armed===k}">${F.miniature(k)}<span>${esc(StudioModel.furniture(k)[0])}</span></button>`).join('')+'</div>').join('')}</div>${btn('roomSize','Room settings','settings')}`;
  }
  const num='type="number" step="1"';
  function inspector(o){
    const t=o.type==='table',s=o.type==='seat',members=E.chairs(room,o);
    const locks=[...selected].some(id=>get(id)&&E.fixed(room,get(id)));
    const unit=E.linked(room,o),extras=unit.filter(a=>!['table','seat'].includes(a.type));
    const many=selected.size!==unit.length||[...selected].some(id=>!unit.some(a=>a.id===id));
    const tables=current().filter(a=>a.type==='table');
    const canAttach=many&&tables.length===1&&current().some(a=>!['table','seat'].includes(a.type))&&current().every(a=>a.type!=='seat'||a.tableRef===tables[0].id);
    const attached=t&&!many?extras.map(a=>`<div class="cp-between cp-attached"><span>${esc(E.title(a))}</span>${btn('detach-'+room.objects.indexOf(a),'Detach','','',locks?'disabled':'')}</div>`).join(''):'';
    return `<div class="cp-between"><h2>${many?'Selection':esc(StudioModel.furniture(o.type)?.[0]||'Object')}</h2>${ib('clear','close','Back to furniture')}</div>
      ${!many?btn('customize','Customize item','design','',locks?'disabled':''):''}
      <div class="cp-fields">
      ${many?selected.size+' objects selected':field('Label','Name',o.label,'maxlength="60"')+
        (t?`<div class="cp-duo">${field('Capacity','Capacity',members.length||4,num+' min="1" max="16"')}<label>Shape<select id="cpShape">${option('rect','Rectangle',o.shape)}${option('round','Round',o.shape)}</select></label></div>
         <small>${members.filter(m=>m.assignedStudentId).length} seated · 1–16 places</small>`:'')+
        (t||s?`<label>Surface height<select id="cpHeight">${option('standard','Standard',o.surface)}${option('high','High top',o.surface)}</select></label>
          ${check('ADA','Accessible (ADA)',o.accessible)}<small>Mark only places you’ve checked for access.</small>`:'')+
        `<div class="cp-duo">${field('W','Width',Math.round(o.width),num)}${field('H','Depth',Math.round(o.height),num)}</div>
        ${field('Degrees','Rotation (°)',Math.round(o.rotation),num)}
        ${btn('update','Apply changes','check','primary',locks?'disabled':'')}`}
        ${canAttach?btn('attach','Attach to '+esc(E.title(tables[0])),'groups','primary',locks?'disabled':''):''}
        ${t&&!many?`<small>This table moves with ${quantity(members.length,'chair')}${extras.length?' and '+quantity(extras.length,'attached item'):''}.</small>${attached}${btn('addLink','Attach an item','plus','',locks?'disabled':'')}`:''}
        <div class="cp-duo">${btn('pin',locks?'Unlock':'Lock','lock')}${btn('copy','Copy','copy')}</div>
        ${[...selected].some(id=>get(id)?.type==='seat')?btn('zone','Create zone','groups'):''}
        ${btn('remove','Remove','trash','cp-danger')}
      </div>`;
  }
