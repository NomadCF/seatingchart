  function action(a,shareVerified=false){
    if(a==='guest'||a==='back'){
      showCover(a==='guest');
      if(a==='guest')$('Names').focus();else el('welcomeEncryptionKeyInput').focus();
      return;
    }
    if(['teams','one','random'].includes(a))return random(a);
    if(a==='erase'||a==='reload'){
      $('Names').value=a==='erase'?'':seatingStudents().map(s=>studentDisplay(s)).join('\n');
      $('Results').textContent='';$('Names').focus();return;
    }
    if(!live||!visible())return;
    if(page!=='share' && !shareVerified && ['print','printOptions','safe','export','team-log','drive-team','audience','rollCall'].includes(a)
       && promptForShareAccess(()=>action(a,true)))return;
    if(a==='logout')return requestPlannerLogout();
    if(a==='dismiss')return dismiss();
    if(a==='needResults')return NeedsPlacement.details();
    if(a==='dismissResults'){NeedsPlacement.clear();return render();}
    if(a==='menu'){
      drawer=!drawer;root.classList.toggle('cp-open',drawer);
      $('DetailMenu').setAttribute('aria-expanded',String(drawer));
      const toggle=root.querySelector('.cp-mast button[data-cp=menu]');
      toggle?.setAttribute('aria-expanded',String(drawer));
      if(drawer)(root.querySelector('nav .current')||$('Toolkit'))?.focus();
      else (detail?$('DetailMenu'):toggle)?.focus();
      return;
    }
    root.querySelector('.cp-mast button[data-cp=menu]')?.setAttribute('aria-expanded','false');
    drawer=false;root.classList.remove('cp-open');$('DetailMenu').setAttribute('aria-expanded','false');
    if($('Popover')?.querySelector('.cp-menu-tools'))dismiss();
    if(a.startsWith('nav-'))return navigate(a.slice(4));
    if(a.startsWith('advanced-'))return openWorkspace(a.slice(9));
    if(a.startsWith('section-'))return openWorkspace('setup',a.slice(8));
    if(a.startsWith('filterTools-')||a==='clearTools'){
      toolGroup=a==='clearTools'?'':a.slice(12);
      if(a==='clearTools')toolQuery='';
      render();root.querySelector('[data-cp="filterTools-'+toolGroup+'"]')?.focus({preventScroll:true});return;
    }
    if(a.startsWith('layout-'))return loadLayout(a.slice(7));
    if(a.startsWith('detach-')){
      const item=room.objects[Number(a.slice(7))];
      if(!item||item.type==='seat'||item.type==='table')return;
      locked(current());item.tableRef='';item.groupId='';select(item);return saveEdit('Detach furniture');
    }
    if(a.startsWith('needs-'))return openStudentEditModal(state.students[Number(a.slice(6))]?.id,{needsOnly:true});
    if(a.startsWith('pick-')){
      const id=state.students[Number(a.slice(5))].id;chosen=id===chosen?'':id;return render();
    }
    if(a.startsWith('edit-'))return openStudentEditModal(state.students[Number(a.slice(5))].id);
    if(a.startsWith('insert-set-'))return addRoomSet(a.slice(11));
    if(a.startsWith('kit-')){armed=armed===a.slice(4)?'':a.slice(4);return render();}
    const native={undo:'undoBtn',redo:'redoBtn',settings:'settingsBtn',lock:'pageLockBtn',export:'openExportSupportBtn',
      newClass:'newClassBtn',renameClass:'renameClassBtn',copyClass:'duplicateClassBtn',reuseClass:'classToolsBtn',deleteClass:'deleteClassBtn'};
    if(native[a]){
      dismiss();el(native[a]).click();
      if(['undo','redo'].includes(a)){reset();refresh();}
      return;
    }
    if(a==='generate')return generateSeating();
    if(roomTasks()[a])return openRoomTask(a);
    switch(a){
      case 'print':return mapDialog();
      case 'printMap':return printMap();
      case 'audience':return Audience.open();
      case 'rollCall':return RollCall.open();
      case 'saveMap':return downloadText('Room-plan.svg',$('Map').firstElementChild.outerHTML,'image/svg+xml;charset=utf-8');
      case 'printOptions':dismiss();return el('printBtn').click();
      case 'deskSet':return patternDialog();
      case 'armSet':return armSet();
      case 'fill':return fillDialog();
      case 'fillNow':return fillNow();
      case 'connections':return el('openInteroperabilityV69MenuBtn').click();
      case 'intelligence':
        el('openPlanningToolsBtn').click();
        return document.querySelector('#planningToolsModal [data-intelligence-tab]')?.click();
      case 'snapshot':return el('snapshotQuickBtn').click();
      case 'designer':return designItem(false);
      case 'customize':return designItem(true);
      case 'roomTools':return toolMenu('Room tools',['roomSize','deskSet','studio','twin','zones','savedRooms','audit','activities']);
      case 'seatReview':return SeatReview.open(chosen);
      case 'seatTools':return seatOptions();
      case 'needOrder':return NeedOrder.open();
      case 'savedRooms':return el('openRoomTemplatesBtn').click();
      case 'presets':
        go('design');
        root.querySelector('[data-room-set]')?.focus();
        return;
      case 'clearances':return RoomClearance.open();
      case 'library':return DesignLibrary.open();
      case 'lessons':return LessonPlans.open();
      case 'audit':return el('openFreeformAuditBtn').click();
      case 'clearSeats':return showInAppConfirm('Clear seat assignments for this class? The room and student list will stay in place.',()=>el('clearAssignmentsBtn').click(),{title:'Clear assignments?',confirmText:'Clear seats'});
      case 'studio':return RoomStudio.open('build');
      case 'global':return ClassroomWorkflowV53.openGlobalSearch();
      case 'commands':return ProductExperience.openCommandPalette();
      case 'import':dismiss();return openWorkspace('setup','import');
      case 'zones':return openWorkspace('setup','zones');
      case 'split':return TeamBuilder.open();
      case 'groups':return openGroupManagerModal();
      case 'save':return openSaveSetupModal();
      case 'help':case 'guides':dismiss();return window.GuidedLearning.openHelp();
      case 'guide':return window.GuidedLearning.forPage(page);
      case 'today':dismiss();return ClassroomWorkflowV53.openTodayMode();
      case 'plans':return ClassroomWorkflowV53.openSeatingPlans();
      case 'drive-connect':return ensureGoogleDriveToken(true).then(()=>uiState.googleDriveUser || SharedDriveCollaborationV64.fetchCurrentDriveUser(false)).catch(err=>setLiveStatusMessage(err.message));
      case 'drive-shared':return openGoogleDriveFileChooser({shared:true});
      case 'switch-file':return openGoogleDriveFileChooser({switcher:true});
      case 'drive-invite':return SharedDriveCollaborationV64.openManager();
      case 'drive-copy':return DrivePollingV66.openCopy();
      case 'drive-files':return openGoogleDriveFileChooser();
      case 'team-log':return ClassroomTeam.open(true);
      case 'drive-team':return DrivePollingV66.open();
      case 'safe':return ModernizationSuite.openSafeShare();
      case 'packs':return window.PlannerPacksV720.open();
      case 'daily':return DailyClass.open();
      case 'periods':return ClassPeriods.open();
      case 'directory':return StudentDirectory.open();
      case 'recovery':return RecoveryCenter.open();
      case 'workspace':return WorkspaceOptions.open();
      case 'home':return ClassroomHome.open();
      case 'classes':return modal('Manage classes','<p>'+esc(state.classes.find(c=>c.id===state.activeClassId)?.name||'')+'</p><div class="cp-duo">'+btn('newClass','New class','plus','primary')+btn('renameClass','Rename','design')+btn('copyClass','Duplicate','copy')+btn('reuseClass','Reuse a class','list')+btn('deleteClass','Delete','trash','cp-danger')+'</div>');
      case 'sample':return loadLayout('teams',true);
      case 'templates':return modal('Choose a layout',layouts(false));
      case 'add':return addNames();
      case 'append':case 'append-assign':return populate(a==='append-assign');
      case 'assign':return shuffleSeats();
      case 'cancel':chosen='';break;
      case 'names':showNames=!showNames;break;
      case 'minus':zoom=Math.max(1,zoom-.25);break;
      case 'plus':zoom=Math.min(4,zoom+.25);break;
      case 'fit':zoom=1;break;
      case 'focus':focus=!focus;break;
      case 'multi':multi=!multi;break;
      case 'clear':select(null);multi=false;break;
      case 'snap':room.canvas.snap=!room.canvas.snap;return saveEdit('Change snap');
      case 'roomSize':return roomSize();
      case 'resize':return resize();
      case 'pin':return pin();
      case 'unseat':{
        const s=assigned(chosen);locked([s]);s.assignedStudentId=null;chosen='';
        return saveEdit('Return to waiting list',false);
      }
      case 'update':return updateObject();
      case 'addLink':return attachmentPicker();
      case 'confirmLink':return attachItems(get(inspected),[room.objects[Number($('Link').value)]]);
      case 'attach':return attachItems(current().find(a=>a.type==='table'),current().filter(a=>a.type!=='table'&&a.type!=='seat'&&!a.tableRef));
      case 'rotate':locked(current());StudioModel.turn(current(),15);adjust(current());return saveEdit('Rotate furniture');
      case 'copy':return duplicate();
      case 'remove':{
        locked(current());
        if(current().some(o=>o.assignedStudentId||o.comment||o.anchorGroupIds?.length))throw Error('Move students or clear comments and reservations first.');
        room.objects=room.objects.filter(o=>!selected.has(o.id));select(null);return saveEdit('Remove furniture');
      }
      case 'zone':return modal('Create zone',field('Zone','Zone name','','maxlength="32" placeholder="Reading group"')+btn('makeZone','Create zone','plus','primary'));
      case 'makeZone':{
        const z=normalizeZoneRecord({name:$('Zone').value},room.zones.length);
        room.zones.push(z);current().filter(o=>o.type==='seat').forEach(o=>o.zoneIds.push(z.id));
        saveEdit('Create zone');dismiss();notify('Zone created. Set preferences in Groups & rules.');return;
      }
    }
    render();
  }


  function run(fn){
    try{return fn();}
    catch(err){
      if(room&&live)room=E.fresh();
      if($('Error')){$('Error').textContent=err.message;$('Error').hidden=false;}
      else notify(err.message);
      if(!(err instanceof Error)||err.name!=='Error')console.error(err);
    }
  }
