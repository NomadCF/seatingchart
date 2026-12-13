  function practiceStudents() {
    const names = [
      ['Ava', 'Smith'], ['Liam', 'Jones'], ['Mia', 'Patel'], ['Noah', 'Brown'],
      ['Sophia', 'Garcia'], ['Ethan', 'Kim'], ['Isabella', 'Lee'], ['Mason', 'Davis'],
      ['Olivia', 'Miller'], ['Lucas', 'Wilson'], ['Emma', 'Moore'], ['James', 'Taylor']
    ];
    return names.map(([firstName, lastName], index) => normalizeStudent({
      id: `practice-${index + 1}`,
      firstName,
      lastName,
      grade: '6',
      notesPublic: index === 2 ? 'Uses glasses for board work.' : '',
      notesSubstitute: index === 5 ? 'Benefits from written directions.' : ''
    }));
  }

  function practiceGridCells(rows = 4, cols = 4) {
    const cells = {};
    for (let row = 1; row <= rows; row += 1) {
      for (let col = 1; col <= cols; col += 1) {
        cells[keyOf(row, col)] = {
          row,
          col,
          type: 'seat',
          assignedStudentId: null,
          manual: false,
          anchorGroupIds: [],
          zoneIds: []
        };
      }
    }
    cells[keyOf(1, 1)].type = 'teacher';
    cells[keyOf(1, cols)].type = 'board';
    cells[keyOf(rows, cols)].type = 'door';
    return cells;
  }

  function practiceFreeformLayout() {
    const objects = [];
    let index = 0;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        objects.push(normalizeFreeformObject({
          id: `practice-seat-${++index}`,
          type: 'seat',
          label: `Seat ${index}`,
          x: 180 + col * 220,
          y: 260 + row * 160,
          width: DEFAULT_FREEFORM_SEAT_WIDTH,
          height: DEFAULT_FREEFORM_SEAT_HEIGHT
        }, index));
      }
    }
    objects.push(normalizeFreeformObject({ id: 'practice-board', type: 'board', label: 'Front board', x: 280, y: 60, width: 620, height: 70 }, objects.length));
    objects.push(normalizeFreeformObject({ id: 'practice-door', type: 'door', label: 'Door', x: 1050, y: 680, width: 110, height: 180 }, objects.length));
    objects.push(normalizeFreeformObject({ id: 'practice-table', type: 'table', label: 'Small-group table', x: 1080, y: 260, width: 280, height: 180 }, objects.length));
    return normalizeFreeformLayout({
      canvas: { width: 1600, height: 1000, gridSize: 20, snap: true, magneticGuides: true, showMinimap: true, frontSide: 'top' },
      objects,
      groups: []
    });
  }

  function buildPracticeClass(lessonId) {
    const students = practiceStudents();
    const freeform = lessonId === 'freeform-room';
    const record = createClassRecord(`${PRACTICE_CLASS_PREFIX} ${lessonById(lessonId).title}`);
    Object.assign(record, {
      guidedPractice: true,
      guidedLessonId: lessonId,
      guidedCreatedAt: new Date().toISOString(),
      students,
      rows: 4,
      cols: 4,
      cells: practiceGridCells(4, 4),
      layoutMode: freeform ? 'freeform' : 'grid',
      freeformLayout: freeform ? practiceFreeformLayout() : normalizeFreeformLayout(null),
      groups: [
        normalizeGroupRecord({ id: 'practice-apart', name: 'Keep Apart', type: 'avoid', priority: 9, color: '#e11d48', studentIds: ['practice-1', 'practice-2'] }),
        normalizeGroupRecord({ id: 'practice-support', name: 'Front Support', type: 'special', priority: 8, color: '#2563eb', studentIds: ['practice-3', 'practice-6'] }),
        normalizeGroupRecord({ id: 'practice-peers', name: 'Peer Helpers', type: 'together', priority: 5, color: '#16a34a', studentIds: ['practice-7', 'practice-9', 'practice-11'] })
      ],
      zones: [normalizeZoneRecord({ id: 'practice-front-zone', name: 'Near Front', color: '#8b5cf6', seatKeys: [] })],
      chartMeta: normalizeChartMeta({ title: 'Guided Practice', room: 'Practice Room', teacher: 'Training' }),
      snapshots: [],
      seatingPlans: []
    });
    return normalizeClassRecord(record);
  }

  function ensurePracticeClass(lessonId) {
    persistActiveClass();
    const progress = loadProgress();
    let practiceClass = state.classes.find(classRecord => classRecord.guidedPractice && classRecord.guidedLessonId === lessonId);
    if (!practiceClass) {
      practiceClass = buildPracticeClass(lessonId);
      state.classes.push(practiceClass);
    }
    progress.practiceClasses[lessonId] = practiceClass.id;
    saveProgress(progress);
    learningState.practiceClassId = practiceClass.id;
    state.activeClassId = practiceClass.id;
    applyClassToState(practiceClass.id);
    renderAll();
    setLiveStatusMessage(`Practice class ready for ${lessonById(lessonId).title}. Real classes were not changed.`);
    return practiceClass;
  }

  function deletePracticeClass(classId, returnClassId = '') {
    persistActiveClass();
    const index = state.classes.findIndex(classRecord => classRecord.id === classId && classRecord.guidedPractice);
    if (index < 0) return false;
    state.classes.splice(index, 1);
    const next = state.classes.find(classRecord => classRecord.id === returnClassId) || state.classes.find(classRecord => !classRecord.guidedPractice) || state.classes[0];
    if (!next) state.classes.push(createClassRecord('Class 1'));
    state.activeClassId = (next || state.classes[0]).id;
    applyClassToState(state.activeClassId);
    renderAll();
    const progress = loadProgress();
    Object.entries(progress.practiceClasses).forEach(([lessonId, storedId]) => {
      if (storedId === classId) delete progress.practiceClasses[lessonId];
    });
    saveProgress(progress);
    return true;
  }
