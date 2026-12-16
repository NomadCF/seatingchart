  // Reuse the same class selector and its event handlers at every breakpoint.
  function positionDock(){
    if(!dock)return;
    const slot=root.querySelector('.cp-dock-slot');
    if(detail&&desktop.matches&&slot){
      if(!slot.contains(dock))slot.append(dock);
    }else if(dock.previousSibling!==dockHome)dockHome.after(dock);
  }
  function leaveDetail(){
    if(!detail)return;
    detail='';positionDock();
    document.body.classList.remove('cp-detail');
    $('Return').hidden=true;
    el('v4ClassMenu')?.classList.remove('show');
    el('v4MoreMenu')?.classList.remove('show');
  }
  function syncDetail(){
    if(!detail||!live||!visible())return;
    const key=document.body.dataset.workflow;
    if(tasks[key])detail=key;
    const section=detail==='setup'?el('classSetupMobileSectionSelect')?.value:'';
    const parent=['rules','zones'].includes(section)?'groups':tasks[detail][0];
    const title=section ? el('classSetupTitle').textContent : tasks[detail][1];
    page=parent;
    $('DetailTitle').textContent=title;
    $('FitRoom').hidden=key!=='review';
    // Fit new classroom templates once, then leave each teacher's zoom alone.
    if(state.layoutMode==='freeform'&&['room','review','seating'].includes(key)&&newRooms.has(activeId)){
      const id=activeId;
      requestAnimationFrame(()=>{
        if(!(detail&&visible()&&id===activeId&&newRooms.has(id)&&state.layoutMode==='freeform'))return;
        const scroller=freeformScroller();
        if(!scroller||scroller.clientHeight<90||scroller.clientWidth<90)return;
        newRooms.delete(id);
        const canvas=state.freeformLayout.canvas;
        if(canvas.zoom!==1)return;
        const style=getComputedStyle(scroller);
        const gap=key=>parseFloat(style[key])||0;
        const width=scroller.clientWidth-gap('paddingLeft')-gap('paddingRight');
        const height=scroller.clientHeight-gap('paddingTop')-gap('paddingBottom');
        const fit=Math.min((width-24)/canvas.width,(height-24)/canvas.height);
        if(fit<1){
          canvas.zoom=clampNumber(fit,.1,1);
          renderFreeformLayout();syncSeatDisplayControls();
        }
      });
    }
    if(!root.classList.contains('cp-integrated')||root.hidden){
      root.className='cp-integrated';
      root.innerHTML=nav();
      root.hidden=false;
      root.scrollTop=0;
    }
    root.querySelectorAll('nav button').forEach(node=>{
      const active=node.dataset.cp==='nav-'+parent;
      node.classList.toggle('current',active);
      if(active)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');
    });
    positionDock();
    $('Return').hidden=false;
  }
  function showTask(workflow){
    if(!live||!visible()||!allowed()||!tasks[workflow]||detail)return;
    reset();detail=workflow;
    document.body.classList.remove('cp-live');
    document.body.classList.add('cp-detail');
    syncDetail();
  }
  function openWorkspace(workflow='setup',section='',verified=false){
    if(!live||!visible()||!allowed()||!tasks[workflow])return;
    if(workflow==='share' && page!=='share' && !verified && promptForShareAccess(()=>openWorkspace(workflow,section,true)))return;
    if(workflow==='setup' && section==='manager')return openGroupManagerModal();
    // The normal room navigation intentionally enters the simple designer.
    // An explicit advanced-editor request must enter the detailed workflow instead.
    if(workflow==='room'){
      ProductExperience.setWorkflow(workflow,{silent:true});
      showTask(workflow);
    }else ProductExperience.setWorkflow(workflow);
    if(section)ClassSetupWorkspaceV54.setSection(section);
    syncDetail();
    renderAll();
  }
  function navigate(key){
    if(!live||!visible()||!allowed()||!Object.hasOwn(pages,key))return false;
    if(key==='share' && page!=='share' && promptForShareAccess(()=>{
      if(live && visible() && allowed()){dismiss();go(key);}
    }))return true;
    dismiss();
    go(key);
    return true;
  }
  function go(key){
    if(detail&&uiState.designMode){
      uiState.designMode=false;hideDesignModeTooltip();applyDesignModeUi();
    }
    leaveDetail();reset();page=key;toolQuery=toolGroup='';
    // Looking around must never replace a room. Only an explicit layout choice does that.
    const workflow=key==='design'?'room':key==='chart'?'seating':'';
    if(workflow && document.body.dataset.workflow!==workflow)
      ProductExperience.setWorkflow(workflow,{silent:true});
    if(key==='design')start=false;
    if(key==='chart'&&state.freeformLayout?.pendingLayout&&!state.students.length)start=true;
    if(state.students.length||!state.freeformLayout?.pendingLayout)start=false;
    render();root.scrollTop=0;
  }
