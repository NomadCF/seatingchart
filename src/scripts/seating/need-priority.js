// Lower counts win at the first priority that differs. Repeated keys represent
// different missed needs, so a lower-ranked collection cannot outvote a higher one.
function compareMissedNeeds(a,b,priority){
  if(!a.length&&!b.length)return 0;
  for(const key of priority){
    let delta=0;
    for(const value of a)if(value===key)delta++;
    for(const value of b)if(value===key)delta--;
    if(delta)return delta;
  }
  return 0;
}

// A nearby preference is stored on both students, but a whole-room score
// counts a pair once. Support one-sided records while a save is migrating.
function nearbyDesks(a,b){
  return !!(a&&b&&(a.tableRef&&a.tableRef===b.tableRef||ruleSeatDistance(a,b)<=2.5));
}
function preferredPairs(students,separate){
  const pairs=new Map();
  for(const student of students)for(const id of student.requirements?.preferredStudentIds||[]){
    if(id===student.id||!separate.has(id)||separate.get(student.id)?.has(id))continue;
    const pair=[student.id,id].sort();
    pairs.set(JSON.stringify(pair),pair);
  }
  return [...pairs.values()];
}

// Used by both the interactive planner and the generator worker. A null seat
// lists all active preferences, which also accounts for waiting students.
function missedSeatNeeds(r,seat,peers=r.preferredStudentIds,seatOf=null){
  const result=[];
  if(r.nearTeacher&&(!seat||!(seat.teacherDistance<=2.5)))result.push('nearTeacher');
  if(r.front==='prefer'&&(!seat||seat.frontRatio>.45))result.push('front');
  if(r.aisle&&!seat?.edge)result.push('aisle');
  if(r.awayDoor&&(!seat||seat.doorDistance<3))result.push('awayDoor');
  if(r.awayWindow&&(!seat||seat.windowDistance<3))result.push('awayWindow');
  if(r.preferredZoneIds?.length&&!r.preferredZoneIds.some(z=>seat?.zoneIds?.includes(z)))result.push('preferredZoneIds');
  for(const id of peers||[]){
    const other=seatOf?.(id);
    if(!seat||other&&!nearbyDesks(seat,other))
      result.push('preferredStudentIds');
  }
  if(r.side==='left'&&(!seat||seat.sideRatio>.5)||r.side==='right'&&(!seat||seat.sideRatio<.5))result.push('side');
  return result;
}

// Compare proximity only after comparing every configured preference. Squaring
// the distances favors two close seats over one very close and one far away.
// Rounding first makes symmetric desks tie despite rotation noise.
function teacherSeatCost(requirements,seat){
  return requirements.nearTeacher&&seat?.teacherDistance<999?Math.round(seat.teacherDistance*100)**2:0;
}

const NeedPriority=(()=>{
  const options=[
    ['nearTeacher','Near the teacher'],['front','Prefer the front'],
    ['aisle','Aisle or edge'],['awayDoor','Away from doors'],
    ['awayWindow','Away from windows'],['preferredZoneIds','Preferred zone'],
    ['preferredStudentIds','Near preferred classmates'],['side','Left or right side']
  ];
  const keys=options.map(([key])=>key);
  function normalize(list){
    const known=Array.isArray(list)?list.filter(key=>keys.includes(key)):[];
    return [...new Set([...known,...keys])];
  }
  const order=()=>normalize(activeClassRecord()?.needPriority);
  const compare=(a,b,priority=order())=>compareMissedNeeds(a,b,priority);
  function misses(student,seat,{seatsByStudent,requirements,zones,separate}={}){
    const r=requirements||effectiveStudentRequirements(student,{zones});
    let peers=r.preferredStudentIds;
    if(peers?.length){
      const apart=separate||separationIndex(seatingStudents());
      peers=peers.filter(id=>!apart.get(student.id)?.has(id)&&id!==student.id);
    }
    return missedSeatNeeds(r,seat,peers,id=>seatsByStudent?.get(id));
  }
  // A separation belongs to both students. It does not make the student
  // whose record was opened first more entitled to a particular desk.
  function placementRanks(requirements,separate,priority=order()){
    const ranks=new Map(),protect=new Set();
    for(const [id,r] of requirements){
      const required=r.ada||r.front==='require'||r.surface!=='any'||r.excludedZoneIds.length;
      const needs=missedSeatNeeds(r,null,r.preferredStudentIds.filter(peer=>!separate.get(id)?.has(peer)));
      const rank=priority.findIndex(key=>needs.includes(key));
      ranks.set(id,required?-1:rank<0?priority.length:rank);
    }
    for(const [id,peers] of separate){
      if([...peers.keys()].some(peer=>ranks.get(id)<ranks.get(peer)))protect.add(id);
    }
    return {ranks,protect};
  }
  function teacherRank(seat,descriptors){
    if(!(seat?.teacherDistance<999))return 0;
    const distance=Math.round(seat.teacherDistance*100);
    return 1+descriptors.filter(s=>Math.round(s.teacherDistance*100)<distance).length;
  }
  function teacherLabel(seat,descriptors){
    if(!seat)return 'No seat assigned';
    const rank=teacherRank(seat,descriptors);
    if(!rank)return 'Add a teacher desk to measure distance.';
    const suffix=rank%100>=11&&rank%100<=13?'th':({1:'st',2:'nd',3:'rd'}[rank%10]||'th');
    const position=rank===1?'Closest':rank===2?'Second closest':rank+suffix+' closest';
    return position+' desk to the teacher · '+seat.teacherDistance.toFixed(1)+' seat widths';
  }
  function chartScore(students,descriptors){
    const seatsByStudent=new Map(descriptors.filter(s=>s.assignedStudentId).map(s=>[s.assignedStudentId,s]));
    const separate=separationIndex(students);
    const result={misses:[],teacherCost:0};
    for(const s of students){
      const seat=seatsByStudent.get(s.id),requirements=effectiveStudentRequirements(s);
      result.misses.push(...missedSeatNeeds(requirements,seat,[]));
      result.teacherCost+=teacherSeatCost(requirements,seat);
    }
    for(const [a,b] of preferredPairs(students,separate))
      if(!nearbyDesks(seatsByStudent.get(a),seatsByStudent.get(b)))result.misses.push('preferredStudentIds');
    return result;
  }
  const forChart=(students,descriptors)=>chartScore(students,descriptors).misses;
  const compareChart=(a,b,priority=order())=>compare(a.misses,b.misses,priority)||a.teacherCost-b.teacherCost;
  return {options,normalize,order,placementRanks,misses,compare,forChart,chartScore,compareChart,
    teacherCost:teacherSeatCost,teacherRank,teacherLabel};
})();
