const ClassPrivacy=(()=>{
  function expiry(value){
    if(!value)return {};
    const when=new Date(value),limit=new Date();
    limit.setFullYear(limit.getFullYear()+1);
    if(!Number.isFinite(+when)||+when<=Date.now()||when>limit)throw Error('Choose a future expiration within one year.');
    return {expirationTime:when.toISOString()};
  }
  async function restrict(cls,mode,secret,teamPassword,details=false){
    const notes=cls.students.filter(s=>s.notesPrivate).map(s=>({id:s.id,text:s.notesPrivate}));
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
      cls.students=cls.students.filter(s=>!s.todayGuest).map(s=>normalizeStudent({...s,notesPublic:'',notesSubstitute:'',noteCategories:{},sourceIdentifiers:{},sourceCourseId:'',sourceUserId:''}));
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
    if(!cls.protectedNotes)throw Error('There are no separately protected notes in this class.');
    ClassroomHome.panel('Protected notes','<p>These notes were captured when the copy was created. New notes in the regular editor are visible to file recipients.</p><label>Notes password <input id="notesKey" type="password" autocomplete="off"></label><button data-hub="view">View for one minute</button><div id="notesBody"></div>',async(a,b,node)=>{
      const key=el('notesKey').value;el('notesKey').value='';
      if(!key)throw Error('Enter the notes password.');
      const notes=JSON.parse(await decryptTextEnvelope(JSON.parse(cls.protectedNotes),key));
      if(!node.open||uiState.pageLocked||uiState.visibilityMode||cls!==activeClassRecord())return;
      el('notesBody').innerHTML=notes.map(n=>{
        const student=state.students.find(s=>s.id===n.id);
        return student?'<article><b>'+escapeHtml(studentDisplay(student))+'</b><p>'+escapeHtml(n.text)+'</p></article>':'';
      }).join('')||'No private notes.';
      setTimeout(()=>{if(node.open)ClassroomHome.close();},60000);
    });
  }
  return {expiry,restrict,view};
})();
