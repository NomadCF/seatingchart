const ClassPrivacy=(()=>{
  function expiry(value){
    if(!value)return {};
    const when=new Date(value),limit=new Date();
    limit.setFullYear(limit.getFullYear()+1);
    if(!Number.isFinite(+when)||+when<=Date.now()||when>limit)throw Error('Choose a future expiration within one year.');
    return {expirationTime:when.toISOString()};
  }
  async function restrict(cls,mode,secret,teamPassword,details=false){
    if(cls.protectedNotes&&mode!=='omit')throw Error('This class has separately protected notes. Choose Leave out to create a copy without them, or share the existing protected file.');
    cls.lessons=[];cls.rosterArchive=[];
    const guests=new Set(cls.todaySession?.guestStudentIds||[]);
    if(!details)cls.students=cls.students.filter(s=>!s.todayGuest&&!guests.has(s.id));
    const notes=cls.students.filter(s=>s.notesPrivate).map(s=>({id:s.id,text:s.notesPrivate}));
    cls.freeformLayout.roomHistory=[];
    cls.protectedNotes='';
    if(mode==='seal'){
      if(Array.from(secret).length<MIN_PASSWORD_LENGTH||[teamPassword,currentSessionEncryptionKey()].includes(secret))
        throw Error('Use a separate private notes password with at least '+MIN_PASSWORD_LENGTH+' characters.');
      cls.protectedNotes=await encryptTextWithSecret(JSON.stringify(notes),secret,'private-notes');
    }
    if(mode!=='include'){
      // Strip duplicate legacy fields and any embedded student records, too.
      const clear=obj=>{
        if(!obj||typeof obj!=='object')return;
        for(const [k,v] of Object.entries(obj)){
          if(['notesPrivate','privateNotes','private notes','Private Notes'].includes(k))obj[k]='';
          else if(k==='noteCategories'&&v)v.private='';
          else clear(v);
        }
      };
      clear(cls);
    }
    cls.importProfiles=[];cls.rosterImportHistory=[];cls.rosterSourceGroups=[];
    if(!details){
      cls.todaySession=normalizeTodaySession({});
      cls.seatingPlans=[];
      cls.freeformLayout.testingMode=cls.freeformLayout.stationRotations=cls.freeformLayout.activityLayouts=null;
      for(const o of cls.freeformLayout.objects)o.comment='';
      cls.students=cls.students.map(s=>normalizeStudent({...s,personKey:'',pronunciation:'',notesPublic:'',notesSubstitute:'',noteCategories:{},sourceIdentifiers:{},sourceCourseId:'',sourceUserId:''}));
      const enrolled=new Set(cls.students.map(s=>s.id));
      for(const o of [...Object.values(cls.cells),...cls.freeformLayout.objects]) {
        if(!enrolled.has(o.assignedStudentId))o.assignedStudentId=null;
        if('comment' in o)o.comment='';
      }
      for(const g of cls.groups)g.studentIds=g.studentIds.filter(id=>enrolled.has(id));
    }
    return cls;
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
  return {expiry,restrict,view};
})();
