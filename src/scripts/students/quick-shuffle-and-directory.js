  function quick(guest=false){
    return `<div class="cp-quick">
      <div class="cp-between"><h2>Quick shuffle</h2>${guest?btn('back','Back','close'):btn('reload','Use class','students')}</div>
      <p class="cp-muted">One name per line. This list stays separate from your saved charts.</p>
      <div class="cp-quick-grid"><div>
      <label>Names<textarea id="cpNames" rows="9" placeholder="Avery Chen&#10;Miles Park&#10;Nora Reed" autocomplete="off" spellcheck="false">${guest?'':esc(seatingStudents().map(s=>studentDisplay(s)).join('\n'))}</textarea></label>
      <div class="cp-actions">${btn('random','Random seats','shuffle','primary')}${btn('one','Pick one','students')}</div>
      <div class="cp-actions">${field('Size','Group size',4,num+' min="1" max="100"')}${btn('teams','Make groups','groups')}</div></div>
      <div id="cpResults" aria-live="polite"><p class="cp-muted">Your results will appear here.</p></div></div>
      <div class="cp-between">${btn('erase','Clear list','trash')}${guest?'':btn('nav-chart','Back to chart','chart')}</div>
    </div>`;
  }
  const listNames=id=>$(id).value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean);
  function random(action){
    const people=E.shuffled(listNames('Names')),size=Number($('Size').value),result=$('Results');
    if(!people.length){result.textContent='Add a name to get started.';$('Names').focus();return;}
    if(action==='one')result.innerHTML=`<h3>Selected student</h3><h2>${esc(people[0])}</h2>`;
    else if(action==='teams'){
      if(!$('Size').reportValidity()||size<1)return;
      const n=Math.ceil(people.length/size),sets=Array.from({length:n},()=>[]);
      people.forEach((s,i)=>sets[i%n].push(s));
      result.innerHTML=Array.from({length:n},(_,i)=>`<h3>Group ${i+1}</h3><p>${sets[i].map(esc).join(', ')}</p>`).join('');
    }else result.innerHTML='<h3>Seat assignments</h3><ol>'+people.map(name=>'<li>'+esc(name)+'</li>').join('')+'</ol>';
    result.scrollTop=0;
  }
  function rosterRows(){
    const match=rosterMatcher(query),seats=seatList(),byStudent=new Map(seats.map(a=>[a.assignedStudentId,a]));
    return state.students.map((s,i)=>{
      if(!match(s))return '';
      const r=effectiveStudentRequirements(s),a=byStudent.get(s.id);
      const notes=[r.ada?'Accessible':'',r.surface==='high'?'High top':r.surface==='standard'?'Standard':'',r.front!=='none'?'Front':'',r.aisle?'Aisle':'',r.nearTeacher?'Near teacher':'',r.side!=='none'?r.side:'',r.awayDoor?'Away from door':'',r.awayWindow?'Away from window':'',r.preferredZoneIds.length||r.excludedZoneIds.length?'Zones':'',r.minDistanceStudentIds.length?'Spacing':'',r.preferredStudentIds.length?'Preferred peers':''].filter(Boolean);
      return `<tr><td><div class="cp-person"><i>${esc((s.firstName[0]||'')+(s.lastName[0]||'')||'•')}</i><div><strong>${esc(studentDisplay(s))}</strong>${/^student-[a-f0-9-]{32,}$/i.test(s.schoolId||s.id)?'':'<small>'+esc(s.schoolId||s.id)+'</small>'}</div></div></td><td>${esc(s.grade||'—')}</td>
        <td>${a?esc((E.tableOf(room,a)?.label||a.label||'Desk')+' · #'+(seats.indexOf(a)+1)):(s.archived?'Archived':'Unseated')}</td>
        <td class="${notes.length?'':'cp-noNeeds'}">${esc(notes.join(' · ')||'—')}</td><td><div class="cp-actions">${btn('needs-'+i,'Needs')}${btn('edit-'+i,'Edit')}</div></td></tr>`;
    }).join('')||'<tr><td colspan="5">No students to display.</td></tr>';
  }
  function students(){
    return `<div class="cp-panel"><div class="cp-bar">${find('Roster','Name, ID or grade (e.g. grade:5)')}<b></b>${btn('today','Attendance','students')}</div>
      <div class="cp-table"><table><thead><tr><th>Student</th><th>Grade</th><th>Seat</th><th>Needs</th><th></th></tr></thead>
      <tbody id="cpRows">${rosterRows()}</tbody></table></div></div>`;
  }
