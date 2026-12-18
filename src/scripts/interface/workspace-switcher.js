// The chooser is also the recent-file menu. A shortcut only identifies the
// target. DriveWorkspaces rechecks permission, revision and key on each switch.
const WorkspaceSwitcher=(()=>{
  function current(){
    return DriveWorkspaces.isShared()?'Shared':'Personal';
  }
  function shortcut(context,item){
    const button=document.createElement('button');
    button.type='button';
    button.className='secondary';
    button.dataset.kind=item.kind;
    if(item.kind==='drive')button.setAttribute('data-remote-class','');
    const location=item.kind==='drive'?'Drive':'This device';
    const scope=item.shared?'Shared':'Personal';
    const label=item.className||item.name||scope+' planner';
    const details=item.name && item.name!==label?item.name:'';
    const category=document.createElement('span');
    category.textContent=scope+' · '+location;
    const title=document.createElement('strong');
    title.textContent=label;
    button.append(category,title);
    if(details){
      const filename=document.createElement('small');
      filename.textContent=details;
      button.append(filename);
    }
    button.title=[category.textContent,label,details].filter(Boolean).join(' · ');
    button.onclick=async()=>{
      const list=el('recentWorkspaces');
      if(list.hasAttribute('aria-busy')||context!==uiState.googleDriveChooserContext||uiState.driveOpening)return;
      list.setAttribute('aria-busy','true');
      try{
        await DriveWorkspaces.reopen(item.id);
      }finally{
        if(context===uiState.googleDriveChooserContext)list.removeAttribute('aria-busy');
      }
    };
    return button;
  }
  function render(context){
    const list=el('recentWorkspaces');
    list.replaceChildren();
    list.removeAttribute('aria-busy');
    if(context.fromWelcome||context.shared||uiState.pageLocked)return;
    const name=googleDriveConfig().fileName;
    const now=el('currentWorkspace');
    now.textContent=current()+' · '+activeClassName();
    if(name){
      const file=document.createElement('small');
      file.textContent=name;
      now.append(file);
    }
    const entries=DriveWorkspaces.recent();
    if(!entries.length)return;
    const heading=document.createElement('h3');
    heading.textContent='Return to a recent classroom';
    list.append(heading,...entries.map(item=>shortcut(context,item)));
  }
  return {current,render};
})();
