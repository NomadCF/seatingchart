  function activeClassDetails() {
    const cls = activeClassRecord();
    return cls || normalizeClassRecord({ name: 'Class' });
  }

  function openClassTools() {
    const cls = activeClassDetails();
    if (el('classToolsSummary')) el('classToolsSummary').textContent = `${cls.name} · ${state.students.length} active students · ${(state.rosterArchive || []).length} archived roster record(s).`;
    if (el('classAcademicYearInput')) el('classAcademicYearInput').value = cls.academicYear || '';
    if (el('classTermInput')) el('classTermInput').value = cls.term || '';
    if (el('rolloverClassNameInput')) el('rolloverClassNameInput').value = `${cls.name} - Copy`;
    if (el('toggleArchiveClassBtn')) el('toggleArchiveClassBtn').textContent = cls.archived ? 'Restore Current Class' : 'Archive Current Class';
    if (el('showArchivedClassesToggle')) el('showArchivedClassesToggle').checked = Boolean(pageSettings().showArchivedClasses);
    el('classToolsModal')?.classList.add('show');
  }

  function saveClassDetails() {
    const cls = activeClassRecord(); if (!cls) return;
    cls.academicYear = String(el('classAcademicYearInput')?.value || '').trim().slice(0,20);
    cls.term = String(el('classTermInput')?.value || '').trim().slice(0,40);
    persistActiveClass(); renderClassManager(); setLiveStatusMessage('Class year and term saved.');
  }

  function toggleClassArchive() {
    const cls = activeClassRecord(); if (!cls) return;
    if (!cls.archived) {
      const activeOthers = state.classes.filter(item => item.id !== cls.id && !item.archived);
      if (!activeOthers.length) { setLiveStatusMessage('Create or restore another active class before archiving this one.'); return; }
      cls.archived = true;
      state.activeClassId = activeOthers[0].id;
      applyClassToState(state.activeClassId);
    } else cls.archived = false;
    pageSettings().showArchivedClasses = true;
    renderAll(); openClassTools();
  }

  function createRolloverClass() {
    persistActiveClass();
    const source = activeClassRecord(); if (!source) return;
    const copyRoster = Boolean(el('rolloverCopyRoster')?.checked);
    const copyRules = Boolean(el('rolloverCopyRules')?.checked);
    const copyLayout = Boolean(el('rolloverCopyLayout')?.checked);
    const clearAssignments = Boolean(el('rolloverClearAssignments')?.checked);
    const next = normalizeClassRecord({
      ...deepClone(source),
      id: uid('class'),
      name: String(el('rolloverClassNameInput')?.value || `${source.name} - Copy`).trim().slice(0,80) || `${source.name} - Copy`,
      students: copyRoster ? deepClone(source.students || []) : [],
      groups: copyRules ? deepClone(source.groups || []) : [],
      zones: copyRules ? deepClone(source.zones || []) : [],
      rows: copyLayout ? source.rows : 5,
      cols: copyLayout ? source.cols : 6,
      cells: copyLayout ? deepClone(source.cells || {}) : {},
      layoutMode: copyLayout ? source.layoutMode : 'grid',
      freeformLayout: copyLayout ? deepClone(source.freeformLayout) : null,
      customObjects: copyLayout ? deepClone(source.customObjects || []) : [],
      rosterArchive: [], archived: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    });
    next.roomLink='';next.nextRotation='';next.rotationDays=0;next.rotationHistory=[];next.temporarySeats=null;
    next.lessons=[];next.teamLog=[];next.itemHolds=[];next.bell=null;next.daily=null;next.teamReservation=null;next.protectedNotes='';
    for(const student of next.students){
      student.accommodationHistory=[];
      if(!copyRules){
        student.requirements.preferredStudentIds=[];
        student.requirements.minDistanceStudentIds=[];
        student.requirements.preferredZoneIds=[];
        student.requirements.excludedZoneIds=[];
      }
    }
    if(!copyRoster){
      next.seatingPlans=[];next.snapshots=[];next.rosterSourceGroups=[];next.rosterImportHistory=[];
      next.todaySession=normalizeTodaySession({});next.freeformLayout=ClassPeriods.cleanRoom(next.freeformLayout);
      Object.values(next.cells).forEach(c=>{c.comment='';});
    }
    if (clearAssignments||!copyRoster) {
      Object.values(next.cells || {}).forEach(cell => { cell.assignedStudentId = null; cell.manual = false; });
      (next.freeformLayout?.objects || []).forEach(obj => { if (obj.type === 'seat') { obj.assignedStudentId = null; obj.manual = false; obj.locked = false; } });
    }
    if (!copyRoster) {
      next.groups.forEach(group => group.studentIds = []);
      next.zones.forEach(zone => zone.studentIds = []);
    }
    state.classes.push(next); state.activeClassId = next.id; applyClassToState(next.id); renderAll(); el('classToolsModal')?.classList.remove('show'); setLiveStatusMessage(`Created rollover class ${next.name}.`);
  }
