  const SHARE_PRESETS = Object.freeze([
    { id:'teacher',title:'Teacher Backup',description:'Encrypted complete backup with all classes, notes, requirements, snapshots, templates, and settings.',sensitive:true },
    { id:'substitute',title:'Substitute Copy',description:'Current class names, grade, public notes, substitute notes, seating, and room layout. Private notes and requirements are excluded.' },
    { id:'student',title:'Student-Facing Copy',description:'Current class names and seating only. IDs, grades, notes, requirements, groups, and zones are excluded.' },
    { id:'room',title:'Room Layout Template',description:'Room geometry, objects, zones, and blank seats. No student records or assignments.' },
    { id:'support',title:'Support-Team Custom',description:'Current class with only the fields selected below. Review sensitive-note choices carefully.',sensitive:true },
    { id:'anonymous',title:'Anonymous Layout',description:'Current seating layout with numbered student placeholders and no notes, IDs, or requirements.' }
  ]);

  function renderSafeSharePresets() {
    const grid = el('safeShareGrid'); if (!grid) return;
    grid.innerHTML = SHARE_PRESETS.map(item => `<article class="workflow-card"><h3>${escapeHtml(item.title)}</h3><p class="muted">${escapeHtml(item.description)}</p><button type="button" class="${item.sensitive ? 'secondary' : ''}" data-safe-share-preset="${item.id}">Review &amp; Export</button></article>`).join('');
  }

  function sanitizedShareDocument(preset) {
    persistActiveClass();
    const source=activeClassRecord();
    const cls={name:['anonymous','room'].includes(preset)?'Room':source.name,rows:source.rows,cols:source.cols,
      layoutMode:source.layoutMode,students:[],zones:[],groups:[],cells:{},customObjects:[],
      freeformLayout:roomOnlyFreeformLayout(source.freeformLayout)};
    const room=preset==='room';
    if(room){cls.zones=geometryZones(source.zones);cls.customObjects=source.customObjects.map(normalizeCustomObject).filter(Boolean);}
    const ids=new Map(),visible=preset==='substitute'?seatingStudents():ClassroomState.roster('enrolled');
    const anonymous=preset==='anonymous';
    const include = {
      ids: preset === 'support' ? Boolean(el('shareIncludeIds')?.checked) : false,
      grades: preset === 'support' ? Boolean(el('shareIncludeGrades')?.checked) : preset === 'substitute',
      publicNotes: preset === 'support' ? Boolean(el('shareIncludePublicNotes')?.checked) : preset === 'substitute',
      subNotes: preset === 'support' ? Boolean(el('shareIncludeSubNotes')?.checked) : preset === 'substitute',
      privateNotes: preset === 'support' ? Boolean(el('shareIncludePrivateNotes')?.checked) : false,
      requirements: preset === 'support' ? Boolean(el('shareIncludeRequirements')?.checked) : false
    };
    if(!room){
      visible.forEach((s,i)=>ids.set(s.id,'shared-'+(i+1)));
      cls.students=visible.map((s,i)=>{
        const row={id:ids.get(s.id),firstName:anonymous?'Student':s.firstName,lastName:anonymous?String(i+1):s.lastName,nickName:anonymous?'':s.nickName};
        if(include.ids)row.schoolId=s.schoolId??s.id;
        if(include.grades)row.grade=s.grade;
        if(include.publicNotes)row.notesPublic=s.notesPublic;
        if(include.subNotes)row.notesSubstitute=s.notesSubstitute;
        if(include.privateNotes)row.notesPrivate=s.notesPrivate;
        if(include.requirements){
          row.requirements=deepClone(normalizeStudent(s).requirements);
          row.requirements.preferredStudentIds=row.requirements.preferredStudentIds.map(k=>ids.get(k)).filter(Boolean);
          row.requirements.minDistanceStudentIds=row.requirements.minDistanceStudentIds.map(k=>ids.get(k)).filter(Boolean);
          row.requirements.excludedZoneIds=[];row.requirements.preferredZoneIds=[];
        }
        return row;
      });
    }
    for(const [key,c] of Object.entries(source.cells)){
      cls.cells[key]={row:c.row,col:c.col,type:c.type,assignedStudentId:ids.get(c.assignedStudentId)||null,zoneIds:room?c.zoneIds:[]};
    }
    const objects=new Map(source.freeformLayout.objects.map(o=>[o.id,o]));
    for(const o of cls.freeformLayout.objects){
      o.assignedStudentId=ids.get(objects.get(o.id)?.assignedStudentId)||null;
      if(!room){o.label='';o.zoneIds=[];delete o.designId;}
      if(!room)delete o.art;
    }
    cls.freeformLayout.groups.forEach((g,i)=>g.name='Set '+(i+1));
    if(!room)cls.freeformLayout.physicalRoom=null;
    return { format:SAFE_SHARE_FORMAT,app:APP_NAME,version:APP_REVISION,dataSchemaVersion:DATA_SCHEMA_VERSION,minimumReaderSchemaVersion:MIN_SUPPORTED_DATA_SCHEMA_VERSION,encryptionEnvelopeVersion:ENCRYPTION_ENVELOPE_VERSION,sharePreset:preset,exportedAt:new Date().toISOString(),class:cls };
  }

  function safeShareDescription(preset) {
    const item = SHARE_PRESETS.find(entry => entry.id === preset); if (!item) return '';
    if (preset === 'support') {
      const included = [el('shareIncludeIds')?.checked&&'IDs',el('shareIncludeGrades')?.checked&&'grades',el('shareIncludePublicNotes')?.checked&&'public notes',el('shareIncludeSubNotes')?.checked&&'substitute notes',el('shareIncludePrivateNotes')?.checked&&'private notes',el('shareIncludeRequirements')?.checked&&'seating requirements'].filter(Boolean);
      return `${item.description}\n\nIncluded custom fields: ${included.join(', ') || 'names and seating only'}.`;
    }
    return item.description;
  }

  async function exportSafeShare(preset) {
    safeSharePreset = preset;
    if (el('safeSharePreview')) el('safeSharePreview').textContent = safeShareDescription(preset);
    if (preset === 'teacher') { await downloadSavePackage(); return; }
    const document = sanitizedShareDocument(preset);
    const summary=safeShareDescription(preset)+'\n\n'+document.class.students.length+' students. This JSON file is unencrypted. Check the recipient and review artwork and room labels before continuing.';
    const classId=state.activeClassId;
    const perform = async () => {
      const text = await addBackupManifest(JSON.stringify(document,null,2), 'safe-share');
      downloadText(backupFilename(`share-${preset}`,'json'),text,'application/json');
      await recordBackupVerification(text, `${SHARE_PRESETS.find(item=>item.id===preset)?.title || preset} export`);
      setLiveStatusMessage(`${SHARE_PRESETS.find(item=>item.id===preset)?.title || preset} downloaded.`);
    };
    showInAppConfirm(summary,()=>{
      if(classId!==state.activeClassId||uiState.pageLocked||uiState.visibilityMode)return;
      return perform();
    },{title:'Review sharing',confirmText:'Download copy'});
  }
