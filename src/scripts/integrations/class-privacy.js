const ClassPrivacy=(()=>{
  const teamKind='shared-classroom';
  function isTeamFile(file,document){
    if(file?.appProperties?.teamCopy==='true'||document?.workspaceKind===teamKind)return true;
    // Older, unmarked Drive copies are only identifiable before their first
    // edit. Never discard a planner's settings based on a filename alone.
    return !!document && file?.appProperties?.app===GOOGLE_DRIVE_APP_PROPERTY &&
      /^seating-chart-.+-team-\d{4}(?:-\d{2}){4}\.json$/i.test(file.name||'') &&
      document.saveIdentity?.revisionNumber===1 && !Object.keys(document.pageSettings).length &&
      !Object.keys(document.preferences).length && !document.roomTemplates.length && !document.appSnapshots.length;
  }
  function globalFields(owner){
    return {roomTemplates:owner?.roomTemplates||[],appSnapshots:owner?.appSnapshots||[],
      pageSettings:owner?.pageSettings||{},preferences:owner?.preferences||{}};
  }
  // Schema 13 requires these four slots. Leave them empty for independent
  // classrooms. Only a legacy whole-file share carries its owner's values.
  function plannerFields(scope,workspace){
    if(scope==='current'||(workspace&&DriveWorkspaces.isTeam()))
      return globalFields();
    if(workspace&&DriveWorkspaces.isShared()){
      const owner=uiState.sharedDriveBaseFileId===googleDriveConfig().fileId?uiState.sharedDriveBaseDocument:null;
      return globalFields(owner);
    }
    return {roomTemplates:state.roomTemplates||[],appSnapshots:appSnapshots(),pageSettings:mergePageSettings(uiState.pageSettings),
      preferences:{dismissedHintKeys:Array.from(loadDismissedHintKeys())}};
  }
  // Project only verified classroom data. A team save uses a file-specific
  // identity instead of the personal planner's persistent browser identifier.
  // The caller recomputes the manifest after projecting and before encrypting.
  function teamOnly(document){
    const {format,app,version,dataSchemaVersion,minimumReaderSchemaVersion,encryptionEnvelopeVersion,
      exportedAt,exportScope,activeClassId,classes,collaborationAccess,saveIdentity}=document;
    const {saveId,revisionNumber,parentRevision,createdAt,modifiedAt}=saveIdentity;
    const content={classes,activeClassId,roomTemplates:[],collaborationAccess};
    return {format,app,version,dataSchemaVersion,minimumReaderSchemaVersion,encryptionEnvelopeVersion,
      workspaceKind:teamKind,exportedAt,exportScope,
      saveIdentity:{saveId,revisionNumber,parentRevision,createdAt,modifiedAt,deviceId:'team-'+saveId,
        contentHash:hashString(stableJsonStringify(content))},
      ...content,...globalFields()};
  }
  function expiry(value){
    if(!value)return {};
    const when=new Date(value),limit=new Date();
    limit.setFullYear(limit.getFullYear()+1);
    if(!Number.isFinite(+when)||+when<=Date.now()||when>limit)throw Error('Choose a future expiration within one year.');
    return {expirationTime:when.toISOString()};
  }
  // Start from a new class. Neither future class fields nor saved history are shared implicitly.
  async function restrict(cls,mode,secret,teamPassword,details=false,options={}){
    if(!['omit','seal','include'].includes(mode))throw Error('Review private note settings.');
    if(cls.protectedNotes&&mode!=='omit')throw Error('This class has separately protected notes. Choose Leave out to create a copy without them, or share the existing protected file.');
    const source=normalizeClassRecord(cls),session=source.todaySession;
    const guests=new Set(session.guestStudentIds);
    const people=source.students.filter(s=>!s.archived&&(details||!s.todayGuest&&!guests.has(s.id)));
    const keys=new Map(people.map(s=>[s.id,uid('student')]));
    if(keys.size!==people.length)throw Error('Resolve duplicate student records before sharing.');
    const remap=ids=>ids.map(id=>keys.get(id)).filter(Boolean);
    // Roster adapters can store extra fields and duplicate the school number.
    // Only known account keys belong in an explicitly requested identifier export.
    const omittedNumbers=new Set(options.school===true?[]:people.map(s=>s.schoolId).filter(Boolean));
    const external=value=>omittedNumbers.has(value)?'':value;
    function identifiers(s){
      if(options.source!==true)return {};
      const fields=['externalId','sourcedId','identifier','username','email'];
      const allowed=fields.filter(k=>external(s.sourceIdentifiers[k]));
      return {sourceSystem:external(s.sourceSystem),sourceUserId:external(s.sourceUserId),sourceCourseId:external(s.sourceCourseId),
        sourceIdentifiers:Object.fromEntries(allowed.map(k=>[k,s.sourceIdentifiers[k]]))};
    }
    const clean=createClassRecord(source.name);
    clean.needPriority=source.needPriority;
    clean.fillOrder=source.fillOrder;
    clean.students=people.map(s=>normalizeStudent({
      id:keys.get(s.id),schoolId:options.school===true&&s.schoolId?s.schoolId:keys.get(s.id),firstName:s.firstName,lastName:s.lastName,
      nickName:s.nickName,grade:s.grade,todayGuest:s.todayGuest,temporaryAccess:s.temporaryAccess,
      accessFrom:s.accessFrom,accessUntil:s.accessUntil,
      requirements:{...s.requirements,minDistanceStudentIds:remap(s.requirements.minDistanceStudentIds),preferredStudentIds:remap(s.requirements.preferredStudentIds||[])},
      ...(details?{pronunciation:s.pronunciation,notesPublic:s.notesPublic,notesSubstitute:s.notesSubstitute}:{}),
      ...(mode==='include'?{notesPrivate:s.notesPrivate}:{}),
      ...identifiers(s)
    }));
    if(mode==='seal'){
      if(Array.from(secret).length<MIN_PASSWORD_LENGTH||[teamPassword,currentSessionEncryptionKey(),DriveWorkspaces.fileKey()].includes(secret))
        throw Error('Use a separate private notes password with at least '+MIN_PASSWORD_LENGTH+' characters.');
      const notes=people.filter(s=>s.notesPrivate).map(s=>({id:keys.get(s.id),text:s.notesPrivate}));
      clean.protectedNotes=await encryptTextWithSecret(JSON.stringify(notes),secret,'private-notes');
    }
    clean.groups=source.groups.map(g=>({...g,studentIds:remap(g.studentIds),sourceSystem:'',sourceGroupId:'',sourceCourseId:''}));
    clean.zones=source.zones.map(z=>({...z,studentIds:remap(z.studentIds),comment:''}));
    const designs=new Set();
    function room(record){
      const {rows,cols,layoutMode,cells,freeformLayout:layout}=record;
      Object.assign(layout,{roomHistory:[],testingMode:null,stationRotations:null,activityLayouts:null});
      layout.physicalRoom.background.name='';
      for(const seat of [...Object.values(cells),...layout.objects]){
        designs.add(seat.type);designs.add(seat.designId);
        seat.assignedStudentId=keys.get(seat.assignedStudentId)||null;
        seat.comment='';
      }
      return {rows,cols,layoutMode,cells,freeformLayout:layout};
    }
    Object.assign(clean,room(source));
    if(details){
      clean.seatingPlans=source.seatingPlans.map(p=>({...p,...room(p)}));
      session.guestStudentIds=remap(session.guestStudentIds);
      session.absentStudentIds=remap(session.absentStudentIds);
      const master=session.masterAssignments;
      if(master){
        const place=o=>({assignedStudentId:keys.get(o?.assignedStudentId)||null,manual:!!o?.manual});
        const seats=new Set(clean.freeformLayout.objects.map(o=>o.id));
        session.masterAssignments=Object.fromEntries(Object.keys(clean.cells).map(k=>[k,place(master[k])]));
        session.masterAssignments.__freeform=(Array.isArray(master.__freeform)?master.__freeform:[])
          .filter(o=>seats.has(o?.id)).map(o=>({...place(o),id:o.id,locked:!!o.locked}));
      }
      clean.todaySession=session;
    }
    clean.customObjects=source.customObjects.filter(o=>designs.has(o.type));
    for(const key of Object.keys(cls))delete cls[key];
    return Object.assign(cls,clean);
  }
  function mayCopy(details=false){
    const access=SharedDriveCollaborationV64;
    return !uiState.pageLocked&&!uiState.visibilityMode&&uiState.googleDriveCapabilities?.canCopy!==false&&
      access.currentUserCanEdit('share')&&['setup','room','seating',...(details?['attendance']:[])].every(k=>access.currentInterfaceMode(k)!=='none');
  }
  function view(){
    const cls=activeClassRecord();
    if(SharedDriveCollaborationV64.currentInterfaceMode('protected')==='none')throw Error('Protected notes unavailable for this role.');
    if(!cls.protectedNotes)throw Error('There are no separately protected notes in this class.');
    let retained=[],unlocked='',original=cls.protectedNotes;
    const allowed=()=>SharedDriveCollaborationV64.currentUserCanEdit('protected')&&SharedDriveCollaborationV64.currentUserCanEdit('save');
    ClassroomHome.panel('Protected notes','<p>Protected notes use a separate password. Ordinary notes are readable by everyone who unlocks the class. This window closes after one minute.</p><label>Notes password <input id="notesKey" type="password" autocomplete="off"></label><button data-hub="view">View for one minute</button><div id="notesBody"></div>',async(a,b,node)=>{
      if(!node.open||uiState.pageLocked||uiState.visibilityMode||cls!==activeClassRecord())return;
      if(a==='saveNotes'){
        if(!unlocked||!allowed()||cls.protectedNotes!==original)throw Error('Reopen protected notes before saving.');
        const values=Array.from(node.querySelectorAll('[data-note]'),field=>({id:field.dataset.note,text:field.value})).filter(n=>n.text);
        const sealed=await encryptTextWithSecret(JSON.stringify([...retained,...values]),unlocked,'private-notes');
        if(!node.open||uiState.pageLocked||uiState.visibilityMode||cls!==activeClassRecord()||!allowed()||cls.protectedNotes!==original)return;
        cls.protectedNotes=sealed;unlocked='';scheduleLinkedAutoSave();ClassroomHome.close();setLiveStatusMessage('Protected notes updated.');return;
      }
      const key=el('notesKey').value;el('notesKey').value='';
      if(!key)throw Error('Enter the notes password.');
      const notes=JSON.parse(await decryptTextEnvelope(JSON.parse(cls.protectedNotes),key));
      if(!node.open||uiState.pageLocked||uiState.visibilityMode||cls!==activeClassRecord())return;
      retained=notes.filter(n=>!state.students.some(s=>s.id===n.id));
      unlocked=key;
      const byId=new Map(notes.map(n=>[n.id,n.text]));
      el('notesBody').innerHTML=state.students.map(s=>'<label>'+escapeHtml(studentDisplay(s))+'<textarea maxlength="5000" data-note="'+escapeHtml(s.id)+'" '+(allowed()?'':'readonly')+'>'+escapeHtml(byId.get(s.id)||'')+'</textarea></label>').join('')+
        (allowed()?'<button data-hub="saveNotes">Save protected notes</button>':'');
      setTimeout(()=>{if(node.open)ClassroomHome.close();},60000);
    });
  }
  return {isTeamFile,teamOnly,globalFields,plannerFields,expiry,restrict,view,mayCopy};
})();
