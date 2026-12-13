  function action(a){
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
    if(a==='dismiss')return dismiss();
    if(a==='menu'){
      drawer=!drawer;root.classList.toggle('cp-open',drawer);
      $('DetailMenu').setAttribute('aria-expanded',String(drawer));
      if(drawer&&detail)root.querySelector('nav .current')?.focus();
      return;
    }
    drawer=false;root.classList.remove('cp-open');$('DetailMenu').setAttribute('aria-expanded','false');
    if(a.startsWith('nav-')){dismiss();if(a==='nav-design'&&start){go('design');return loadLayout('empty');}return go(a.slice(4));}
    if(a.startsWith('advanced-'))return openWorkspace(a.slice(9),a==='advanced-setup'?'overview':'');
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
    if(a.startsWith('pick-')){
      const id=state.students[Number(a.slice(5))].id;chosen=id===chosen?'':id;return render();
    }
    if(a.startsWith('edit-'))return openStudentEditModal(state.students[Number(a.slice(5))].id);
    if(a.startsWith('kit-')){armed=armed===a.slice(4)?'':a.slice(4);return render();}
    const native={undo:'undoBtn',redo:'redoBtn',settings:'settingsBtn',lock:'pageLockBtn',export:'openExportSupportBtn',
      newClass:'newClassBtn',renameClass:'renameClassBtn',copyClass:'duplicateClassBtn',deleteClass:'deleteClassBtn'};
    if(native[a]){
      dismiss();el(native[a]).click();
      if(['undo','redo'].includes(a)){reset();refresh();}
      return;
    }
    if(a==='generate')return generateSeating();
    if(a.startsWith('roomTask-'))return openRoomTask(a.slice(9),true);
    if(roomTasks()[a])return openRoomTask(a);
    switch(a){
      case 'print':return mapDialog();
      case 'printMap':return printMap();
      case 'saveMap':return downloadText('Room-plan.svg',$('Map').firstElementChild.outerHTML,'image/svg+xml;charset=utf-8');
      case 'printOptions':dismiss();openWorkspace('share');return el('printBtn').click();
      case 'deskSet':return patternDialog();
      case 'armSet':return armSet();
      case 'fill':return fillDialog();
      case 'fillNow':return fillNow();
      case 'connections':return el('openInteroperabilityV69MenuBtn').click();
      case 'intelligence':
        el('openPlanningToolsBtn').click();
        return document.querySelector('#planningToolsModal [data-intelligence-tab]')?.click();
      case 'snapshot':return el('snapshotQuickBtn').click();
      case 'studio':return RoomStudio.open('build');
      case 'global':return ClassroomWorkflowV53.openGlobalSearch();
      case 'commands':return ProductExperience.openCommandPalette();
      case 'import':dismiss();return openWorkspace('setup','import');
      case 'zones':return openWorkspace('setup','zones');
      case 'split':return TeamBuilder.open();
      case 'groups':return openGroupManagerModal();
      case 'save':return openSaveSetupModal();
      case 'help':return modal('Using the planner',`
        <p><strong>Quick shuffle</strong> works with a temporary list. To save a class, use Students and paste names or import a roster.</p>
        <p><strong>Room designer</strong> lets you drag furniture onto the floor or tap an item and tap its destination. Set a table’s capacity, surface height and access, then apply your changes. Shift-click or use the first toolbar button to select several items.</p>
        <p><strong>Seating chart</strong> lets you choose a student and then a table or desk. Tap two occupied seats to swap. Lock a seat to keep it during shuffles. Filter by grade or group and choose Seat waiting to fill a table or zone.</p>
        <p><strong>Review</strong> shows conflicts and students still waiting. Check that any marked access areas and routes are usable in the room.</p>
        <p>Chairs move with their table. Choose <strong>Attach an item</strong> to bring a nearby plant or other item with it. Detach an item to move it separately.</p>
        <p><strong>Teaching tools</strong> finds tasks by name or topic. Use Room views for grid editing or Seat options for detailed placement. Choose any page in the menu to switch tasks.</p>
        <div class="cp-actions">${btn('guides','Full guides','book')}${btn('dismiss','Done','check','primary')}</div>`);
      case 'guides':dismiss();return openHelpGuideModal();
      case 'today':dismiss();return ClassroomWorkflowV53.openTodayMode();
      case 'plans':return ClassroomWorkflowV53.openSeatingPlans();
      case 'safe':return ModernizationSuite.openSafeShare();
      case 'packs':return window.PlannerPacksV720.open();
      case 'classes':return modal('Manage classes','<p>'+esc(state.classes.find(c=>c.id===state.activeClassId)?.name||'')+'</p><div class="cp-duo">'+btn('newClass','New class','plus','primary')+btn('renameClass','Rename','design')+btn('copyClass','Duplicate','copy')+btn('deleteClass','Delete','trash','cp-danger')+'</div>');
      case 'grid':start=false;return go('chart');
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
