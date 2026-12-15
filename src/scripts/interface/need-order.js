const NeedOrder=(()=>{
  function open(){
    const cls=activeClassRecord(),version=ClassroomState.stamp();
    ClassroomState.assertCurrent(version,'setup');
    const labels=new Map(NeedPriority.options),saved=NeedPriority.order(),defaults=NeedPriority.normalize([]);
    let draft=[...saved];
    const node=ClassroomHome.panel('Seating priorities',`
      <h3>${escapeHtml(cls.name)}</h3>
      <p>Rank preferences with the arrows, highest first. Requirements and seat locks take precedence.</p>
      <ol id="needOrderList" aria-label="Seating preferences in priority order"></ol>
      <p id="needOrderPreview" role="status"></p>
      <p>Saving keeps everyone in place. This class and its co-editors use the order for future plans and
        changes to student needs. Use Undo to restore the previous order.</p>
      <div class="hubBar"><button data-hub="saveOrder">Save priorities</button>
      <button class="secondary" data-hub="resetOrder">Reset to default</button></div>`,(action,button)=>{
      if(action==='saveOrder'){
        if(cls!==activeClassRecord())throw Error('Reopen seating priorities after switching classes.');
        ClassroomState.change(version,'setup','Change seating priorities',()=>cls.needPriority=NeedPriority.normalize(draft));
        ClassroomHome.close();
        setLiveStatusMessage('Seating priorities saved. Current seats are unchanged.');
        return;
      }
      if(action==='resetOrder'){
        draft=[...defaults];
        render('Default order restored in the preview.');
        node.querySelector('[data-hub=up]:enabled').focus();
        return;
      }
      const from=draft.indexOf(button.dataset.need),to=from+(action==='up'?-1:1);
      if(from<0||to<0||to>=draft.length)return;
      [draft[from],draft[to]]=[draft[to],draft[from]];
      render(`${labels.get(draft[to])} moved to position ${to+1} of ${draft.length}.`,Math.min(from,to));
      const row=el('needOrderList').children[to];
      (row.querySelector('[data-hub="'+action+'"]:enabled')||row.querySelector('button:enabled')).focus();
    });
    function render(message='',pair=0){
      const changed=draft.some((key,i)=>key!==saved[i]);
      node.dataset.dirty=changed?'yes':'no';
      el('needOrderList').innerHTML=draft.map((key,i)=>{
        const label=escapeHtml(labels.get(key));
        const move=(action,arrow,disabled)=>`<button type="button" class="secondary" data-hub="${action}" data-need="${key}"
          aria-label="Move ${label} ${action}" ${disabled?'disabled':''}>${arrow}</button>`;
        return `<li><div><strong>${label}</strong>${move('up','↑',i===0)}${move('down','↓',i===draft.length-1)}</div></li>`;
      }).join('');
      el('needOrderPreview').textContent=`${message} If two students compete for a seat, “${labels.get(draft[pair])}” takes priority over “${labels.get(draft[pair+1])}”.`.trim();
      node.querySelector('[data-hub=saveOrder]').disabled=!changed;
    }
    render();
    return node;
  }
  return {open};
})();
