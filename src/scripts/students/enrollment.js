const Enrollment=(()=>{
  const photos=new WeakMap();
  function open(id){
    const cls=activeClassRecord(),student=id&&getStudent(id),esc=escapeHtml;
    const archived=state.rosterArchive||[],teams=state.groups.filter(g=>g.studentIds.includes(id));
    const version=!student&&ClassroomState.stamp();
    const restores=!student&&archived.map(s=>PeerRules.expand([{s,next:{...s,archived:false}}]));
    const panel=ClassroomHome.panel(student?'Student profile':'Withdrawn students',student?
      `<h3>${esc(studentFullName(student))}</h3><p>School ID · ${esc(student.schoolId)} · Grade ${esc(student.grade||'—')}</p>
      <p>Groups · ${teams.map(g=>esc(g.name)).join(', ')||'None'}</p>
      <img id="profileThumb" width="96" height="96" alt="Profile" hidden>
      <label>Temporary photo · cleared when the record is reloaded<input type="file" accept="image/png,image/jpeg" id="profileFile"></label>
      <div class="hubBar"><button data-hub="edit">Edit details & needs</button><button data-hub="directory">Other periods & temporary needs</button></div>
      <p>Withdrawal saves this record in the class archive and clears seating, group membership, current attendance and distance links. Removal skips the archive and keeps an encrypted recovery snapshot. Earlier saves, history and separately protected notes may retain data.</p>
      <div class="hubBar"><button data-hub="withdraw">Withdraw</button><button class="danger" data-hub="remove">Remove from roster</button></div>`:
      '<p>Restore a record to the waiting list. Review needs and groups before reseating. Undo restores the archive and peer lists together.</p>'+ (archived.map((s,i)=>'<p>'+esc(studentFullName(s))+' '+esc(PeerRules.summary(restores[i]))+' <button data-hub="restore" data-i="'+i+'">Restore</button></p>').join('')||'No withdrawn students.'),async(a,b)=>{
      if(uiState.pageLocked||uiState.visibilityMode||cls!==activeClassRecord()||eyeModeBlocksStudentEditing()||!SharedDriveCollaborationV64.currentUserCanEdit('setup'))throw Error('Reopen with roster access.');
      if(a==='directory')return StudentDirectory.profile(cls.id,id);
      if(a==='edit'){ClassroomHome.close();openStudentEditModal(id);return;}
      if(a==='restore'){
        const s=archived[b.dataset.i];
        if(!s||archived!==state.rosterArchive||state.students.some(x=>x.id===s.id||x.schoolId===s.schoolId))throw Error('Review duplicate IDs before restoring.');
        const [restored,...peers]=restores[b.dataset.i];
        if(restored.s!==s)throw Error('Reopen the withdrawn student list.');
        ClassroomState.change(version,'setup','Restore student',()=>{
          PeerRules.apply(peers,'Restore student');
          archived.splice(+b.dataset.i,1);
          state.students.push(restored.next);
        });
      }else{
        if(!student||student!==getStudent(id))throw Error('Reopen this record.');
        if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent=a==='remove'?'Confirm removal':'Confirm withdrawal';return;}
        if(a==='remove'){
          await Recycle.before('student');
          if(student!==getStudent(id)||!panel.open)throw Error('Reopen this record.');
        }
        pushUndoSnapshot('Update enrollment');
        if(a==='withdraw')(state.rosterArchive??=[]).push(deepClone(student));
        photos.delete(student);deleteStudent(id);
      }
      ClassroomHome.close();scheduleLinkedAutoSave();
    });
    if(!student)return;
    const img=panel.querySelector('#profileThumb');
    if(photos.has(student)){img.src=photos.get(student);img.hidden=false;}
    panel.querySelector('#profileFile').onchange=async e=>{
      const file=e.target.files[0];
      try{
        if(!file||file.size>3000000||!['image/jpeg','image/png'].includes(file.type))throw Error();
        const bitmap=await createImageBitmap(file,{resizeWidth:192});
        const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
        const h=bitmap.height,w=bitmap.width,side=Math.min(w,h);
        canvas.getContext('2d').drawImage(bitmap,(w-side)/2,(h-side)/2,side,side,0,0,192,192);bitmap.close();
        if(!panel.open||!img.isConnected||uiState.pageLocked)return;
        img.src=canvas.toDataURL();photos.set(student,img.src);img.hidden=false;
      }catch{if(img.isConnected)el('hubStatus').textContent='Choose a PNG or JPEG up to 3 MB.';}
    };
  }
  return {open};
})();
