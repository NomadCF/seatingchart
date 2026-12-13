// A seating session only touches Room Studio's draft. The caller owns undo and apply.
function createStudioSeating({root, draft, change, draw, say, locked}) {
  const $=id=>root.querySelector('#rs'+id);
  const roster=seatingStudents();
  const seats=()=>draft.objects.filter(o=>o.type==='seat');
  const canSeat=()=>studioAccess('seating') && studioAccess('setup');
  let chosen=null,dragged=null;
  const location=id=>seats().find(s=>s.assignedStudentId===id);
  const active=()=>!$('seat').hidden;
  const current=()=>chosen && location(chosen.id);
  const studentAt=seat=>roster.find(s=>s.id===seat?.assignedStudentId);
  const group=()=>$('Group').value===''?null:state.groups[Number($('Group').value)];
  function render(){
    if(!active() || !canSeat())return;
    const positions=new Map(seats().filter(s=>s.assignedStudentId).map(s=>[s.assignedStudentId,s]));
    const match=rosterMatcher($('Search').value);
    const members=group() && new Set(group().studentIds);
    let seated=0;
    const rows=[];
    roster.forEach((student,index)=>{
      const seat=positions.get(student.id);
      if(seat)seated++;
      if(members&&!members.has(student.id) || !match(student) || $('Waiting').checked&&seat)return;
      const name=studentDisplay(student);
      const status=seat?(locked(seat)?'Locked':'Seated'):'Waiting';
      rows.push(`<button type="button" draggable="true" data-pupil="${index}" aria-pressed="${chosen===student}">
        <span>${escapeHtml(name)}</span><small>${status}</small></button>`);
    });
    $('Progress').textContent=seated+' of '+roster.length+' seated';
    $('Roster').innerHTML=rows.join('') || '<p>'+(roster.length?'No matches. Check the filters.':'Add students in Class Setup first.')+'</p>';
    $('Unseat').disabled=!current()||locked(current());
    $('Chosen').textContent=chosen?studentDisplay(chosen):'Choose a student';
    $('Dest').disabled=!chosen;
    $('Dest').innerHTML='<option value="">Choose a desk…</option>'+seats().map((s,i)=>{
      const zone=draft.zones.find(z=>s.zoneIds.includes(z.id));
      const label=[i+1,zone?.name,s.label,studentAt(s)?studentDisplay(studentAt(s)):(s.assignedStudentId?'Occupied':'Open')].filter(Boolean).join(' · ');
      return `<option value="${i}" ${locked(s)?'disabled':''}>${escapeHtml(label)}</option>`;
    }).join('');
    const findings=evaluateCurrentRuleViolations({includeUnseated:false,seats:ModernizationSuite.buildGeneratorSeats(draft)});
    $('Issues').hidden=!findings.length;
    $('Issues').innerHTML='<summary>Seating alerts ('+findings.length+')</summary>'+findings.map(f=>'<p>'+escapeHtml(f.message)+'</p>').join('');
  }
  function pick(student){
    chosen=student;
    render();draw();
    say(!student?'Choose a student or an occupied desk.':current()&&locked(current())?'This desk is locked. Unlock it in Edit first.':
      current()?'Choose another desk to move or swap students.':'Choose an empty desk.');
  }
  function place(target){
    if(!canSeat() || !active())return;
    if(!target || target.type!=='seat')return say('Select a student desk.');
    if(!chosen){
      if(studentAt(target))pick(studentAt(target));
      else say('Choose a student from the list first.');
      return;
    }
    const from=current();
    if(from===target)return pick(null);
    if(locked(target)||from&&locked(from))return say('Unlock the desk in Edit before moving students.');
    if(target.assignedStudentId&&(!from||!studentAt(target)))return say('That seat is occupied. Choose an empty desk or move its student first.');
    const swap=target.assignedStudentId;
    change(()=>{
      if(from)from.assignedStudentId=swap||null;
      target.assignedStudentId=chosen.id;
      chosen=null;
    });
    say(swap?'Students swapped. Apply room to keep changes.':'Desk assigned. Apply room to keep changes.');
  }
  $('Group').innerHTML='<option value="">All groups</option>'+state.groups.map((g,i)=>`<option value="${i}">${escapeHtml(g.name)}</option>`).join('');
  $('Group').hidden=!state.groups.length;
  for(const id of ['Search','Group','Waiting'])$(id).oninput=()=>pick(null);
  $('Roster').onclick=e=>{
    const b=e.target.closest('[data-pupil]');
    if(b)pick(roster[b.dataset.pupil]===chosen?null:roster[b.dataset.pupil]);
  };
  $('Roster').ondragstart=e=>{
    const b=e.target.closest('[data-pupil]');
    if(!b)return;
    dragged=roster[b.dataset.pupil];
    e.dataTransfer.setData('text/plain','Desk assignment');
    e.dataTransfer.effectAllowed='move';
  };
  $('Roster').ondragend=()=>{dragged=null;};
  $('Floor').ondragover=e=>{if(active()&&dragged)e.preventDefault();};
  $('Floor').ondrop=e=>{
    if(!active()||!dragged)return;
    e.preventDefault();
    const target=draft.objects[e.target.closest('[data-piece]')?.dataset.piece];
    pick(dragged);dragged=null;place(target);
  };
  $('Dest').onchange=()=>{if($('Dest').value!=='')place(seats()[$('Dest').value]);};
  $('Unseat').onclick=()=>{
    const seat=current();
    if(!canSeat()||!seat||locked(seat))return;
    change(()=>{seat.assignedStudentId=null;chosen=null;});
  };
  return {render,place,active,current,reset(){chosen=dragged=null;}};
}
