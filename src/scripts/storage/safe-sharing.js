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
    const cls = deepClone(activeClassRecord() || {});
    const include = {
      ids: preset === 'support' ? Boolean(el('shareIncludeIds')?.checked) : preset === 'substitute',
      grades: preset === 'support' ? Boolean(el('shareIncludeGrades')?.checked) : preset === 'substitute',
      publicNotes: preset === 'support' ? Boolean(el('shareIncludePublicNotes')?.checked) : preset === 'substitute',
      subNotes: preset === 'support' ? Boolean(el('shareIncludeSubNotes')?.checked) : preset === 'substitute',
      privateNotes: preset === 'support' ? Boolean(el('shareIncludePrivateNotes')?.checked) : false,
      requirements: preset === 'support' ? Boolean(el('shareIncludeRequirements')?.checked) : false
    };
    if (preset === 'room') {
      cls.students=[]; cls.groups=[]; Object.values(cls.cells||{}).forEach(cell=>{cell.assignedStudentId=null;cell.manual=false;cell.anchorGroupIds=[];}); (cls.freeformLayout?.objects||[]).forEach(obj=>{if(obj.type==='seat'){obj.assignedStudentId=null;obj.manual=false;obj.locked=false;obj.anchorGroupIds=[];}});
    } else {
      const idMap = new Map();
      cls.students = (cls.students || []).map((student,index) => {
        const anonymous = preset === 'anonymous'; const id = anonymous ? `student-${index+1}` : (include.ids ? student.id : `shared-${index+1}`); idMap.set(String(student.id),id);
        return { id, firstName:anonymous?'Student':student.firstName, lastName:anonymous?String(index+1):student.lastName, nickName:anonymous?'':student.nickName, grade:include.grades?student.grade:'', notesPrivate:include.privateNotes?student.notesPrivate:'', notesSubstitute:include.subNotes?student.notesSubstitute:'', notesPublic:include.publicNotes?student.notesPublic:'', noteCategories:{private:include.privateNotes?student.notesPrivate:'',substitute:include.subNotes?student.notesSubstitute:'',public:include.publicNotes?student.notesPublic:''}, requirements:include.requirements?student.requirements:normalizeStudent({}).requirements };
      });
      Object.values(cls.cells||{}).forEach(cell=>{if(cell.assignedStudentId)cell.assignedStudentId=idMap.get(String(cell.assignedStudentId))||null;if(['student','anonymous'].includes(preset)){cell.anchorGroupIds=[];cell.zoneIds=[];}});
      (cls.freeformLayout?.objects||[]).forEach(obj=>{if(obj.assignedStudentId)obj.assignedStudentId=idMap.get(String(obj.assignedStudentId))||null;if(['student','anonymous'].includes(preset)){obj.anchorGroupIds=[];obj.zoneIds=[];}});
      if (['student','anonymous'].includes(preset)) { cls.groups=[]; cls.zones=[]; }
      else cls.groups=(cls.groups||[]).map(b=>({...b,studentIds:(b.studentIds||[]).map(id=>idMap.get(String(id))).filter(Boolean)}));
    }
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
    const sensitive = preset === 'support' && (el('shareIncludePrivateNotes')?.checked || el('shareIncludeSubNotes')?.checked || el('shareIncludeRequirements')?.checked);
    const perform = async () => {
      const text = await addBackupManifest(JSON.stringify(document,null,2), 'safe-share');
      downloadText(backupFilename(`share-${preset}`,'json'),text,'application/json');
      await recordBackupVerification(text, `${SHARE_PRESETS.find(item=>item.id===preset)?.title || preset} export`);
      setLiveStatusMessage(`${SHARE_PRESETS.find(item=>item.id===preset)?.title || preset} downloaded.`);
    };
    if (sensitive) showInAppConfirm('This custom support-team export includes sensitive student information. Confirm that the destination and recipient are approved.',perform,{title:'Export Sensitive Student Data?',confirmText:'Export Approved Copy',cancelText:'Cancel'});
    else await perform();
  }
