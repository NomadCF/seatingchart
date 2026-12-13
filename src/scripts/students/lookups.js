function getStudent(id) {
  const targetId = String(id || "");
  return state.students.find(s => String(s.id) === targetId);
}

function getGroup(id) {
  const targetId = String(id || "");
  return state.groups.find(b => String(b.id) === targetId);
}

function buildLookupMaps() {
  const students = new Map(state.students.map(student => [String(student.id), student]));
  const groups = new Map(state.groups.map(group => [String(group.id), group]));
  const zones = new Map((state.zones || []).map(zone => [String(zone.id), zone]));
  const groupsByStudent = new Map();
  state.groups.forEach(group => {
    (group.studentIds || []).forEach(studentId => {
      const key = String(studentId);
      if (!groupsByStudent.has(key)) groupsByStudent.set(key, []);
      groupsByStudent.get(key).push(group);
    });
  });
  return { students, groups, zones, groupsByStudent };
}

