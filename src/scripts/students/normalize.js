function normalizeStudent(raw) {
  raw = raw || {};
  const firstName = String(raw.firstName || raw.firstname || raw.first || raw['first name'] || raw['First Name'] || '').trim();
  const lastName = String(raw.lastName || raw.lastname || raw.last || raw['last name'] || raw['Last Name'] || '').trim();
  const nickName = String(raw.nickName || raw.nickname || raw.nick || raw['nickname'] || raw['Nickname'] || raw['Nickname'] || '').trim();
  const grade = String(raw.grade ?? raw.Grade ?? '').trim();
  const fallbackNotes = String(raw.notes || raw.note || raw['student notes'] || raw['Student Notes'] || raw['Notes'] || '').trim();
  const noteBucket = raw.noteCategories && typeof raw.noteCategories === 'object' ? raw.noteCategories : {};
  const notesPrivate = String(raw.notesPrivate || raw.privateNotes || raw['private notes'] || raw['Private Notes'] || noteBucket.private || fallbackNotes || '').trim();
  const notesSubstitute = String(raw.notesSubstitute || raw.substituteNotes || raw['substitute notes'] || raw['Substitute Notes'] || noteBucket.substitute || '').trim();
  const notesPublic = String(raw.notesPublic || raw.publicNotes || raw['public notes'] || raw['Public Notes'] || noteBucket.public || '').trim();
  const rawId = String(raw.id || raw.ID || raw.studentId || raw['student id'] || raw['Student ID'] || raw.studentID || '').trim();
  const id = rawId || uid('student');
  const requirementsSource = raw.requirements && typeof raw.requirements === 'object' ? raw.requirements : {};
  const requirements = {
    front: ['none','prefer','require'].includes(requirementsSource.front) ? requirementsSource.front : 'none',
    side: ['none','left','right'].includes(requirementsSource.side) ? requirementsSource.side : 'none',
    nearTeacher: Boolean(requirementsSource.nearTeacher),
    aisle: Boolean(requirementsSource.aisle),
    ada: Boolean(requirementsSource.ada),
    surface: ['high','standard'].includes(requirementsSource.surface) ? requirementsSource.surface : 'any',
    awayDoor: Boolean(requirementsSource.awayDoor),
    awayWindow: Boolean(requirementsSource.awayWindow),
    preferredZoneIds: Array.isArray(requirementsSource.preferredZoneIds) ? Array.from(new Set(requirementsSource.preferredZoneIds.map(String))) : [],
    excludedZoneIds: Array.isArray(requirementsSource.excludedZoneIds) ? Array.from(new Set(requirementsSource.excludedZoneIds.map(String))) : [],
    preferredStudentIds: Array.isArray(requirementsSource.preferredStudentIds)
      ? [...new Set(requirementsSource.preferredStudentIds.map(String))].filter(value=>value&&value!==id) : [],
    minDistanceStudentIds: Array.isArray(requirementsSource.minDistanceStudentIds) ? Array.from(new Set(requirementsSource.minDistanceStudentIds.map(String))).filter(value => value !== id) : []
  };
  return { id, personKey:String(raw.personKey||'').slice(0,90),pronunciation:String(raw.pronunciation||'').slice(0,90),
    accommodationHistory:(Array.isArray(raw.accommodationHistory)?raw.accommodationHistory:[])
      .filter(entry=>entry&&typeof entry.date==='string'&&typeof entry.change==='string').slice(-20)
      .map(entry=>({date:entry.date.slice(0,10),change:entry.change.slice(0,450),reason:String(entry.reason||'').slice(0,120)})),
    temporaryAccess:['front','ada','aisle'].includes(raw.temporaryAccess)?raw.temporaryAccess:'',
    accessFrom:/^\d{4}-\d\d-\d\d$/.test(raw.accessFrom)?raw.accessFrom:'',
    accessUntil:/^\d{4}-\d\d-\d\d$/.test(raw.accessUntil)?raw.accessUntil:'',schoolId:String(raw.schoolId??id).trim(), firstName, lastName, nickName, grade, notesPrivate, notesSubstitute, notesPublic, noteCategories: { private: notesPrivate, substitute: notesSubstitute, public: notesPublic }, requirements, archived: Boolean(raw.archived), todayGuest: Boolean(raw.todayGuest), sourceSystem: String(raw.sourceSystem || '').slice(0, 80), sourceCourseId: String(raw.sourceCourseId || '').slice(0, 160), sourceUserId: String(raw.sourceUserId || '').slice(0, 160), sourceIdentifiers: raw.sourceIdentifiers && typeof raw.sourceIdentifiers === 'object' ? Object.fromEntries(Object.entries(raw.sourceIdentifiers).slice(0, 20).map(([key,value]) => [String(key).slice(0,80), String(value).slice(0,240)])) : {} };
}


