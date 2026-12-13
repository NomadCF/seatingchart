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
  async function recover(id){
    const current=activeClassRecord();
    check(current,'classes');
    const record=appSnapshots().find(r=>r.id===id&&r.reason?.startsWith('recycle:'));
    if(!record)throw Error('Recovery copy expired.');
    const data=JSON.parse(await snapshotDataForRestore(record.data));
    check(current,'classes');
    const cls=data.classes?.find(c=>c.id===data.activeClassId);
    if(!cls)throw Error('No matching classroom in this copy.');
    const copy=normalizeClassRecord({...cls,id:uid('class'),name:'Recovered · '+cls.name,
      roomLink:'',roomRevision:0,itemHolds:[],teamReservation:null,archived:false,bell:null,
      nextRotation:'',snapshots:[],todaySession:null});
    pushUndoSnapshot('Recover classroom');
    state.classes.push(copy);
    switchClass(copy.id);
    scheduleLinkedAutoSave();
    ClassroomHome.close();
    Classroom.navigate('chart');
    return copy;
  }
  return {before,recover};
})();
