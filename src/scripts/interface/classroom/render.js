  function render({background=false}={}){
    // A direct edit renders immediately. A queued render of the same change
    // must not replace the form again after the teacher has started typing.
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(!live||!visible())return;
    if(detail)return syncDetail();
    const scroll=['Viewport','List','Roster','Filter'].map(k=>[k,$(k)?.scrollLeft||0,$(k)?.scrollTop||0]);
    const catalog=root.querySelector('.cp-catalog')?.scrollTop||0;
    const input=root.contains(document.activeElement)?document.activeElement:null;
    const caret=input?.selectionStart;
    const fields=background&&page==='design'&&inspected?root.querySelector('.cp-fields'):null;
    const previous=fields?JSON.stringify(get(inspected)):null;
    room=E.fresh();
    // A teammate or Settings can populate an open starter room without a
    // navigation event. Show the new chart on the same render.
    if(start&&(state.students.length||!room.pendingLayout))start=false;
    if(chosen&&!getStudent(chosen))chosen='';
    for(const id of selected)if(!get(id))selected.delete(id);
    if(!get(inspected))inspected='';
    $('Return').hidden=true;root.hidden=false;document.body.classList.add('cp-live');
    root.className=(drawer?'cp-open ':'')+(focus?'cp-focus ':'')+'cp-page-'+page;
    const main=page==='chart'&&start?dashboard():page==='chart'||page==='design'?
      stats()+`<div class="cp-work">${diagram()}<div class="cp-panel cp-side">${page==='design'?palette():rosterPanel()}</div></div>`:other();
    root.innerHTML=nav()+`<section class="cp-main">${header()}${NeedsPlacement.banner(page)}${main}</section>`;
    DrivePollingV66.renderPresence();
    if(fields && previous===JSON.stringify(get(inspected))) {
      root.querySelector('.cp-fields')?.replaceWith(fields);
      if(input && fields.contains(input))input.focus({preventScroll:true});
    }
    for(const [key,x,y] of scroll)if($(key))$(key).scrollTo(x,y);
    if(root.querySelector('.cp-catalog'))root.querySelector('.cp-catalog').scrollTop=catalog;
    if($('Filter'))$('Filter').value=query;
    if($('Roster'))$('Roster').value=query;
    if($('ToolSearch'))$('ToolSearch').value=toolQuery;
    if($('Group'))$('Group').value=groupFilter;
    for(const [id,val] of [['multi',multi],['snap',room.canvas.snap]])root.querySelector('[data-cp="'+id+'"]')?.setAttribute('aria-pressed',String(val));
    if(input?.id&&el(input.id)&&input.tagName==='INPUT'&&caret!=null){el(input.id).focus({preventScroll:true});el(input.id).setSelectionRange(caret,caret);}
  }
  function showCover(guest=false){
    el('welcomeSecurityModal').classList.toggle('cp-guest',guest);
    $('Cover').innerHTML=guest?quick(true):`${brand}<div class="cp-preview">${F.plan(E.template('teams'),{prefix:'cover'})}</div>
      <div class="cp-intro"><strong>Just need random seats?</strong><span>Paste a list, pick a name or make groups without saving a class.</span></div>
      ${btn('guest','Quick shuffle','shuffle')}`;
  }
