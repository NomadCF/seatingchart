// A keep-apart rule belongs to one unordered pair in one period. Old saves
// stored just the requesting student's side. Never follow a school ID or link
// to another enrollment when resolving the other end.
const PeerRules=(()=>{
  const roll=c=>!c||c.id===state.activeClassId?ClassroomState.roster('roll'):c.students.filter(s=>!s.archived);
  function index(students){
    const links=new Map(students.map(s=>[s.id,new Set(s.requirements.minDistanceStudentIds)]));
    for(const [id,others] of links){
      others.delete(id);
      for(const other of others)links.get(other)?.add(id);
    }
    return links;
  }
  function requirements(s,apart){
    return {...s.requirements,minDistanceStudentIds:[...apart],
      preferredStudentIds:s.requirements.preferredStudentIds.filter(id=>!apart.has(id))};
  }
  // Called only on fresh records during load. Keep unknown IDs for older
  // files and preserve the existing list order on either side.
  function normalize(students){
    const links=index(students);
    for(const s of students)s.requirements=requirements(s,links.get(s.id));
    return students;
  }
  function current(s,c){
    const apart=index(roll(c)).get(s.id);
    return apart?requirements(s,apart):s.requirements;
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
        const before=links.get(s.id)||new Set(),after=new Set(next.requirements.minDistanceStudentIds);
        after.delete(s.id);
        // General presets do not remove incoming links in one-sided data.
        if(!editsPeers)for(const id of before)if(!s.requirements.minDistanceStudentIds.includes(id))after.add(id);
        drafts.set(s.id,{...change,next:{...next,requirements:requirements(next,after)}});
      }
      for(const {s} of edits){
        const before=links.get(s.id)||new Set(),after=new Set(drafts.get(s.id).next.requirements.minDistanceStudentIds);
        for(const id of new Set([...before,...after])){
          const peer=students.get(id);
          if(!peer)continue;
          const draft=drafts.get(id)||{c,s:peer,next:{...peer},reciprocal:true};
          const r=draft.next.requirements,apart=after.has(id);
          if(r.minDistanceStudentIds.includes(s.id)===apart&&!(apart&&r.preferredStudentIds.includes(s.id)))continue;
          const others=new Set(r.minDistanceStudentIds);
          if(apart)others.add(s.id);
          else others.delete(s.id);
          draft.next.requirements=requirements(draft.next,others);
          drafts.set(id,draft);
        }
      }
      result.push(...drafts.values());
    }
    return result;
  }
  function summary(changes){
    const added=[],removed=[];
    let replaced=false;
    for(const {s,next,reciprocal} of changes){
      const before=s.requirements,after=next.requirements;
      if(reciprocal){
        if(after.minDistanceStudentIds.length>before.minDistanceStudentIds.length)added.push(studentDisplay(s));
        if(after.minDistanceStudentIds.length<before.minDistanceStudentIds.length)removed.push(studentDisplay(s));
      }
      if(before.preferredStudentIds.some(id=>after.minDistanceStudentIds.includes(id)))replaced=true;
    }
    return [added.length?'Keep apart will also be added for '+added.join(', ')+'.':'',
      removed.length?'Keep apart will also be removed for '+removed.join(', ')+'.':'',
      replaced?'Conflicting nearby preferences will be cleared on both lists.':''].filter(Boolean).join(' ');
  }
  // Called inside the same ClassroomState.change as the seating proposal.
  // Never copy a student's free-text reason to somebody else's history.
  function apply(changes,reason){
    for(const {c,s,next,reciprocal} of changes){
      const current=!c||c.id===state.activeClassId?getStudent(s.id)===s:c.students.includes(s);
      if(!current)throw Error('Reopen the student after reloading the class.');
      StudentDirectory.recordChange(s,next,reciprocal?'Keep apart':reason);
      Object.assign(s,next);
    }
  }
  return {normalize,current,expand,summary,apply};
})();
