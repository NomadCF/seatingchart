import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('share');
    clearAutosaveSchedule();
    window.google={accounts:{oauth2:{initTokenClient:options=>({
      requestAccessToken:()=>options.callback({access_token:'simulated',expires_in:3600})
    })}}};
    const owner={permissionId:'owner',displayName:'Alex',emailAddress:'teacher@example.org'};
    const rows=[{id:'owner',type:'user',role:'owner',emailAddress:owner.emailAddress}];
    window.teamTest={uploads:[],grants:[],rows};
    window.googleDriveFetch=async(url,opts={})=>{
      const path=new URL(url).pathname;
      if(path.endsWith('/about'))return Response.json({user:owner});
      if(path==='/drive/v3/files')return Response.json({files:[teamTest.file || {id:'folder'}]});
      if(path==='/upload/drive/v3/files'){
        if(teamTest.fail)throw Error('Test failure');
        const parts=opts.body.split('\r\n');
        const meta=JSON.parse(parts[3]);
        teamTest.uploads.push({meta,payload:JSON.parse(parts[7])});
        teamTest.file={...meta,id:'new-file',ownedByMe:true,md5Checksum:'new-md5',version:'1',permissions:rows,
          webViewLink:'https://drive.google.com/file/d/new-file/view',
          capabilities:{canEdit:true,canShare:true,canCopy:true}};
        return Response.json(teamTest.file);
      }
      if(path.endsWith('/permissions')){
        if(opts.method==='POST'){
          const data=JSON.parse(opts.body);
          teamTest.grants.push({path,email:data.emailAddress,role:data.role});
          const row={id:'guest',...data};
          rows.push(row);return Response.json(row);
        }
        return Response.json({permissions:rows});
      }
      if(path==='/drive/v3/files/new-file')return Response.json({...teamTest.file,...teamTest.remoteChange});
      throw Error('Unexpected request '+path);
    };
  });
  await page.click('[data-cp=drive-connect]');
  await expect.poll(()=>page.evaluate(()=>uiState.googleDriveUser?.permissionId)).toBe('owner');
});

test('Share workspace makes its first encrypted save only on a valid invitation',async({page})=>{
  await page.click('[data-cp=drive-invite]');
  await expect(page.locator('#driveInviteDisclosure')).toContainText('saves all classes');
  await expect(page.locator('#addSharedDrivePermissionBtn')).toBeEnabled();
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('valid Google account');
  expect(await page.evaluate(()=>teamTest.uploads.length)).toBe(0);
  await page.fill('#sharedDriveEmail','recipient@example.org');
  await page.selectOption('#sharedDriveRole','writer');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('added as a Drive Editor',{timeout:15000});
  await expect(page.locator('#sharedDrivePermissionList')).toContainText('recipient@example.org');
  expect(await page.evaluate(()=>[teamTest.uploads.map(u=>u.payload.encrypted),teamTest.grants,googleDriveConfig().fileId,DrivePollingV66.isLive()])).toEqual([
    [true],[{path:'/drive/v3/files/new-file/permissions',email:'recipient@example.org',role:'writer'}],'new-file',true
  ]);
});

test('Work together accepts an unlinked workspace but a failed save never grants access',async({page})=>{
  await page.click('[data-cp=drive-team]');
  await page.click('#openSharedDriveFromPollingBtn');
  await page.evaluate(()=>teamTest.fail=true);
  await page.fill('#sharedDriveEmail','recipient@example.org');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('No invitation was sent');
  expect(await page.evaluate(()=>[teamTest.grants,googleDriveConfig().fileId])).toEqual([[],'']);
});

test('Sharing verifies the encrypted workspace revision before inviting anyone',async({page})=>{
  await page.click('[data-cp=drive-invite]');
  await page.evaluate(()=>teamTest.remoteChange={md5Checksum:'someone-else-edited'});
  await page.fill('#sharedDriveEmail','recipient@example.org');
  await page.click('#addSharedDrivePermissionBtn');
  await expect(page.locator('#driveInviteResult')).toContainText('Cannot invite');
  expect(await page.evaluate(()=>[teamTest.uploads.length,teamTest.grants])).toEqual([1,[]]);
});

test('Classroom copy invite targets only the separate file and refuses a changed revision',async({page})=>{
  await page.click('[data-cp=drive-invite]');
  await page.click('#driveCopyFromManager');
  await expect(page.locator('#driveClassCopy')).toBeVisible();
  await expect(page.locator('#openSharedDriveFromPollingBtn')).toBeHidden();
  for(const id of ['driveClassPassword','driveClassConfirm'])await page.fill('#'+id,'separate class password');
  await page.click('#createDriveClassCopy');
  await page.fill('#driveCopyEmail','copy@example.org');
  await page.evaluate(()=>teamTest.file.md5Checksum='changed');
  await page.click('#inviteDriveCopy');
  await expect(page.locator('#driveCopyInviteResult')).toContainText('Cannot invite');
  expect(await page.evaluate(()=>teamTest.grants)).toEqual([]);
  await page.evaluate(()=>teamTest.file.md5Checksum='new-md5');
  await page.click('#inviteDriveCopy');
  await expect(page.locator('#driveCopyInviteResult')).toContainText('copy@example.org added as Viewer');
  expect(await page.evaluate(()=>[teamTest.uploads.map(u=>u.meta.appProperties.teamCopy),teamTest.grants,googleDriveConfig().fileId])).toEqual([
    ['true'],[{path:'/drive/v3/files/new-file/permissions',email:'copy@example.org',role:'reader'}],''
  ]);
  await page.click('#openCreatedCopyBtn');
  await expect(page.locator('#googleDriveFileModal')).toBeVisible();
  await expect(page.locator('#driveLiveOpen')).toBeChecked();
  expect(await page.evaluate(()=>uiState.googleDriveSelectedFileId)).toBe('new-file');
});
