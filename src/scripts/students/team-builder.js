// Teams are ordinary planner groups. A split adds groups, leaving source membership intact.
const TeamBuilder = (() => {
  let dialog,roster,source,chosen,teams,signature;
  const $=id=>dialog.querySelector('#tb'+id);
  const options=items=>items.map((s,i)=>`<option value="${i}">${escapeHtml(s.name)}</option>`).join('');
  function fingerprint(){return JSON.stringify([state.activeClassId,state.students,state.groups,state.zones,state.todaySession]);}
  function open(){
    if(dialog || !studioAccess('setup'))return;
    signature=fingerprint();
    roster=state.students.filter(s=>!s.archived);
    chosen=new Set();teams=[];source=state.groups;
    dialog=document.createElement('div');dialog.id='teamBuilder';dialog.className='modal-backdrop show no-print';
    dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','tbTitle');
    dialog.innerHTML=`<div class="modal tb-shell">
      <div class="rs-head"><strong id="tbTitle">Split into groups</strong><span id="tbCount"></span>
      <button type="button" id="tbCancel" data-dialog-close>Cancel</button><button type="button" id="tbSave" class="rs-primary">Create groups</button></div>
      <div class="tb-body"><section><h3>1. Choose students</h3>
      <label>Start with<select id="tbSource"><option value="">Whole roster</option>${options(source)}</select></label>
      <input type="search" id="tbSearch" placeholder="Name, ID or grade: 5" aria-label="Search by name, ID or grade" autocomplete="off">
      <div class="rs-two"><label>Grade<select id="tbGrade"><option value="">All grades</option>${[...new Set(roster.map(s=>s.grade).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true})).map(g=>`<option>${escapeHtml(String(g))}</option>`).join('')}</select></label>
      <label>Seating needs<select id="tbNeed"><option value="">All</option><option value="any">Any need</option><option value="front">Front</option><option value="aisle">Aisle</option><option value="ada">Accessible</option><option value="high">High top</option><option value="standard">Standard height</option><option value="nearTeacher">Near teacher</option><option value="awayDoor">Away from door</option><option value="awayWindow">Away from window</option></select></label></div>
      <label class="rs-check"><input id="tbToday" type="checkbox" checked> Exclude today’s absences</label>
      <div class="rs-two"><button type="button" id="tbSelect">Select matches</button><button type="button" id="tbClear">Clear selection</button></div>
      <div id="tbList"></div></section>
      <section><h3>2. Preview the groups</h3>
      <label>Group name<input id="tbName" maxlength="48" value="Team"></label>
      <div class="rs-two"><label>Group count<input id="tbQuantity" type="number" min="1" max="30" value="2"></label>
      <label>Seating rule<select id="tbRule"><option value="together">Sit together</option><option value="avoid">Keep apart</option><option value="spread">Spread out</option><option value="front">Near front</option><option value="back">Near back</option><option value="nearTeacher">Near teacher</option><option value="nearBoard">Near board</option></select></label></div>
      <p>Change a student’s group with the number beside their name. Existing groups and seats stay in place.</p>
      <div class="rs-two"><button type="button" id="tbReset">Rebalance</button><button type="button" id="tbLink">Match tables</button></div>
      <div id="tbPreview"></div><div id="tbNotice" role="status"></div>
      </section></div></div>`;
    document.body.append(dialog);
    dialog.querySelector('#tbCancel').onclick=close;
    $('Save').onclick=save;
    $('Source').onchange=()=>{chosen.clear();list();split();};
    for(const id of ['Grade','Need','Search'])$(id).oninput=list;
    $('Today').onchange=()=>{
      if($('Today').checked)for(const s of roster)if(absent(s))chosen.delete(s.id);
      list();split();
    };
    $('Quantity').oninput=()=>split(true);
    $('Reset').onclick=()=>split(true);
    $('Name').oninput=preview;
    $('Link').onclick=()=>{
      const seats=state.layoutMode==='freeform'?state.freeformLayout.objects:Object.values(state.cells);
      const areas=state.zones.map((z,i)=>({i,name:z.name,size:seats.filter(o=>o.type==='seat'&&o.zoneIds?.includes(z.id)).length}))
        .filter(z=>/^table [0-9]+$/i.test(z.name)&&z.size).sort((a,b)=>a.size-b.size);
      const matches=new Map();
      for(const t of [...teams].sort((a,b)=>b.members.length-a.members.length)){
        const at=areas.findIndex(z=>z.size>=t.members.length);
        if(at<0){$('Notice').textContent='Create a table zone for each group with enough desks, or choose zones manually.';return;}
        matches.set(t,String(areas.splice(at,1)[0].i));
      }
      teams.forEach(t=>t.zone=matches.get(t));
      preview();
    };
    $('Select').onclick=()=>{matches().forEach(s=>chosen.add(s.id));list();split();};
    $('Clear').onclick=()=>{chosen.clear();list();split();};
    $('List').onchange=e=>{
      const id=roster[Number(e.target.dataset.index)].id;
      if(e.target.checked)chosen.add(id);else chosen.delete(id);
      split();
    };
    $('Preview').onchange=e=>{
      const row=e.target.dataset.team;
      if(row===undefined)return;
      const id=roster[Number(e.target.dataset.person)].id;
      teams[row].members=teams[row].members.filter(s=>s.id!==id);
      teams[Number(e.target.value)].members.push(roster[Number(e.target.dataset.person)]);
      preview();
    };
    list();split();DialogManager.synchronize();
  }
  const absent=s=>todaySessionActive() && state.todaySession.absentStudentIds?.includes(s.id);
  function matches(){
    const group=source[$('Source').value],grade=$('Grade').value,need=$('Need').value;
    const match=rosterMatcher($('Search').value);
    return roster.filter(s=>{
      if(group&&!group.studentIds.includes(s.id) || grade&&String(s.grade)!==grade || !match(s) || $('Today').checked&&absent(s))return false;
      const rules=effectiveStudentRequirements(s);
      if(need==='high'||need==='standard')return rules.surface===need;
      const value=rules[need];
      return !need || (need==='any'?hasSeatingNeeds(s):!!value&&value!=='none');
    });
  }
  function list(){
    const found=matches();
    $('Select').textContent='Select matches ('+found.length+')';
    $('Select').disabled=!found.length;
    $('List').innerHTML=found.map(s=>`<label class="rs-check"><input type="checkbox" data-index="${roster.indexOf(s)}" ${chosen.has(s.id)?'checked':''}>${escapeHtml(studentDisplay(s))}<small>${s.grade?'Grade '+escapeHtml(String(s.grade)):''}</small></label>`).join('')||'<p>No matches. Check your filters or add students first.</p>';
  }
  function split(reset=false){
    const count=Math.max(1,Math.min(30,Math.floor(Number($('Quantity').value)||1),chosen.size));
    const previous=teams;
    teams=Array.from({length:count},(_,i)=>({members:[],zone:previous[i]?.zone||''}));
    const placed=new Set();
    if(!reset)previous.slice(0,count).forEach((team,i)=>{
      for(const student of team.members)if(chosen.has(student.id)){
        teams[i].members.push(student);placed.add(student.id);
      }
    });
    for(const student of roster)if(chosen.has(student.id)&&!placed.has(student.id)){
      const smallest=teams.reduce((best,t)=>t.members.length<best.members.length?t:best);
      smallest.members.push(student);
    }
    preview();
  }
  function name(i){return $('Name').value.trim()+(teams.length>1?' '+(i+1):'');}
  function preview(){
    $('Count').textContent=chosen.size+' selected';
    $('Reset').disabled=$('Link').disabled=!chosen.size;
    $('Clear').disabled=!chosen.size;
    $('Save').disabled=!chosen.size||!$('Name').value.trim()||teams.some(t=>!t.members.length);
    $('Notice').textContent=chosen.size && teams.some(t=>!t.members.length)?'Move a student into each empty group or reduce the group count.':'';
    $('Preview').innerHTML=chosen.size?teams.map((t,i)=>`<article><strong>${escapeHtml(name(i))} · ${t.members.length}</strong>
      <select data-area="${i}" aria-label="Optional zone for group ${i+1}"><option value="">No assigned zone</option>${options(state.zones)}</select>
      ${t.members.map(s=>`<label class="tb-member">${escapeHtml(studentDisplay(s))}<select aria-label="Move ${escapeHtml(studentDisplay(s))} to group" data-team="${i}" data-person="${roster.indexOf(s)}">${teams.map((_,j)=>`<option value="${j}" ${j===i?'selected':''}>${j+1}</option>`).join('')}</select></label>`).join('')}</article>`).join(''):'<p>Select students to preview their groups. Search filters only change the list on the left.</p>';
    dialog.querySelectorAll('[data-area]').forEach(node=>{
      const team=teams[node.dataset.area];node.value=team.zone;node.onchange=()=>{team.zone=node.value;capacity();};
    });
    capacity();
  }
  function capacity(){
    if(!chosen.size||teams.some(t=>!t.members.length))return;
    const seats=state.layoutMode==='freeform'?state.freeformLayout.objects:Object.values(state.cells);
    const warnings=[];
    state.zones.forEach((zone,i)=>{
      const needed=teams.filter(t=>t.zone===String(i)).reduce((n,t)=>n+t.members.length,0);
      if(!needed)return;
      const available=seats.filter(s=>s.type==='seat'&&s.zoneIds?.includes(zone.id)).length;
      if(needed>available)warnings.push(zone.name+' has '+available+' desks for '+needed+' students.');
    });
    const byZone=new Map();
    for(const t of teams)if(t.zone!==''){
      const id=state.zones[t.zone].id;
      if(!byZone.has(id))byZone.set(id,[]);
      byZone.get(id).push(...t.members);
    }
    // Use a matching check because a desk can be in more than one zone.
    if(!warnings.length && byZone.size>1){
      const choices=new Map([...byZone.keys()].map(id=>[id,seats.filter(s=>s.type==='seat'&&s.zoneIds?.includes(id))]));
      const assigned=new Map();
      function allocate(id,seen){
        for(const seat of choices.get(id)){
          if(seen.has(seat))continue;
          seen.add(seat);
          if(!assigned.has(seat)||allocate(assigned.get(seat),seen)){assigned.set(seat,id);return true;}
        }
        return false;
      }
      let missing=0;
      for(const [id,members] of byZone)for(const student of members)if(!allocate(id,new Set()))missing++;
      if(missing)warnings.push('Overlapping zones need '+missing+' more distinct desk'+(missing===1?'':'s')+'.');
    }
    $('Notice').textContent=warnings.join(' ');
  }
  function save(){
    if(!studioAccess('setup')||signature!==fingerprint()){$('Notice').textContent='The class or access changed. Reopen the group builder.';return;}
    const records=teams.map((t,i)=>normalizeGroupRecord({name:name(i),type:$('Rule').value,zoneId:state.zones[t.zone]?.id,studentIds:t.members.map(s=>s.id)},state.groups.length+i));
    if(records.some(r=>state.groups.some(g=>g.name.toLowerCase()===r.name.toLowerCase()))){
      $('Notice').textContent='A group with this name exists. Choose another name.';return;
    }
    pushUndoSnapshot('Before group split');
    for(const record of records){
      state.groups.push(record);
      if(record.zoneId)attachGroupToZone(record.id,record.zoneId,false);
    }
    close();renderAll();ProductExperience.setWorkflow('setup');ClassSetupWorkspaceV54.setSection('rules');
    setLiveStatusMessage('Created '+records.length+' groups. Existing placements are unchanged.');
  }
  function close(){
    if(!dialog)return;
    dialog.remove();dialog=roster=chosen=source=signature=teams=null;DialogManager.synchronize();
  }
  return {open,close};
})();
