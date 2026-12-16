// A peer rule belongs to one unordered pair in one class. Older files may
// record only one end. Never follow a school ID or a link to another class.
const PeerRules=(()=>{
  const apart='minDistanceStudentIds',near='preferredStudentIds',fields=[apart,near];
  const roll=c=>!c||c.id===state.activeClassId?ClassroomState.roster('roll'):c.students.filter(s=>!s.archived);
  function lists(s){
    return Object.fromEntries(fields.map(key=>[key,new Set(s.requirements[key])]));
  }
  function index(students){
    const links=new Map(students.map(s=>[s.id,lists(s)]));
    for(const [id,others] of links)for(const field of fields){
      others[field].delete(id);
      for(const other of others[field])links.get(other)?.[field].add(id);
    }
    return links;
  }
  function requirements(s,links){
    return {...s.requirements,[apart]:[...links[apart]],
      [near]:[...links[near]].filter(id=>!links[apart].has(id))};
  }
  // Normalize only fresh records during load. Keep unknown IDs for older
  // files and preserve the existing list order on either side.
  function normalize(students){
    const links=index(students);
    for(const s of students)s.requirements=requirements(s,links.get(s.id));
    return students;
  }
  function current(s,c){
    const links=index(roll(c)).get(s.id);
    return links?requirements(s,links):s.requirements;
  }
  // Expand the preview, not the live roster. A deselection in either editor
  // must remove both directions before the solver evaluates the draft.
  function expand(changes){
    if(!changes.length||changes.some(change=>change.reciprocal))return changes;
    const result=[],periods=new Map();
    for(const change of changes){
      const c=change.c||activeClassRecord();
      if(!periods.has(c))periods.set(c,[]);
      periods.get(c).push(change);
    }
    for(const [c,edits] of periods){
      const roster=roll(c),students=new Map(roster.map(s=>[s.id,s])),links=index(roster);
      const drafts=new Map();
      for(const change of edits){
        const {s,next,editsPeers}=change;
        const before=links.get(s.id)||lists(s),after=lists(next);
        for(const key of fields){
          after[key].delete(s.id);
          // General presets do not remove incoming links in one-sided data.
          if(!editsPeers)for(const id of before[key])if(!s.requirements[key].includes(id))after[key].add(id);
        }
        drafts.set(s.id,{...change,next:{...next,requirements:requirements(next,after)}});
      }
      for(const {s} of edits){
        const before=links.get(s.id)||lists(s),after=lists(drafts.get(s.id).next);
        for(const id of new Set([...before[apart],...after[apart],...before[near],...after[near]])){
          const peer=students.get(id);
          if(!peer)continue;
          const draft=drafts.get(id)||{c,s:peer,next:{...peer},reciprocal:true};
          if(fields.every(key=>draft.next.requirements[key].includes(s.id)===after[key].has(id)))continue;
          const others=lists(draft.next);
          for(const key of fields){
            if(after[key].has(id))others[key].add(s.id);
            else others[key].delete(s.id);
          }
          draft.next.requirements=requirements(draft.next,others);
          drafts.set(id,draft);
        }
      }
      result.push(...drafts.values());
    }
    return result;
  }
  const titles={[near]:'Prefer to sit near',[apart]:'Keep apart from'};
  function summary(changes){
    const notes=[];
    for(const key of fields){
      const added=[],removed=[];
      for(const {s,next,reciprocal} of changes)if(reciprocal){
        if(next.requirements[key].length>s.requirements[key].length)added.push(studentDisplay(s));
        if(next.requirements[key].length<s.requirements[key].length)removed.push(studentDisplay(s));
      }
      if(added.length)notes.push('“'+titles[key]+'” will also be added for '+added.join(', ')+'.');
      if(removed.length)notes.push('“'+titles[key]+'” will also be removed for '+removed.join(', ')+'.');
    }
    if(changes.some(({s,next})=>s.requirements[near].some(id=>next.requirements[apart].includes(id))))
      notes.push('Conflicting nearby preferences will be cleared on both lists.');
    return notes.join(' ');
  }
  // Called inside the same ClassroomState.change as the seating proposal.
  // Never copy a student's free-text reason to somebody else's history.
  function apply(changes,reason){
    for(const {c,s,next,reciprocal} of changes){
      const current=!c||c.id===state.activeClassId?getStudent(s.id)===s:c.students.includes(s);
      if(!current)throw Error('Reopen the student after reloading the class.');
      const peerChange=s.requirements[apart].length!==next.requirements[apart].length?'Keep apart':titles[near];
      StudentDirectory.recordChange(s,next,reciprocal?peerChange:reason);
      Object.assign(s,next);
    }
  }
  // Shared by Needs, Full student details and the enrollment directory.
  // Filter in place so selecting a name never loses a hidden selection.
  function chooser(container,student,peers,c){
    const stored=current(student,c),esc=escapeHtml,ids=new Set(peers.map(p=>p.id));
    const groups=(!c||c.id===state.activeClassId?state.groups:c.groups)
      .filter(g=>['avoid','spread'].includes(g.type)&&g.studentIds.includes(student.id));
    const labels=peers.map(studentDisplay),duplicates=new Set(),seen=new Set();
    for(const label of labels){if(seen.has(label))duplicates.add(label);seen.add(label);}
    const selectedIds=new Set([...stored[near],...stored[apart]]);
    const items=peers.map((peer,i)=>({peer,
      name:labels[i]+(duplicates.has(labels[i])?' · '+peer.schoolId:''),
      group:groups.find(g=>g.studentIds.includes(peer.id))
    })).sort((a,b)=>Number(selectedIds.has(b.peer.id))-Number(selectedIds.has(a.peer.id))||a.name.localeCompare(b.name));
    const column=key=>{
      const rows=items.map(({name,peer},i)=>'<label><input type="checkbox" data-peer-rule="'+key+'" data-i="'+i+
        '" value="'+esc(peer.id)+'"'+(stored[key].includes(peer.id)?' checked':'')+'><span>'+esc(name)+
        (key===near?'<small></small>':'')+'</span></label>').join('');
      return '<fieldset><legend>'+titles[key]+' <span></span></legend><div>'+rows+'</div></fieldset>';
    };
    container.innerHTML=items.length?
      '<label>Find a classmate<input type="search" placeholder="Name, school ID or grade" autocomplete="off"></label>'+
      '<div class="peerColumns">'+column(near)+column(apart)+'</div>'+
      '<div role="status" hidden>No matching classmates.</div>'+
      '<div class="hint mini">Both lists update for each student when you save. Keep apart removes a nearby preference. Clear it first to allow sitting nearby.</div>':
      '<div class="hint mini">Add a classmate to set who should sit nearby or stay apart.</div>';
    const controls={};
    for(const key of fields)controls[key]=Array.from(container.querySelectorAll('[data-peer-rule="'+key+'"]'));
    function sync(i){
      const preferred=controls[near][i],separated=controls[apart][i].checked;
      if(separated)preferred.checked=false;
      const group=items[i].group;
      // Allow clearing a prior preference that a newer group rule overrides.
      preferred.disabled=separated||Boolean(group&&!preferred.checked);
      preferred.parentElement.querySelector('small').textContent=separated?'Keep apart selected':
        group?'Separated by '+(group.name||'a group rule'):'';
    }
    function counts(){
      for(const key of fields)if(controls[key].length){
        const count=controls[key].filter(input=>input.checked).length;
        controls[key][0].closest('fieldset').querySelector('legend span').textContent='('+count+' of '+controls[key].length+')';
      }
    }
    items.forEach((_,i)=>sync(i));
    counts();
    container.oninput=e=>{
      if(e.target.type==='search'){
        e.stopPropagation();
        const match=rosterMatcher(e.target.value);
        let visible=0;
        items.forEach(({peer},i)=>{
          const show=match(peer);
          if(show)visible++;
          for(const key of fields)controls[key][i].parentElement.hidden=!show;
        });
        container.querySelector('[role=status]').hidden=visible>0;
      }else if(e.target.type==='checkbox'){
        sync(Number(e.target.dataset.i));counts();
      }
    };
    return ()=>{
      const result={};
      for(const key of fields){
        // Keep hidden guests and legacy IDs, and never reorder a list on resave.
        const selected=new Set(controls[key].filter(input=>input.checked).map(input=>input.value));
        result[key]=stored[key].filter(id=>!ids.has(id)||selected.has(id));
        for(const id of selected)if(!stored[key].includes(id))result[key].push(id);
      }
      return result;
    };
  }
  return {normalize,current,expand,summary,apply,chooser};
})();
