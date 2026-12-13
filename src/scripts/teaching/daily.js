const DailyClass=(()=>{
  const esc=escapeHtml;
  function plan(people,round){
    const wheel=[...people],pairs=[];
    if(wheel.length%2)wheel.push(null);
    if(wheel.length>2)wheel.splice(1,0,...wheel.splice(1+round%(wheel.length-1)));
    for(let i=0;i<wheel.length/2;i++)pairs.push([wheel[i],wheel.at(-1-i)].filter(Boolean));
    return pairs;
  }
  function sheet(labels,notes){
    const places=ClassroomEngine.seats(ClassroomEngine.fresh());
    return '<h2>'+esc(activeClassName())+' · '+classroomDay()+'</h2><div class="'+(labels?'deskLabels':'subList')+'">'+seatingStudents().map(s=>{
      const i=places.findIndex(o=>o.assignedStudentId===s.id);
      return '<article><strong>'+esc(studentDisplay(s))+'</strong> · '+(i<0?'Waiting':'Seat '+(i+1))+
        (!labels&&notes?'<p>'+esc(s.notesSubstitute||'')+'</p>':'')+'</article>';
    }).join('')+'</div>';
  }
  function open(){
    const cls=activeClassRecord(),people=seatingStudents(),day=new Date(classroomDay()+'T12:00Z');
    let round=Math.floor(day.getTime()/86400000);
    const name=s=>esc(studentDisplay(s));
    function render(){
      el('dailyOutput').innerHTML='<article><h3>Partners</h3>'+plan(people,round).map(team=>'<p>'+team.map(name).join(' + ')+'</p>').join('')+
        '</article><article><h3>Jobs</h3>'+el('dailyJobs').value.split(',').map(v=>v.trim()).filter(Boolean).slice(0,people.length).map((job,i)=>'<p>'+esc(job)+' · '+name(people[(i+round)%people.length])+'</p>').join('')+'</article>';
    }
    ClassroomHome.panel('Daily classroom',`<p>Uses students present. Check pairings against student needs. Each day starts a new round.</p>
      <label>Jobs separated by commas<input id="dailyJobs" maxlength="300" value="Materials, Line leader, Cleanup"></label>
      <button data-hub="next">Next round</button><div class="hubCards" id="dailyOutput"></div>
      <label>Spotlight<select id="dailyPerson">${people.map((s,i)=>'<option value="'+i+'">'+name(s)+'</option>').join('')}</select></label>
      <button data-hub="focus">Show name</button>
      ${APP_CONFIG.district.rosterPrint?'<h3>Print unencrypted names</h3><label><input type="checkbox" id="dailyNotes"> Include substitute notes on substitute list</label><div class="hubBar"><button data-hub="sub">Substitute list</button><button data-hub="labels">Desk labels</button></div>':''}`,a=>{
      if(cls!==activeClassRecord()||uiState.visibilityMode||uiState.pageLocked)throw Error('Reopen this class.');
      if(!people.length)throw Error('Add students or check attendance first.');
      if(a==='next'){round++;return render();}
      if(a==='focus')return ClassroomHome.panel('Spotlight','<p class="dailyFocus">'+name(people[el('dailyPerson').value])+'</p>',()=>{});
      RollCall.printSheet(sheet(a==='labels',el('dailyNotes').checked));
    });
    el('dailyJobs').oninput=render;render();
  }
  return {open,sheet,plan};
})();
