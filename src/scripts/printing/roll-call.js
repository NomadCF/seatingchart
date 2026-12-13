// Construct the print view from a short allowlist. Never copy the student editor.
const RollCall=(()=>{
  const esc=escapeHtml;
  function sheet(){
    const day=classroomDay(),session=state.todaySession||{};
    const today=session.active&&session.date===day;
    const absent=new Set(today?session.absentStudentIds:[]),guests=new Set(session.guestStudentIds||[]);
    const list=ClassroomState.roster('roll')
      .sort((a,b)=>String(a.lastName).localeCompare(String(b.lastName))||studentDisplay(a).localeCompare(studentDisplay(b)));
    return '<h2>'+esc(activeClassName())+' · Roll call</h2><p>'+esc(APP_CONFIG.district.name)+' '+day+' · '+list.length+
      ' listed · '+(today?absent.size+' marked absent':'Attendance unavailable for today. Verify every entry.')+'</p>'+
      '<table><thead><tr><th>Student</th><th>Attendance record</th><th>Accounted for</th></tr></thead><tbody>'+
      list.map(s=>'<tr><td>'+esc(studentFullName(s)||s.nickName||'Unnamed student')+'</td><td>'+(absent.has(s.id)?'Marked absent':guests.has(s.id)?'Guest':'—')+'</td><td>☐</td></tr>').join('')+
      '</tbody></table><p>Additional people or corrections __________________________________</p>';
  }
  function open(){
    const check=()=>{
      if(!APP_CONFIG.district.rosterPrint||SharedDriveCollaborationV64.currentInterfaceMode('printing')==='none'||uiState.visibilityMode||uiState.pageLocked||SharedDriveCollaborationV64.currentInterfaceMode('share')==='none')
        throw Error('Roster printing unavailable.');
    };
    check();
    ClassroomHome.panel('Emergency roster','<p>Check the date, marks and guests against your current roster before use. Printed names are unencrypted.</p><button data-hub="print">Print roster</button><div id="rosterSheet">'+sheet()+'</div>',()=>{
      check();
      printSheet(sheet());
    });
  }
  function printSheet(html){
      if(!APP_CONFIG.district.rosterPrint||SharedDriveCollaborationV64.currentInterfaceMode('printing')==='none'||uiState.visibilityMode||uiState.pageLocked||SharedDriveCollaborationV64.currentInterfaceMode('share')==='none')throw Error('Roster printing unavailable.');
      const wrap=document.createElement('div');wrap.id='rollCallPrint';wrap.innerHTML=html;
      document.body.append(wrap);
      const clear=()=>wrap.remove();
      window.addEventListener('afterprint',clear,{once:true});
      try{window.print();}catch(e){clear();throw e;}
  }
  return {open,sheet,printSheet};
})();
