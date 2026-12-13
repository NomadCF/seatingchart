// Recovery works with the network disconnected. Never place plaintext in a card.
const RecoveryCenter=(()=>{
  const esc=escapeHtml;
  async function verify(record,password,compare=false){
    if(!password)throw Error('Enter the password for this copy.');
    const envelope=JSON.parse(record.payload);
    const parsed=JSON.parse(await decryptTextEnvelope(envelope,password));
    assertSupportedSaveDocument(parsed);
    assertEnvelopePayloadCompatibility(envelope,parsed,'Recovery copy');
    validateImportDocument(parsed,'Recovery copy');
    await verifyBackupManifest(parsed);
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
      for(const [label,fields] of Object.entries({Attendance:['todaySession','daily'],Plans:['seatingPlans','temporarySeats','rotationHistory','rotationDays','nextRotation'],Class:['name','bell','roomLink','archived','academicYear','term','chartMeta'],Roster:['students','rosterArchive'],Room:['freeformLayout','cells','customObjects'],Rules:['groups','zones'],Team:['teamLog'],Protected:['protectedNotes']})){
        if(fields.some(k=>stableJsonStringify(now[k]??null)!==stableJsonStringify(old[k]??null)))changes.push(label);
      }
      if(changes.length)rows.push(now.name+' · '+changes.join(', '));
    }
    for(const cls of byId.values())rows.push(cls.name+' · open planner only');
    return rows.join(' | ')||'No differences in the compared sections.';
  }
  async function open(){
    await ensureAppSnapshotsLoaded();
    const removed=appSnapshots().filter(r=>r.reason?.startsWith('recycle:'));
    const rows=await BrowserDataStore.recoveryRecords();
    const estimate=await navigator.storage?.estimate?.().catch(()=>null);
    const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
    const cfg=googleDriveConfig(),user=uiState.googleDriveUser;
    const current=cfg.fileId;
    const cards=rows.map((r,i)=>`<article><strong>${current===r.id?esc(cfg.fileName||'Current file'):'File …'+esc(r.id.slice(-8))}</strong>
      ${Date.now()-r.at>APP_CONFIG.district.reviewAfterDays*86400000?'<b>Review retention</b>':''}
      <span>${r.pending?'Pending upload':'Encrypted recovery'} · ${size(r.size)}</span>
      <small>${new Date(r.at).toLocaleString()}</small>
      ${r.versions.length?'<label>Recovery version<select id="restoreVersion'+i+'"><option value="-1">Latest</option>'+r.versions.map((at,j)=>'<option value="'+j+'">'+new Date(at).toLocaleString()+'</option>').join('')+'</select></label>':''}
      <div class="hubBar"><button data-hub="verify" data-i="${i}">Verify</button>
      <button class="secondary" data-hub="compare" data-i="${i}">Compare with open planner</button>
      <button class="secondary" data-hub="download" data-i="${i}">Download</button>
      ${r.pending&&current===r.id?'<button data-hub="retry">Retry sync</button>':''}
      ${current!==r.id?'<button class="danger" data-hub="remove" data-i="'+i+'">Delete</button>':''}</div></article>`).join('');
    const node=ClassroomHome.panel('Data & recovery',`<p>Drive · ${hasUsableGoogleDriveToken()?esc(user?.emailAddress||user?.displayName||'Connected'):'Disconnected'} · ${esc(uiState.driveSyncLabel||'No active transfer')}</p>
      <p>Last local save · ${saveMeta().localLastSavedAt?esc(new Date(saveMeta().localLastSavedAt).toLocaleString()):'Unknown'}</p>
      <p>Last Drive save · ${cfg.lastSavedAt?esc(new Date(cfg.lastSavedAt).toLocaleString()):'Unknown'}</p>
      <p>${rows.length} encrypted Drive copies · ${size(rows.reduce((n,r)=>n+r.size,0))}${estimate?.quota?' · '+size(Math.max(0,estimate.quota-estimate.usage))+' available for this site':''}</p>
      <p>${appSnapshots().length} of ${snapshotRetentionStorageLimit()} snapshot slots used · ${rows.filter(r=>r.pending).length} uploads pending</p>
      ${estimate?.quota&&estimate.usage/estimate.quota>=.8?'<p role="alert">Browser storage is over 80% full. Download a backup before clearing any copies.</p>':''}
      <p>Download a copy, then use Open save or backup to restore it. Files remain encrypted. Verification leaves your current class unchanged.</p>
      <details><summary>Deleted items (${removed.length})</summary>
      <p>Recover a whole period as an unlinked copy in this file. It includes roster data. Your snapshot limit applies.</p>
      ${removed.map((r,i)=>`<p>${esc(r.name)} · ${new Date(r.createdAt).toLocaleString()} <button data-hub="previewDeleted" data-i="${i}">Review items</button> <button data-hub="recoverClass" data-i="${i}">Recover as copy</button></p>`).join('')}</details>
      <label>Copy password <input type="password" autocomplete="off" id="recoverySecret"></label>
      <div id="verifyStatus" role="status"></div><div class="hubCards">${cards||'No Drive recovery files on this device.'}</div>`,async(a,b)=>{
      if(a==='previewDeleted')return Recycle.recover(removed[b.dataset.i]?.id,true);
      if(a==='recoverClass')return Recycle.recover(removed[b.dataset.i]?.id);
      if(a==='retry'){DriveRecovery.resume();return;}
      const row=rows[Number(b.dataset.i)],record=await DriveRecovery.read(row.id);
      if(!record||record.at!==row.at)throw Error('This copy changed. Reopen Data & recovery.');
      const index=Number(node.querySelector('#restoreVersion'+b.dataset.i)?.value??-1);
      const chosen=index<0?record:record.versions[index];
      if(a==='download')return downloadText('recovery-'+chosen.at+'.json',chosen.payload);
      if(a==='verify'||a==='compare'){
        const field=node.querySelector('#recoverySecret'),status=node.querySelector('#verifyStatus');
        const password=field.value;field.value='';
        status.textContent='Checking file…';
        try{const count=await verify(chosen,password,a==='compare');status.textContent=a==='compare'?count:'Verified · '+count+' classes · '+new Date(chosen.at).toLocaleString();}
        catch{status.textContent='Could not verify. Check the password and keep the original file.';}
      }
      if(a==='remove'){
        if(row.id===googleDriveConfig().fileId)throw Error('Close this file before deleting its recovery copy.');
        b.textContent=row.pending?'Permanently delete unsynced edits?':'Delete all versions permanently?';
        b.dataset.hub='confirm';return;
      }
      if(a==='confirm'){
        if(row.id===googleDriveConfig().fileId||!await DriveRecovery.remove(row.id))throw Error('Could not remove this record.');
        return open();
      }
    });
  }
  return {open,verify,differences};
})();
