import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{await ready(page);await page.evaluate(()=>Classroom.navigate('chart'));});

test('12.0.1 Drive sharing remaps internal IDs, excludes identifiers independently and preserves relationships',async({page})=>{
  const report=await page.evaluate(async()=>{
    const E=ClassroomEngine;
    state.students=[normalizeStudent({id:'INTERNAL1',schoolId:'SCHOOL1',sourceIdentifiers:{import:'SOURCE1',identifier:'SCHOOL1',email:'SOURCE6'},sourceUserId:'SOURCE2',
      sourceSystem:'SOURCE3',sourceCourseId:'SOURCE4',firstName:'James',notesPrivate:'SEALED1',requirements:{minDistanceStudentIds:['INTERNAL2']}}),
      normalizeStudent({id:'INTERNAL2',firstName:'Alex'})];
    const room=E.template('rows');E.seats(room)[0].assignedStudentId='INTERNAL1';E.commit(room,'Rows',true);
    const cls=JSON.parse(exportState('current',{commitIdentity:false})).classes[0];
    cls.groups=[{id:'g',name:'Green',studentIds:['INTERNAL1'],sourceGroupId:'SOURCE5'}];
    cls.todaySession=normalizeTodaySession({active:true,masterAssignments:snapshotAssignments(),absentStudentIds:['INTERNAL2']});
    cls.lessons=[{name:'PRIVATEHISTORY',items:[]}];
    cls.seatingPlans=[normalizeSeatingPlan({...cls,name:'Reading'})];
    cls.students[0].accommodationHistory=[{reason:'PRIVATEHISTORY'}];
    const key='private-demo-password';
    const c=await ClassPrivacy.restrict(deepClone(cls),'seal',key,'team',true);
    const [a,b]=c.students;
    const [note]=JSON.parse(await decryptTextEnvelope(JSON.parse(c.protectedNotes),key));
    const normal=await ClassPrivacy.restrict(deepClone(cls),'omit','','team');
    const school=await ClassPrivacy.restrict(deepClone(cls),'omit','','team',false,{school:true});
    const external=await ClassPrivacy.restrict(deepClone(cls),'omit','','team',false,{source:true});
    return [external.students[0].sourceIdentifiers,!/INTERNAL|PRIVATEHISTORY|SCHOOL|SOURCE|SEALED1/.test(JSON.stringify([normal,c])),note.id===a.id,note.text,
      a.requirements.minDistanceStudentIds[0]===b.id,c.groups[0].studentIds[0]===a.id,c.todaySession.absentStudentIds[0]===b.id,
      c.todaySession.masterAssignments.__freeform[0].assignedStudentId===a.id,E.seats(c.seatingPlans[0].freeformLayout)[0].assignedStudentId===a.id,
      school.students[0].schoolId,school.students[0].sourceUserId,external.students[0].schoolId===external.students[0].id&&external.students[0].schoolId!==external.students[1].schoolId,external.students[0].sourceUserId,getStudent('INTERNAL1').schoolId];
  });
  expect(report).toEqual([{email:'SOURCE6'},true,true,'SEALED1',true,true,true,true,true,'SCHOOL1','',true,'SOURCE2','SCHOOL1']);
  await page.evaluate(()=>DrivePollingV66.open());
  await page.locator('#driveClassCopy > summary').click();
  await page.locator('#copyOptions summary').click();
  await expect(page.locator('#copyPreview')).toContainText('School IDs excluded');
  await page.check('#copyExtra');
  await expect(page.locator('#copyPreview')).toContainText('Import identifiers excluded');
  await page.check('#copySchoolId');
  await expect(page.locator('#copyPreview')).toContainText('School IDs included');
});

test('12.4 merged edits cannot seat the same pupil twice or bypass later needs and locks',async({page})=>{
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,api=SharedDriveCollaborationV64;
    addStudent({id:'pupil',firstName:'Sam'});
    E.commit(E.template('rows'),'Setup',true);
    const base=JSON.parse(exportState('all',{commitIdentity:false})),local=deepClone(base),remote=deepClone(base);
    const one=E.seats(local.classes[0].freeformLayout),two=E.seats(remote.classes[0].freeformLayout);
    const check=()=>{
      const merged=api.mergeThreeWay(base,local,remote);
      try{api.checkCombinedSeating(merged,{local,remote});return 'ok';}catch(e){return e.message}
    };
    one[0].assignedStudentId='pupil';
    two.at(-1).assignedStudentId='pupil';
    const duplicate=check();
    one[0].assignedStudentId=null;
    local.classes[0].students[0].requirements.front='require';
    const needs=check();
    local.classes[0].students[0].requirements.front='none';
    one.at(-1).locked=true;
    const locked=check();
    one.at(-1).locked=false;
    return [/Conflicting seats/.test(duplicate),/seat requirement/.test(needs),/locked item/.test(locked),check(),E.seats(E.fresh()).some(s=>!!s.assignedStudentId)];
  })).toEqual([true,true,true,'ok',false]);
});

test('12.4 Drive selection stays on its own revision and revoked access disables writes',async({page})=>{
  const result=await page.evaluate(async()=>{
    const E=ClassroomEngine;
    addStudent({id:'LOCAL-PUPIL',schoolId:'PRIVATE-ID',firstName:'StudentName'});
    const l=E.template('rows');E.seats(l)[0].assignedStudentId='LOCAL-PUPIL';E.commit(l,'Set',true);
    uiState.googleDriveAccessToken='simulated';uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    const payload=await exportPayload('all');
    const file={id:'shared',name:'Room',ownedByMe:false,capabilities:{canEdit:true},version:'1',md5Checksum:'same',appProperties:{}};
    let revoked=false;
    const patches=[];
    window.googleDriveFetch=async(url,options={})=>{
      if(revoked)throw Object.assign(new Error('Gone'),{driveStatus:404});
      if(url.includes('/about?'))return Response.json({user:{displayName:'Taylor',permissionId:'111'}});
      if(url.includes('alt=media'))return new Response(payload);
      if(options.method==='PATCH'){
        const patch=JSON.parse(options.body).appProperties;
        patches.push(patch);Object.assign(file.appProperties,patch);
      }
      return Response.json(file);
    };
    await loadGoogleDriveFileById({id:'shared'},{direct:true,live:true});
    Classroom.navigate('chart');
    await DrivePollingV66.checkNow();
    const disabled=Object.values(patches.at(-1))[0].split('|')[3]==='';
    el('driveShareFocus').checked=true;
    document.querySelector('#cpPaper [data-item]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await DrivePollingV66.checkNow();
    const token=Object.values(patches.at(-1))[0].split('|')[3];
    file.appProperties.cp8_123=Date.now()+'|chart|Robin|'+token;
    await DrivePollingV66.checkNow();
    const marked=!!document.querySelector('#cpPaper [data-drive-focus]');
    file.appProperties.cp8_123=Date.now()+'|chart|Robin|older.0.i.0';
    await DrivePollingV66.checkNow();
    const cleared=!document.querySelector('#cpPaper [data-drive-focus]');
    revoked=true;
    await DrivePollingV66.checkNow();
    return [disabled,marked,cleared,!/LOCAL-PUPIL|PRIVATE-ID|StudentName/.test(JSON.stringify(patches)),uiState.googleDriveAccessRole];
  });
  expect(result).toEqual([true,true,true,true,'reader']);
});

test('12.4 reverse a single furniture move, preserving other changes and respecting locks',async({page})=>{
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine;
    E.commit(E.template('rows'),'Initial room',true);
    const l=E.fresh(),first=E.seats(l)[0],start=first.x;
    first.x+=9;
    E.commit(l,'Move desk',true);
    const entry=activeClassRecord().teamLog.at(-1);
    const other=E.fresh();E.seats(other)[1].label='Second';E.commit(other,'Rename',true);
    ClassroomTeam.revert(entry);
    const reverse=activeClassRecord().teamLog.at(-1);
    const current=E.fresh();E.seats(current)[0].locked=true;E.commit(current,'Lock');
    let blocked=false;
    try{ClassroomTeam.revert(reverse);}catch(e){blocked=/changed|locked/.test(e.message)}
    const [a,b]=E.seats(E.fresh());
    return [a.x===start,b.label,blocked];
  })).toEqual([true,'Second',true]);
});

test('12.4 ownership guidance requires an eligible owner and never changes permissions automatically',async({page})=>{
  const report=await page.evaluate(async()=>{
    updateGoogleDriveSettings({googleDriveFileId:'current'},{persist:false});
    const meta={id:'current',name:'Shared example',ownedByMe:true,webViewLink:'https://drive.google.com/file/d/current/view',
      capabilities:{canEdit:true,canShare:true,canCopy:true},permissions:[]};
    const writes=[];
    uiState.googleDriveUser={displayName:'Alex',permissionId:'owner'};
    window.googleDriveFetch=async(url,opts={})=>{
      if((opts.method||'GET')!=='GET')writes.push(url);
      return Response.json(meta);
    };
    const refresh=async()=>{
      SharedDriveCollaborationV64.openManager();
      await new Promise(r=>setTimeout(r,25));
      return !el('ownershipPanel').hidden;
    };
    const owner=await refresh(),notice=el('ownershipPanel').textContent;
    el('ownershipDrive').click();
    const scriptBlocked=!el('ownershipDrive').hasAttribute('href');
    meta.ownedByMe=false;const editor=await refresh();
    meta.ownedByMe=true;meta.driveId='shared';const shared=await refresh();
    delete meta.driveId;meta.capabilities.canShare=false;const limited=await refresh();
    return [owner,notice.includes('copy just this class'),scriptBlocked,editor,shared,limited,writes];
  });
  expect(report).toEqual([true,true,true,false,false,false,[]]);
});

test('12.4 classroom copying respects hidden attendance and excludes unused designs',async({page})=>{
  expect(await page.evaluate(async()=>{
    const c=createClassRecord('Example');
    c.customObjects=[{type:'custom-private',label:'Unused label'}];
    await ClassPrivacy.restrict(c,'omit','','team',true);
    uiState.sharedDriveInterfacePolicy={capabilities:{setup:'view',room:'view',seating:'view',attendance:'none',share:'edit'}};
    const available=ClassPrivacy.mayCopy(),details=ClassPrivacy.mayCopy(true);
    DrivePollingV66.open();
    const disabled=el('copyExtra').disabled;
    uiState.googleDriveCapabilities={canCopy:false};
    return [available,details,disabled,ClassPrivacy.mayCopy(),c.customObjects.length];
  })).toEqual([true,false,true,false,0]);
});
