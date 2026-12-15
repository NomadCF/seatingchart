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
    if(!seat||other&&!(seat.tableRef&&seat.tableRef===other.tableRef)&&ruleSeatDistance(seat,other)>2.5)
      result.push('preferredStudentIds');
  }
  if(r.side==='left'&&(!seat||seat.sideRatio>.5)||r.side==='right'&&(!seat||seat.sideRatio<.5))result.push('side');
  return result;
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
  function forChart(students,descriptors){
    const seatsByStudent=new Map(descriptors.filter(s=>s.assignedStudentId).map(s=>[s.assignedStudentId,s]));
    const separate=separationIndex(students);
    return students.flatMap(s=>misses(s,seatsByStudent.get(s.id),{seatsByStudent,separate}));
  }
  return {options,normalize,order,misses,compare,forChart};
})();
