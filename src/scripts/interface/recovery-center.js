// Recovery works with the network disconnected. Never place plaintext in a card.
const RecoveryCenter=(()=>{
  const esc=escapeHtml;
  async function verify(record,password){
    if(!password)throw Error('Enter the password for this copy.');
    const envelope=JSON.parse(record.payload);
    const parsed=JSON.parse(await decryptTextEnvelope(envelope,password));
    assertSupportedSaveDocument(parsed);
    assertEnvelopePayloadCompatibility(envelope,parsed,'Recovery copy');
    validateImportDocument(parsed,'Recovery copy');
    await verifyBackupManifest(parsed);
    return parsed.classes.length;
  }
  async function open(){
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
      <button class="secondary" data-hub="download" data-i="${i}">Download</button>
      ${r.pending&&current===r.id?'<button data-hub="retry">Retry sync</button>':''}
      ${current!==r.id?'<button class="danger" data-hub="remove" data-i="'+i+'">Delete</button>':''}</div></article>`).join('');
    const node=ClassroomHome.panel('Data & recovery',`<p>Drive · ${hasUsableGoogleDriveToken()?esc(user?.emailAddress||user?.displayName||'Connected'):'Disconnected'} · ${esc(uiState.driveSyncLabel||'No active transfer')}</p>
      <p>Last local save · ${saveMeta().localLastSavedAt?esc(new Date(saveMeta().localLastSavedAt).toLocaleString()):'Unknown'}</p>
      <p>Last Drive save · ${cfg.lastSavedAt?esc(new Date(cfg.lastSavedAt).toLocaleString()):'Unknown'}</p>
      <p>${rows.length} encrypted Drive copies · ${size(rows.reduce((n,r)=>n+r.size,0))}${estimate?.quota?' · '+size(Math.max(0,estimate.quota-estimate.usage))+' available for this site':''}</p>
      <p>Download a copy, then use Open save or backup to restore it. Files remain encrypted. Verification leaves your current class unchanged.</p>
      <label>Copy password <input type="password" autocomplete="off" id="recoverySecret"></label>
      <div id="verifyStatus" role="status"></div><div class="hubCards">${cards||'No Drive recovery files on this device.'}</div>`,async(a,b)=>{
      if(a==='retry'){DriveRecovery.resume();return;}
      const row=rows[Number(b.dataset.i)],record=await DriveRecovery.read(row.id);
      if(!record||record.at!==row.at)throw Error('This copy changed. Reopen Data & recovery.');
      const index=Number(node.querySelector('#restoreVersion'+b.dataset.i)?.value??-1);
      const chosen=index<0?record:record.versions[index];
      if(a==='download')return downloadText('recovery-'+chosen.at+'.json',chosen.payload);
      if(a==='verify'){
        const field=node.querySelector('#recoverySecret'),status=node.querySelector('#verifyStatus');
        const password=field.value;field.value='';
        status.textContent='Checking file…';
        try{const count=await verify(chosen,password);status.textContent='Verified · '+count+' classes · '+new Date(chosen.at).toLocaleString();}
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
  return {open,verify};
})();
