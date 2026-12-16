import { test, expect } from '@playwright/test';

async function openSharing(page,shared=true){
  await page.goto('/index.html');
  await page.fill('#welcomeEncryptionKeyInput','test classroom password');
  await page.fill('#welcomeEncryptionKeyConfirmInput','test classroom password');
  await page.click('#welcomeSecurityStartBtn');
  await page.click('[data-cp=sample]');
  await expect(page.locator('#cpPaper')).toBeVisible();
  await page.evaluate(shared=>{
    // Discard the sample roster’s pending autosave before attaching the simulated Drive file.
    clearAutosaveSchedule();
    Object.assign(uiState,{googleDriveAccessToken:'simulated',googleDriveTokenExpiresAt:Date.now()+3600000,googleDriveUser:{permissionId:'owner',displayName:'Alex'}});
    updateGoogleDriveSettings({preferredStorage:'googleDrive',googleDriveFileId:'main',googleDriveFileName:'Class.json',googleDriveRemoteMd5:'abc'},{persist:false});
    const rows=[{id:'owner',type:'user',role:'owner',emailAddress:'teacher@example.org'}];
    const meta={id:'main',webViewLink:'https://drive.google.com/file/d/main/view?resourcekey=example',name:'Class.json',md5Checksum:'abc',version:'1',appProperties:{},capabilities:{canEdit:true,canShare:true},...(shared?{driveId:'team'}:{permissions:rows})};
    window.invite={rows,meta,requests:[],uploads:0};
    window.googleDriveFetch=async(url,opts={})=>{
      const u=new URL(url);
      if(u.pathname==='/drive/v2/files/main') {
        invite.lookups=(invite.lookups||0)+1;
        return Response.json({...meta,etag:'"body-tag"',editable:true,...invite.override});
      }
      if(u.pathname==='/upload/drive/v2/files/main') {
        invite.conditional=[opts.method,opts.headers['If-Match'],JSON.parse(opts.body).encrypted,u.searchParams.get('uploadType')];
        if(invite.stale)throw Object.assign(Error('Precondition failed'),{driveStatus:412});
      }
      if(url.includes('/about?'))return Response.json({user:uiState.googleDriveUser});
      if(u.pathname.endsWith('/permissions')){
        if(opts.method==='POST'){
          invite.requests.push(u.searchParams.get('sendNotificationEmail'));
          if(invite.denied)throw Error('Sharing outside your school is disabled.');
          const row={id:'guest',...JSON.parse(opts.body)};
          rows.push(row);return Response.json(row);
        }
        return Response.json(u.searchParams.has('pageToken')?{permissions:rows.slice(1)}:{permissions:rows.slice(0,1),nextPageToken:'next'});
      }
      if(opts.method==='DELETE'){rows.pop();return new Response(null,{status:204});}
      if(url.includes('/upload/')){invite.uploads++;meta.md5Checksum='updated';}
      else if(opts.method==='PATCH')Object.assign(meta.appProperties,JSON.parse(opts.body).appProperties);
      return Response.json(meta,{headers:invite.noHeader?{}:{ETag:'"revision"'}});
    };
    SharedDriveCollaborationV64.openManager();
  },shared);
  await expect(page.locator('#sharedDriveModal')).toBeVisible();
}
test('shared drive invitation saves the profile and lists the recipient after reopening',async({page})=>{
  await openSharing(page);
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.selectOption('#sharedDriveRole','writer');
  await page.selectOption('#sharedDriveInterfacePreset','room');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#sharedDrivePermissionList')).toContainText('guest@example.org',{timeout:12000});
  await expect(page.locator('#driveInviteResult')).toContainText('Editor');
  expect(await page.evaluate(()=>[invite.requests,invite.uploads,state.collaborationAccess.policies.guest.driveRole])).toEqual([['true'],1,'writer']);
  await page.click('#closeSharedDriveBtn');
  await page.evaluate(()=>SharedDriveCollaborationV64.openManager());
  await expect(page.locator('[data-permission-row=guest]')).toBeVisible();
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('already has access');
  expect(await page.evaluate(()=>invite.requests.length)).toBe(1);
});
test('Drive role labels fit and a denied invitation is explained beside Add',async({page})=>{
  await openSharing(page,false);
  await expect(page.locator('#sharedDrivePermissionList')).toContainText('teacher@example.org');
  await page.locator('#sharedDriveModal .shared-drive-capability-details summary').first().click();
  for(const width of [390,770,1024,1440]){
    await page.setViewportSize({width,height:820});
    const grid=page.locator("#sharedDriveCapabilityGrid");
    if(!await grid.isVisible()) await page.locator("#driveInviteForm summary").click();
    await expect(grid).toBeVisible();
    expect(await page.locator('#sharedDriveCapabilityGrid').evaluate(grid=>{
      const body=grid.closest('.modal-body');
      return body.scrollWidth<=body.clientWidth+1 && [...grid.querySelectorAll('label')].every(row=>{
        const [a,b]=[...row.children].map(el=>el.getBoundingClientRect());
        return a.width>100 && (a.right<=b.left || a.bottom<=b.top) && b.right<=grid.getBoundingClientRect().right+1;
      });
    })).toBe(true);
  }
  await page.evaluate(()=>invite.denied=true);
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.uncheck('#sharedDriveNotify');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('outside your school');
  await expect(page.locator('#sharedDriveEmail')).toHaveValue('guest@example.org');
  await expect(page.locator('#sharedDrivePermissionList')).not.toContainText('guest@example.org');
  expect(await page.evaluate(()=>invite.requests)).toEqual(['false']);
});
test('My Drive invites a viewer without email and rolls back a failed profile save',async({page})=>{
  await openSharing(page,false);
  await expect(page.locator('#sharedDrivePermissionList')).toContainText('teacher@example.org');
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.uncheck('#sharedDriveNotify');
  await page.selectOption('#sharedDriveInterfacePreset','room');
  await page.evaluate(()=>{
    const save=window.writeGoogleDriveSaveFile;
    window.writeGoogleDriveSaveFile=async()=>{window.writeGoogleDriveSaveFile=save;return false;};
  });
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('could not be saved');
  expect(await page.evaluate(()=>invite.rows.map(row=>row.id))).toEqual(['owner']);
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('Viewer. No email sent.');
  await expect(page.locator('[data-permission-row=guest]')).toContainText('guest@example.org');
  expect(await page.evaluate(()=>[invite.requests,invite.uploads])).toEqual([['false','false'],1]);
});

for (const role of ['reader','writer']) test('standard '+role+' invitation works without a revision header or file upload',async({page})=>{
  await openSharing(page,false);
  await page.evaluate(()=>invite.noHeader=true);
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.selectOption('#sharedDriveRole',role);
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('Email notification requested');
  await expect(page.locator('[data-permission-row=guest]')).toContainText(role);
  expect(await page.evaluate(()=>[invite.lookups||0,invite.uploads])).toEqual([0,0]);
});

test('missing header uses matched conditional media for a custom invitation and regular save',async({page})=>{
  await openSharing(page);
  await page.evaluate(()=>invite.noHeader=true);
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.selectOption('#sharedDriveRole','writer');
  await page.selectOption('#sharedDriveInterfacePreset','room');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('added as a Drive Editor');
  expect(await page.evaluate(()=>[invite.conditional,invite.uploads,state.collaborationAccess.policies.guest.preset])).toEqual([['PUT','"body-tag"',true,'media'],1,'room']);
  await page.click('#closeSharedDriveBtn');
  expect(await page.evaluate(async()=>[await writeGoogleDriveSaveFile({announce:false}),invite.uploads])).toEqual([true,2]);
});

test('custom invitation aborts on changed metadata, weak validators and rejected conditions',async({page})=>{
  await openSharing(page);
  await page.evaluate(()=>invite.noHeader=true);
  await page.fill('#sharedDriveEmail','guest@example.org');
  await page.selectOption('#sharedDriveRole','writer');
  await page.selectOption('#sharedDriveInterfacePreset','room');
  for(const [value,reason] of [[{version:'2'},'could not be matched'],[{etag:'W/"weak"'},'editable revision'],[{},'Another edit']]){
    await page.evaluate(override=>{invite.override=override;invite.stale=true;},value);
    await page.click('#addSharedDrivePermissionBtn');
    await expect(page.locator('#driveInviteResult')).toContainText(reason);
    expect(await page.evaluate(()=>[invite.rows.length,invite.uploads,!!state.collaborationAccess.policies.guest])).toEqual([1,0,false]);
  }
  expect(await page.evaluate(async()=>{
    const recovery=await DriveRecovery.read('main');
    const plain=await decryptTextEnvelope(JSON.parse(recovery.payload),currentSessionEncryptionKey());
    return !!JSON.parse(plain).collaborationAccess?.policies?.guest;
  })).toBe(false);
});

test('active Drive link copies with its resource key and manual fallback without granting access',async({page})=>{
  await openSharing(page);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async text=>{if(window.blockCopy)throw Error('blocked');window.copied=text;}
  }}));
  const field=page.locator('#sharedDriveLink');
  await field.click();
  await expect(page.locator('#driveLinkResult')).toContainText('link copied');
  expect(await page.evaluate(()=>window.copied)).toBe('https://drive.google.com/file/d/main/view?resourcekey=example');
  await page.evaluate(()=>window.blockCopy=true);
  await page.click('#copySharedDriveLinkBtn');
  await expect(page.locator('#driveLinkResult')).toContainText('blocked');
  expect(await field.evaluate(f=>f.selectionStart===0 && f.selectionEnd===f.value.length)).toBe(true);
  await page.evaluate(()=>{window.blockCopy=false;window.copied='';pageSettings().googleDriveFileId='different';});
  await page.click('#copySharedDriveLinkBtn');
  expect(await page.evaluate(()=>[window.copied,invite.requests.length,invite.uploads])).toEqual(['',0,0]);
});
