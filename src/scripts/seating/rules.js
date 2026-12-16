function effectiveStudentRequirements(student,{zones=state.zones}={}) {
  const normalized = normalizeStudent(student || {});
  const requirements = deepClone(normalized.requirements || {});
  if(normalized.accessFrom<=classroomDay()&&normalized.accessUntil>=classroomDay()&&normalized.temporaryAccess){
    const k=normalized.temporaryAccess;
    requirements[k]=k==='front'?'require':true;
  }
  const preferred = new Set((requirements.preferredZoneIds || []).map(String));
  (zones || []).forEach(zone => {
    if ((zone.studentIds || []).map(String).includes(String(student?.id || ''))) preferred.add(String(zone.id));
  });
  requirements.preferredZoneIds = [...preferred];
  requirements.excludedZoneIds = [...new Set((requirements.excludedZoneIds || []).map(String))];
  requirements.minDistanceStudentIds = [...new Set((requirements.minDistanceStudentIds || []).map(String).filter(id => id && id !== String(student?.id || '')))];
  return requirements;
}

function studentsWithEffectiveRuleRequirements() {
  return seatingStudents().map(student => ({ ...deepClone(student), requirements: effectiveStudentRequirements(student) }));
}

function currentRuleSeatDescriptors() {
  try {
    const seats = ModernizationSuite?.buildGeneratorSeats?.();
    if (Array.isArray(seats)) return seats;
  } catch {
     
  }
  return Object.entries(state.cells || {}).filter(([, cell]) => cell?.type === 'seat').map(([key, cell]) => ({
    key, label: `Seat ${cell.row},${cell.col}`, row: Number(cell.row) || 1, col: Number(cell.col) || 1,
    ruleX: Number(cell.col) || 1, ruleY: Number(cell.row) || 1,
    frontRatio: (Number(cell.row) - 1) / Math.max(1, Number(state.rows) - 1),
    sideRatio: (Number(cell.col) - 1) / Math.max(1, Number(state.cols) - 1),
    zoneIds: [...(cell.zoneIds || [])], anchorGroupIds: [...(cell.anchorGroupIds || [])],
    assignedStudentId: cell.assignedStudentId || null, manual: Boolean(cell.manual),
    edge: Number(cell.row) === 1 || Number(cell.col) === 1 || Number(cell.row) === Number(state.rows) || Number(cell.col) === Number(state.cols),
    teacherDistance: 999, boardDistance: 999, doorDistance: 999, windowDistance: 999, nearAda: false
  }));
}

function ruleSeatDistance(a, b) {
  if (!a || !b) return Infinity;
  return Math.hypot((Number.isFinite(Number(a.ruleY)) ? Number(a.ruleY) : Number(a.row) || 0) - (Number.isFinite(Number(b.ruleY)) ? Number(b.ruleY) : Number(b.row) || 0),
                    (Number.isFinite(Number(a.ruleX)) ? Number(a.ruleX) : Number(a.col) || 0) - (Number.isFinite(Number(b.ruleX)) ? Number(b.ruleX) : Number(b.col) || 0));
}

function describeRuleProximity(value, target) {
  const distanceValue = Number(value);
  if (!Number.isFinite(distanceValue)) return `too close to ${target}`;
  if (distanceValue <= 1.15) return `directly beside ${target}`;
  if (distanceValue <= 2) return `very close to ${target}`;
  return `closer to ${target} than the rule allows`;
}

function describeRuleSeparation(value) {
  const distanceValue = Number(value);
  if (!Number.isFinite(distanceValue)) return 'too close together';
  if (distanceValue <= 1.15) return 'next to each other';
  if (distanceValue <= 2) return 'very close together';
  return 'too close together';
}

function newRuleFindings(beforeFindings, afterFindings) {
  const beforeIds = new Set((beforeFindings || []).map(item => String(item?.id || '')));
  return (afterFindings || []).filter(item => item?.id && !beforeIds.has(String(item.id)));
}

function buildRuleFindingsWarning(findings, actionText) {
  if (!findings?.length) return '';
  const readable = findings.slice(0, 5).map(item => String(item.message || '').trim()).filter(Boolean);
  if (!readable.length) return '';
  return `${actionText} creates a new seating-rule or student-need conflict.

New issue${readable.length === 1 ? '' : 's'}:
- ${readable.join('\n- ')}`;
}

function evaluateCurrentRuleViolations(options = {}) {
  const includeUnseated = options.includeUnseated !== false;
  const findings = [];
  const seen = new Set();
  const groups=options.groups??state.groups??[],roomZones=options.zones??state.zones??[];
  const findZone=id=>roomZones.find(zone=>String(zone.id)===String(id));
  const students = options.students ?? seatingStudents();
  const studentById = new Map(students.map(student => [String(student.id), student]));
  const seats = options.seats ?? currentRuleSeatDescriptors();
  const seatByKey = new Map(seats.map(seat => [String(seat.key), seat]));
  const seatsByStudent = new Map(seats.filter(seat => seat.assignedStudentId).map(seat => [String(seat.assignedStudentId), seat]));
  const label = studentDisplay;
  const seatLabel = seat => seat?.label || (seat ? `Seat ${seat.row},${seat.col}` : 'Unassigned');
  const add = (id, severity, message, studentIds = [], category = 'rule') => {
    const key = String(id || message);
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ id: key, severity, message, studentIds: [...new Set(studentIds.map(String).filter(Boolean))], category });
  };
  const hasMeasuredObject = field => seats.some(seat => Number(seat[field]) < 999);
  const roomObjectWarnings = new Set();
  const noteMissingObject = (kind, field, description) => {
    if (roomObjectWarnings.has(kind) || hasMeasuredObject(field)) return;
    roomObjectWarnings.add(kind);
    add(`room-object:${kind}`, 'warn', `The room has no ${description}, so active ${kind} rules and student needs cannot be measured.`, [], 'room');
  };

  students.forEach(student => {
    const id = String(student.id);
    const req = effectiveStudentRequirements(student,{zones:roomZones});
    const seat = seatsByStudent.get(id);
    const configured = req.surface!=='any' || req.front !== 'none' || req.side !== 'none' || req.nearTeacher || req.aisle || req.ada || req.awayDoor || req.awayWindow || req.preferredZoneIds.length || req.excludedZoneIds.length || req.minDistanceStudentIds.length;
    if (!seat) {
      if (includeUnseated && configured) add(`student:${id}:unseated-needs`, req.front === 'require' || req.ada ? 'bad' : 'warn', `${label(student)} is unseated, so the configured individual seating needs cannot be satisfied.`, [id], 'student');
      return;
    }
    const front = Number.isFinite(Number(seat.frontRatio)) ? Number(seat.frontRatio) : 0;
    const side = Number.isFinite(Number(seat.sideRatio)) ? Number(seat.sideRatio) : 0.5;
    const zones = new Set((seat.zoneIds || []).map(String));
    if (req.front === 'require' && front > .42) add(`student:${id}:front-required`, 'bad', `${label(student)} is at ${seatLabel(seat)}, outside the required front area.`, [id], 'student');
    else if (req.front === 'prefer' && front > .45) add(`student:${id}:front-preferred`, 'warn', `${label(student)} prefers the front but is at ${seatLabel(seat)} outside the front target.`, [id], 'student');
    if (req.side === 'left' && side > .5) add(`student:${id}:side-left`, 'warn', `${label(student)} prefers the left side but is at ${seatLabel(seat)} on the opposite half.`, [id], 'student');
    if (req.side === 'right' && side < .5) add(`student:${id}:side-right`, 'warn', `${label(student)} prefers the right side but is at ${seatLabel(seat)} on the opposite half.`, [id], 'student');
    if (req.nearTeacher) {
      noteMissingObject('near-teacher', 'teacherDistance', 'teacher desk object');
      if (Number(seat.teacherDistance) < 999 && Number(seat.teacherDistance) > 2.5) add(`student:${id}:near-teacher`, 'warn', `${label(student)} needs a seat near the teacher, but ${seatLabel(seat)} is outside the nearby teacher area.`, [id], 'student');
    }
    if (req.aisle && !seat.edge) add(`student:${id}:aisle`, 'warn', `${label(student)} needs an aisle or room-edge seat, but ${seatLabel(seat)} is not one.`, [id], 'student');
    if(req.surface!=='any' && (seat.surface||'standard')!==req.surface) add('student:'+id+':height','bad',label(student)+' needs a '+(req.surface==='high'?'high-top':'standard-height')+' surface at '+seatLabel(seat)+'.',[id],'student');
    if (req.ada && !seat.nearAda) add(`student:${id}:ada`, 'bad', `${label(student)} requires an ADA/accessibility area, but ${seatLabel(seat)} is not in one.`, [id], 'student');
    if (req.awayDoor) {
      noteMissingObject('away-door', 'doorDistance', 'door object');
      if (Number(seat.doorDistance) < 3) add(`student:${id}:away-door`, 'warn', `${label(student)} needs a seat away from doors, but ${seatLabel(seat)} is ${describeRuleProximity(seat.doorDistance, 'a door')}.`, [id], 'student');
    }
    if (req.awayWindow) {
      noteMissingObject('away-window', 'windowDistance', 'window object');
      if (Number(seat.windowDistance) < 3) add(`student:${id}:away-window`, 'warn', `${label(student)} needs a seat away from windows, but ${seatLabel(seat)} is ${describeRuleProximity(seat.windowDistance, 'a window')}.`, [id], 'student');
    }
    if (req.preferredZoneIds.length && !req.preferredZoneIds.some(zoneId => zones.has(String(zoneId)))) {
      const names = req.preferredZoneIds.map(zoneId => findZone(zoneId)?.name || zoneId).join(', ');
      add(`student:${id}:preferred-zone`, 'warn', `${label(student)} is at ${seatLabel(seat)} outside the preferred zone${req.preferredZoneIds.length === 1 ? '' : 's'}: ${names}.`, [id], 'zone');
    }
    const excluded = req.excludedZoneIds.filter(zoneId => zones.has(String(zoneId)));
    if (excluded.length) {
      const names = excluded.map(zoneId => findZone(zoneId)?.name || zoneId).join(', ');
      add(`student:${id}:excluded-zone`, 'bad', `${label(student)} is at ${seatLabel(seat)} inside excluded zone${excluded.length === 1 ? '' : 's'}: ${names}.`, [id], 'zone');
    }
    for(const otherId of req.preferredStudentIds||[]){
      const peer=studentById.get(otherId),other=seatsByStudent.get(otherId);
      if(!peer||!other||req.minDistanceStudentIds.includes(otherId)||peer.requirements?.minDistanceStudentIds?.includes(id))continue;
      if(nearbyDesks(seat,other))continue;
      if(groups.some(g=>['avoid','spread'].includes(g.type)&&g.studentIds.includes(id)&&g.studentIds.includes(otherId)))continue;
      add('preferred-pair:'+JSON.stringify([id,otherId].sort()),'warn',label(student)+' and '+label(peer)+' prefer nearby seats.',[id,otherId],'student');
    }
    req.minDistanceStudentIds.forEach(otherId => {
      const other = studentById.get(String(otherId));
      const otherSeat = seatsByStudent.get(String(otherId));
      if (!other || !otherSeat) return;
      const pair = [id, String(otherId)].sort();

      const d = ruleSeatDistance(seat, otherSeat);
      if (d < 3 || (seat.tableRef&&seat.tableRef===otherSeat.tableRef)) add(`student-distance:${pair.join('|')}`, 'bad', `${label(student)} and ${label(other)} need to be seated apart, but their current seats are ${describeRuleSeparation(d)}.`, pair, 'student');
    });
  });

  groups.forEach(group => {
    const groupId = String(group.id || group.name || 'group');
    const memberIds = (group.studentIds || []).map(String).filter(id => studentById.has(id));
    const placed = memberIds.map(id => ({ id, student: studentById.get(id), seat: seatsByStudent.get(id) })).filter(item => item.seat);
    const missing = memberIds.filter(id => !seatsByStudent.has(id));
    const priority = Number(group.priority || 1);
    if (includeUnseated && missing.length && priority >= 8) add(`group:${groupId}:unseated`, 'warn', `${group.name}: ${missing.length} high-priority member${missing.length === 1 ? ' is' : 's are'} not seated.`, missing, 'group');
    const pairs = [];
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) pairs.push([placed[i], placed[j]]);
    if (['avoid', 'spread'].includes(group.type)) {
      pairs.forEach(([a, b]) => {
        const d = ruleSeatDistance(a.seat, b.seat);
        if (d < 2 || (group.type==='avoid'&&a.seat.tableRef&&a.seat.tableRef===b.seat.tableRef)) add(`group:${groupId}:apart:${[a.id,b.id].sort().join('|')}`, 'bad', `${group.name} requires ${label(a.student)} and ${label(b.student)} to sit at least 2 seat widths apart${group.type==='avoid'?' and at different tables':''}. Review Groups & rules.`, [a.id,b.id], 'group');
        else if (d < 3) add(`group:${groupId}:apart:${[a.id,b.id].sort().join('|')}`, 'warn', `${group.name}: ${label(a.student)} and ${label(b.student)} are ${describeRuleSeparation(d)}, so this separation preference is not being met.`, [a.id,b.id], 'group');
      });
    }
    // A reservation controls access to desks. Its members may sit far apart.
    if (group.type === 'together' && pairs.length) {
      const farthest = pairs.map(([a,b]) => ({ a, b, d: ruleSeatDistance(a.seat,b.seat) })).sort((a,b) => b.d-a.d)[0];
      if (farthest.d > 4) add(`group:${groupId}:together`, priority >= 8 ? 'bad' : 'warn', `${group.name} ${priority >= 8 ? 'requires' : 'asks'} ${label(farthest.a.student)} and ${label(farthest.b.student)} to sit within 4 seat widths of each other. Review Groups & rules.`, [farthest.a.id,farthest.b.id], 'group');
    }
    placed.forEach(({ id, student, seat }) => {
      const front = Number(seat.frontRatio || 0);
      if (group.type === 'front' && front > .45) add(`group:${groupId}:front:${id}`, 'warn', `${group.name}: ${label(student)} is outside the front target at ${seatLabel(seat)}.`, [id], 'group');
      if (group.type === 'back' && front < .55) add(`group:${groupId}:back:${id}`, 'warn', `${group.name}: ${label(student)} is outside the back target at ${seatLabel(seat)}.`, [id], 'group');
      if (group.type === 'nearTeacher') {
        noteMissingObject('near-teacher', 'teacherDistance', 'teacher desk object');
        if (Number(seat.teacherDistance) < 999 && Number(seat.teacherDistance) > 2.5) add(`group:${groupId}:teacher:${id}`, 'warn', `${group.name}: ${label(student)} is outside the nearby teacher area.`, [id], 'group');
      }
      if (group.type === 'nearBoard') {
        noteMissingObject('near-board', 'boardDistance', 'board or projector object');
        if (Number(seat.boardDistance) < 999 && Number(seat.boardDistance) > 2.5) add(`group:${groupId}:board:${id}`, 'warn', `${group.name}: ${label(student)} is outside the nearby board or projector area.`, [id], 'group');
      }
      if (group.type === 'awayDoor') {
        noteMissingObject('away-door', 'doorDistance', 'door object');
        if (Number(seat.doorDistance) < 3) add(`group:${groupId}:door:${id}`, 'warn', `${group.name}: ${label(student)} is too close to a door at ${seatLabel(seat)}.`, [id], 'group');
      }
      if (group.type === 'awayWindow') {
        noteMissingObject('away-window', 'windowDistance', 'window object');
        if (Number(seat.windowDistance) < 3) add(`group:${groupId}:window:${id}`, 'warn', `${group.name}: ${label(student)} is too close to a window at ${seatLabel(seat)}.`, [id], 'group');
      }
      if ((group.type === 'zone' || group.zoneId) && group.zoneId && !(seat.zoneIds || []).map(String).includes(String(group.zoneId))) {
        add(`group:${groupId}:zone:${id}`, 'warn', `${group.name}: ${label(student)} is outside preferred zone ${findZone(group.zoneId)?.name || group.zoneId}.`, [id], 'zone');
      }
    });
    const anchors = new Set((group.anchorSeats || []).map(String).filter(key => seatByKey.has(key)));
    if (anchors.size && placed.length) {
      const needed = Math.min(anchors.size, placed.length);
      const used = placed.filter(item => anchors.has(String(item.seat.key))).length;
      if (used < needed) add(`group:${groupId}:anchors`, 'warn', `${group.name}: only ${used} of ${needed} reserved seat${needed === 1 ? '' : 's'} are occupied by group members.`, placed.map(item => item.id), 'group');
    }
  });

  seats.forEach(seat => {
    const studentId = String(seat.assignedStudentId || '');
    if (!studentId || !(seat.anchorGroupIds || []).length) return;
    const studentGroups = new Set(groups.filter(group => (group.studentIds || []).map(String).includes(studentId)).map(group => String(group.id)));
    const conflicting = (seat.anchorGroupIds || []).map(String).filter(groupId => !studentGroups.has(groupId));
    conflicting.forEach(groupId => {
      const group = groups.find(g=>String(g.id)===groupId);
      if (!group || !(group.studentIds || []).some(id => !seatsByStudent.has(String(id)))) return;
      add(`reservation:${seat.key}:${groupId}`, 'warn', `${seatLabel(seat)} is reserved for ${group.name}, but ${label(studentById.get(studentId))} is not a member while a group member remains unseated.`, [studentId, ...(group.studentIds || [])], 'group');
    });
  });

  const pairRules = new Map();
  groups.forEach(group => {
    const ids = (group.studentIds || []).map(String).filter(id => studentById.has(id)).sort();
    for (let i=0;i<ids.length;i++) for (let j=i+1;j<ids.length;j++) {
      const key = `${ids[i]}|${ids[j]}`;
      if (!pairRules.has(key)) pairRules.set(key, []);
      pairRules.get(key).push(group);
    }
  });
  pairRules.forEach((rules, key) => {
    if (!rules.some(rule => ['avoid','spread'].includes(rule.type)) || !rules.some(rule => rule.type === 'together')) return;
    const ids = key.split('|');
    add(`conflicting-rules:${key}`, 'warn', `Colliding group rules: ${label(studentById.get(ids[0]))} and ${label(studentById.get(ids[1]))} are included in both proximity and separation rules.`, ids, 'group');
  });

  const ignored = new Set((options.ruleOverrides ?? state.ruleOverrides ?? []).map(item => String(item.id || item)));
  return findings.filter(item => item.severity==='bad'||!ignored.has(String(item.id)));
}


function seatingInputSignature(){
  return hashString(stableJsonStringify([state.activeClassId,NeedPriority.order(),FillOrder.current(),state.groups,state.zones,
    seatingStudents(),FillOrder.protect(currentRuleSeatDescriptors()),classroomDay()]));
}

function separationIndex(people,groups=state.groups){
  const graph=new Map(people.map(s=>[s.id,new Map()]));
  function pair(a,b,distance){
    if(a===b||!graph.has(a)||!graph.has(b))return;
    const limit=Math.max(distance,graph.get(a).get(b)||0);
    graph.get(a).set(b,limit);graph.get(b).set(a,limit);
  }
  for(const s of people)for(const id of s.requirements?.minDistanceStudentIds||[])pair(s.id,id,3);
  for(const g of groups)if(g.type==='avoid'||g.type==='spread'){
    const ids=g.studentIds.filter(id=>graph.has(id));
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)pair(ids[i],ids[j],2);
  }
  return graph;
}
