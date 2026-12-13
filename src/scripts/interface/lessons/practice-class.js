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

  function buildPracticeClass(lessonId) {
    const record = createClassRecord(PRACTICE_CLASS_PREFIX + ' ' + lessonById(lessonId).title);
    const students = practiceStudents();
    const room = ClassroomEngine.template('teams');
    ClassroomEngine.seats(room).slice(0,8).forEach((seat,i)=>seat.assignedStudentId=students[i].id);
    return Object.assign(record,{
      guidedPractice:true, guidedLessonId:lessonId, guidedCreatedAt:new Date().toISOString(),
      students, layoutMode:'freeform', freeformLayout:room
    });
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
