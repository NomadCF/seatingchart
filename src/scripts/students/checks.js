function duplicateStudentFindings() {
  const findings = [];
  const byId = new Map();
  const byName = new Map();
  state.students.forEach(student => {
    const id = String(student.schoolId || student.id || '').trim().toLowerCase();
    const name = studentFullName(student).trim().toLowerCase();
    if (id) byId.set(id, [...(byId.get(id) || []), student]);
    if (name) byName.set(name, [...(byName.get(name) || []), student]);
  });
  byId.forEach((items, id) => { if (items.length > 1) findings.push({ severity:'warn', message:`Duplicate student ID "${id}": ${items.map(studentDisplay).join(', ')}.` }); });
  byName.forEach((items, name) => { if (items.length > 1) findings.push({ severity:'warn', message:`Possible duplicate name "${name}": ${items.map(s => `${studentDisplay(s)} (${s.id})`).join(', ')}.` }); });
  return findings;
}

function hasSensitiveStudentNotes() {
  return state.students.some(student => studentHasSensitiveNotes(student));
}

