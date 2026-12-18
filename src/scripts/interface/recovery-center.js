// Recovery works with the network disconnected. Never place plaintext in a card.
const RecoveryCenter=(()=>{
  const esc=escapeHtml;
  function canManage(){
    return !uiState.pageLocked&&!uiState.visibilityMode&&CrossTabCoordinator.canWrite({announce:false})&&
      SharedDriveCollaborationV64.currentUserCanEdit('recovery');
  }
  function guard(){
    if(!canManage())throw Error('Reopen Data & recovery with recovery access in the editing tab.');
  }
  async function verify(record,password,compare=false,inspect=false){
    if(!password)throw Error('Enter the password for this copy.');
    const envelope=JSON.parse(record.payload);
    const parsed=JSON.parse(await decryptTextEnvelope(envelope,password));
    assertSupportedSaveDocument(parsed);
    assertEnvelopePayloadCompatibility(envelope,parsed,'Recovery copy');
    validateImportDocument(parsed,'Recovery copy');
    await verifyBackupManifest(parsed);
    if(inspect){guard();return parsed;}
    if(compare){
      if(uiState.visibilityMode||uiState.pageLocked)throw Error('Unlock the planner.');
      persistActiveClass();
      return differences(parsed.classes,state.classes);
    }
    return parsed.classes.length;
  }
  function differences(saved,live){
    const byId=new Map(live.map(c=>[c.id,c]));
    const rows=[];
    for(const old of saved){
      const now=byId.get(old.id);byId.delete(old.id);
      if(!now){rows.push(old.name+' · copy only');continue;}
      const changes=[];
      for(const [label,fields] of Object.entries({Attendance:['todaySession','daily'],Plans:['lessons','seatingPlans','temporarySeats','rotationHistory','rotationDays','nextRotation'],Class:['name','bell','roomLink','archived','academicYear','term','chartMeta'],Roster:['students','rosterArchive'],Room:['freeformLayout','cells','customObjects'],Rules:['groups','zones'],Team:['teamLog'],Protected:['protectedNotes']})){
        if(fields.some(k=>stableJsonStringify(now[k]??null)!==stableJsonStringify(old[k]??null)))changes.push(label);
      }
      if(changes.length)rows.push(now.name+' · '+changes.join(', '));
    }
    for(const cls of byId.values())rows.push(cls.name+' · open planner only');
    return rows.join(' | ')||'No differences in the compared sections.';
  }
  function recoverItems(parsed){
    guard();
    const cls=activeClassRecord(),old=parsed.classes.find(c=>c.id===cls.id);
    if(!old)throw Error('Open the original class before restoring items.');
    const version=ClassroomState.stamp(),source=normalizeClassRecord(old);
    const plans=[{name:'Chart at backup',freeformLayout:source.freeformLayout},...source.seatingPlans];
    ClassroomHome.panel('Recover from backup',`<p>Destination · ${esc(cls.name)}. Recover a missing student, group or design, or save placements as an inactive plan. Your current room stays in place.</p>
      <button data-hub="items">Review missing items</button>
      <label>Saved arrangement<select id="savedArrangement">${plans.map((p,i)=>'<option value="'+i+'">'+esc(p.name)+'</option>').join('')}</select></label>
      <button data-hub="previewPlan">Review assignments</button><div id="planReview"></div>
      <button class="secondary" data-hub="back">Back to recovery</button>`,(a,b,node)=>{
      if(a==='back')return open();
      guard();ClassroomState.assertCurrent(version,'recovery');
      if(a==='items')return Recycle.select(source,cls.id);
      ClassroomState.assertCurrent(version,'seating');
      const index=Number(el('savedArrangement').value);
      const sourcePlan=plans[index],E=ClassroomEngine,layout=E.fresh();
      const assignments=new Map(E.seats(sourcePlan.freeformLayout).map(s=>[s.id,s.assignedStudentId]));
      const seats=E.seats(layout);
      if(!seats.length||assignments.size!==seats.length||seats.some(s=>!assignments.has(s.id)))throw Error('The furniture changed. Compare rooms before restoring.');
      for(const seat of seats)seat.assignedStudentId=assignments.get(seat.id)||null;
      const delta=ClassroomState.validateRoom(layout,false);
      if(a==='previewPlan'){
        el('planReview').innerHTML='<p>Keep current furniture and locks. Applying later would move '+delta.moved+' students, seat '+delta.placed+' and leave '+delta.waiting+' newly waiting. Undo removes the recovered plan.</p><button data-hub="savePlan" data-index="'+index+'">Save as inactive plan</button>';
        el('savedArrangement').onchange=()=>el('planReview').replaceChildren();
        return;
      }
      if(a!=='savePlan'||Number(b.dataset.index)!==index||state.seatingPlans.length>=60)throw Error('Review your selection and available plan slots.');
      const cells=deepClone(state.cells);
      for(const c of Object.values(cells)){c.assignedStudentId=null;c.manual=false;}
      for(const s of seats)if(cells[s.cellKey])Object.assign(cells[s.cellKey],{assignedStudentId:s.assignedStudentId,manual:s.manual});
      const plan=normalizeSeatingPlan({name:'Recovered · '+sourcePlan.name,rows:state.rows,cols:state.cols,layoutMode:'freeform',cells,freeformLayout:layout});
      ClassroomState.change(version,'seating','Recover seating plan',()=>state.seatingPlans.push(plan));
      ClassroomHome.close();setLiveStatusMessage('Recovered an inactive plan. Open Seating plans to compare or apply it.');
    });
  }
  const retentionKey='planner-review-days';
  function recordLabel(id){
    const device=DriveWorkspaces.local(id);
    if(id===DriveWorkspaces.currentId())return device?'Current browser planner':esc(googleDriveConfig().fileName||'Current file');
    return (device?'Browser planner …':'File …')+esc(id.slice(-8));
  }
  function reviewDays(){
    return Math.min(3650,Math.max(1,Math.floor(Number(safeStorageGet('localStorage',retentionKey))||APP_CONFIG.district.reviewAfterDays)));
  }
  function retention(rows,days){
    guard();
    if(!Number.isInteger(days)||days<1||days>3650)throw Error('Choose between 1 and 3650 whole days.');
    safeStorageSet('localStorage',retentionKey,String(days));
    const cutoff=Date.now()-days*86400000;
    const safe=id=>canManage()&&id!==DriveWorkspaces.currentId();
    const eligible=rows.filter(r=>!r.pending&&r.at<cutoff&&safe(r.id));
    ClassroomHome.panel('Review local retention',`<p>Review after ${days} days on this device. Active files and pending uploads are excluded. Drive originals and snapshots stay in place.</p>
      ${eligible.map((r,i)=>'<label><input type="checkbox" data-expired="'+i+'"> '+recordLabel(r.id)+' · '+new Date(r.at).toLocaleDateString()+' · '+(1+r.versions.length)+' versions</label>').join('')||'<p>No eligible copies.</p>'}
      <p>Deletion permanently removes checked browser copies and every older version in each. Download a backup before deleting.</p>
      ${eligible.length?'<button data-hub="clean" class="danger">Review deletion</button>':''}
      <button data-hub="back">Back to recovery</button>`,async(a,b,node)=>{
      if(a==='back')return open();
      guard();
      const chosen=[...node.querySelectorAll('[data-expired]:checked')].map(n=>eligible[n.dataset.expired]);
      if(!chosen.length)throw Error('Select copies to remove.');
      const signature=JSON.stringify(chosen.map(r=>r.id));
      if(b.dataset.review!==signature){
        b.dataset.review=signature;b.textContent='Permanently delete '+chosen.length+' local copies and all their versions?';return;
      }
      await BrowserDataStore.expireReviewed(chosen,cutoff,id=>node.open&&safe(id));
      if(node.open)return open();
    });
  }
  async function open(){
    guard();
    await ensureAppSnapshotsLoaded();
    const removed=appSnapshots().filter(r=>r.reason?.startsWith('recycle:'));
    const rows=await BrowserDataStore.recoveryRecords();
    const estimate=await navigator.storage?.estimate?.().catch(()=>null);
    guard();
    const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
    const cfg=googleDriveConfig(),user=uiState.googleDriveUser;
    const current=DriveWorkspaces.currentId();
    const cards=rows.map((r,i)=>`<article><strong>${recordLabel(r.id)}</strong>
      ${current!==r.id&&!r.pending&&Date.now()-r.at>reviewDays()*86400000?'<b>Review retention</b>':''}
      <span>${r.pending?'Pending upload':'Encrypted recovery'} · ${size(r.size)}</span>
      <small>${new Date(r.at).toLocaleString()}</small>
      ${r.versions.length?'<label>Recovery version<select id="restoreVersion'+i+'"><option value="-1">Latest</option>'+r.versions.map((at,j)=>'<option value="'+j+'">'+new Date(at).toLocaleString()+'</option>').join('')+'</select></label>':''}
      <div class="hubBar"><button data-hub="verify" data-i="${i}">Verify</button>
      <button class="secondary" data-hub="compare" data-i="${i}">Compare with open planner</button>
      <button class="secondary" data-hub="restoreItems" data-i="${i}">Recover individual items</button>
      <button class="secondary" data-hub="download" data-i="${i}">Download</button>
      ${r.pending&&cfg.fileId===r.id?'<button data-hub="retry">Retry sync</button>':''}
      ${current!==r.id?'<button class="danger" data-hub="remove" data-i="'+i+'">Delete</button>':''}</div></article>`).join('');
    const node=ClassroomHome.panel('Data & recovery',`<p>Drive · ${hasUsableGoogleDriveToken()?esc(user?.emailAddress||user?.displayName||'Connected'):'Disconnected'} · ${esc(uiState.driveSyncLabel||'No active transfer')}</p>
      <details><summary>Privacy & retention</summary>
      <p>Local saves, recovery files and snapshots use this browser. Shared Drive editors can read ordinary notes after unlocking a full file. Check the recipient and fields before sharing. Downloaded files are outside this inventory.</p>
      <label>Review browser recovery copies after this many days<input type="number" id="retentionDays" min="1" max="3650" value="${reviewDays()}"></label>
      <button data-hub="retention">Save interval and review copies</button></details>
      <p>Last local save · ${saveMeta().localLastSavedAt?esc(new Date(saveMeta().localLastSavedAt).toLocaleString()):'Unknown'}</p>
      <p>Last Drive save · ${cfg.lastSavedAt?esc(new Date(cfg.lastSavedAt).toLocaleString()):'Unknown'}</p>
      <p>${rows.length} encrypted recovery copies · ${size(rows.reduce((n,r)=>n+r.size,0))}${estimate?.quota?' · '+size(Math.max(0,estimate.quota-estimate.usage))+' available for this site':''}</p>
      <p>${appSnapshots().length} of ${snapshotRetentionStorageLimit()} snapshot slots used · ${rows.filter(r=>r.pending).length} uploads pending</p>
      ${estimate?.quota&&estimate.usage/estimate.quota>=.8?'<p role="alert">Browser storage is over 80% full. Download a backup before clearing any copies.</p>':''}
      <p>Download a copy, then use Open save or backup to restore it. Files remain encrypted. Verification leaves your current class unchanged.</p>
      <details><summary>Deleted items (${removed.length})</summary>
      <p>Recover a whole period as an unlinked copy in this file. It includes roster data. Your snapshot limit applies.</p>
      ${removed.map((r,i)=>`<p>${esc(r.name)} · ${new Date(r.createdAt).toLocaleString()} <button data-hub="previewDeleted" data-i="${i}">Review items</button> <button data-hub="recoverClass" data-i="${i}">Recover as copy</button></p>`).join('')}</details>
      <label>Copy password <input type="password" autocomplete="off" id="recoverySecret"></label>
      <div id="verifyStatus" role="status"></div><div class="hubCards">${cards||'No Drive recovery files or browser planner copies on this device.'}</div>`,async(a,b)=>{
      guard();
      if(a==='retention')return retention(rows,Number(el('retentionDays').value));
      if(a==='previewDeleted')return Recycle.recover(removed[b.dataset.i]?.id,true);
      if(a==='recoverClass')return Recycle.recover(removed[b.dataset.i]?.id);
      if(a==='retry'){DriveRecovery.resume();return;}
      const row=rows[Number(b.dataset.i)],record=await DriveRecovery.read(row.id);
      guard();if(!node.open)return;
      if(!record||record.at!==row.at)throw Error('This copy changed. Reopen Data & recovery.');
      const index=Number(node.querySelector('#restoreVersion'+b.dataset.i)?.value??-1);
      const chosen=index<0?record:record.versions[index];
      if(a==='download')return downloadText('recovery-'+chosen.at+'.json',chosen.payload);
      if(a==='verify'||a==='compare'||a==='restoreItems'){
        const field=node.querySelector('#recoverySecret'),status=node.querySelector('#verifyStatus');
        const password=field.value;field.value='';
        status.textContent='Checking file…';
        try{const count=await verify(chosen,password,a==='compare',a==='restoreItems');
          if(!node.open)return;
          guard();
          if(a==='restoreItems')return recoverItems(count);
          status.textContent=a==='compare'?count:'Verified · '+count+' classes · '+new Date(chosen.at).toLocaleString();}
        catch(error){status.textContent=error.message?.startsWith('Open the original')?error.message:'Could not verify. Check the password and keep the original file.';}
      }
      if(a==='remove'){
        if(row.id===DriveWorkspaces.currentId())throw Error('Close this file before deleting its recovery copy.');
        b.textContent=row.pending?'Permanently delete unsynced edits?':'Delete all versions permanently?';
        b.dataset.hub='confirm';return;
      }
      if(a==='confirm'){
        if(row.id===DriveWorkspaces.currentId()||!await DriveRecovery.remove(row.id))throw Error('Could not remove this record.');
        return open();
      }
    });
  }
  return {open,verify,differences};
})();
