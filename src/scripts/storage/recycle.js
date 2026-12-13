const Recycle=(()=>{
  function check(cls,permission){
    if(!cls||cls!==activeClassRecord()||uiState.pageLocked||uiState.visibilityMode||!currentSessionEncryptionKey()||
      !CrossTabCoordinator.canWrite({announce:false})||!SharedDriveCollaborationV64.currentUserCanEdit(permission))
      throw Error('Reopen this class with editing access and a session password.');
  }
  async function before(kind){
    const cls=activeClassRecord(),permission={class:'classes',student:'setup',design:'room'}[kind];
    check(cls,permission);
    const record=await createAppSnapshotWithName('Before deleting '+kind,{silent:true,reason:'recycle:'+kind});
    if(!record||!await persistAppSnapshotsIndexEncrypted())throw Error('Cannot save a recovery copy. Check available browser storage.');
    check(cls,permission);
    return record;
  }
  async function recover(id,preview=false){
    check(activeClassRecord(),'recovery');
    const current=activeClassRecord();
    check(current,'classes');
    const record=appSnapshots().find(r=>r.id===id&&r.reason?.startsWith('recycle:'));
    if(!record)throw Error('Recovery copy expired.');
    const data=JSON.parse(await snapshotDataForRestore(record.data));
    check(current,'classes');check(current,'recovery');
    const cls=data.classes?.find(c=>c.id===data.activeClassId);
    if(!cls)throw Error('No matching classroom in this copy.');
    const copy=ClassroomState.independent(cls,'Recovered · '+cls.name);
    if(preview)return select(copy,cls.id);
    pushUndoSnapshot('Recover classroom');
    state.classes.push(copy);
    switchClass(copy.id);
    scheduleLinkedAutoSave();
    ClassroomHome.close();
    Classroom.navigate('chart');
    return copy;
  }
  function select(copy,sourceId){
    const current=activeClassRecord(),esc=escapeHtml,version=ClassroomState.stamp();
    const same=current.id===sourceId;
    const missing=copy.students.filter(s=>!state.students.some(t=>s.id===t.id||t.schoolId===s.schoolId)&&!state.rosterArchive.some(t=>t.id===s.id||t.schoolId===s.schoolId));
    const designs=copy.customObjects.filter(o=>o.design&&!state.customObjects.some(d=>d.label.toLowerCase()===o.label.toLowerCase()));
    const groups=copy.groups.filter(g=>!state.groups.some(x=>x.id===g.id||x.name===g.name));
    const rows=[...designs.map(o=>['room','Design · '+o.label,o]),...(same?[
      ...missing.map(s=>['setup','Student · '+studentFullName(s),s]),
      ...groups.map(g=>['group','Group · '+g.name,g])]:[])];
    ClassroomHome.panel('Review deleted items',`
      <p>${esc(copy.name)} · ${copy.students.length} students · ${copy.groups.length} groups · ${copy.customObjects.length} custom items</p>
      <p>Destination · ${esc(current.name)}. Restore students to the waiting list without notes, profile links, zones or separation links. Groups retain matching enrollments only. Check needs before reseating.</p>
      ${same?'':'<p>Open the original period to recover student or group records.</p>'}
      <div class="hubCards">${rows.map(([,label],i)=>'<button data-hub="restoreOne" data-i="'+i+'">'+esc(label)+'</button>').join('')||'No missing records available.'}</div>
      <button data-hub="back">Back to recovery</button>`,(a,b)=>{
        if(a==='back')return RecoveryCenter.open();
        check(current,'recovery');
        if(current!==activeClassRecord())throw Error('Reopen recovery.');
        const [kind,label,item]=rows[b.dataset.i];
        ClassroomState.change(version,kind==='room'?'room':'setup','Recover '+kind,()=>{
          if(kind==='room'){
            if(state.customObjects.some(o=>o.label===item.label))throw Error('Design already exists.');
            state.customObjects.push(normalizeCustomObject({...item,type:'custom-'+uid('art')}));
          }else if(kind==='group'){
            state.groups.push(normalizeGroupRecord({...item,id:uid('group'),anchorSeats:[],zoneId:'',studentIds:item.studentIds.filter(id=>getStudent(id))}));
          }else enrollRecord({id:uid('student'),schoolId:item.schoolId,firstName:item.firstName,lastName:item.lastName,nickName:item.nickName,grade:item.grade,
            requirements:{...item.requirements,preferredZoneIds:[],excludedZoneIds:[],preferredStudentIds:[],minDistanceStudentIds:[]}});
        });
        ClassroomHome.close();setLiveStatusMessage('Recovered '+label+'. Review before use.');
      });
  }
  return {before,recover,select};
})();
