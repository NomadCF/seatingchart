  function startLesson(id,mode='explain',index=0) {
    if (learningState.active) closeLesson();
    const lesson=lessonById(id);
    if (!Classroom.available()) return openHelp('reference');
    closeHelpGuideModal();
    if (el('settingsModal').classList.contains('show')) closeSettingsModal();
    if (el('sharedDriveModal')?.classList.contains('show')) el('closeSharedDriveBtn')?.click();
    DialogManager.synchronize();
    // Preserve an open editor or protected dialog. Do not silently discard unsaved input.
    if (DialogManager.top()) return openHelpGuideModal(lesson.title,'reference');
    const practice=mode==='practice' && lesson.practiceSupported && CrossTabCoordinator.canWrite({announce:false});
    if (mode==='practice' && !practice) {
      openHelp();
      setLiveStatusMessage('Practice requires an editable class. Close any other open planner tabs and try again.');
      return;
    }
    Object.assign(learningState,{
      lessonId:lesson.id, mode:practice?'practice':'explain', active:true,
      stepIndex:Math.max(0,Math.min(lesson.steps.length-1, Number(index)||0)),
      returnPage:Classroom.currentPage(), returnClassId:state.activeClassId, practiceClassId:''
    });
    if (practice) { ensurePracticeClass(lesson.id); Classroom.enter(); }
    const overlay=el('guidedLessonOverlay');
    overlay.setAttribute('aria-hidden','false');
    learningState.layerHandle=DialogManager.registerAuxiliarySurface(overlay,{
      anchorDepth:0, hideWhenCovered:true, focusTarget:el('guidedLessonPopover')
    });
    renderStep();
  }

  function resumeLesson() {
    const record=loadProgress().resume;
    if (!record) return openHelp();
    startLesson(record.lessonId,record.mode,record.stepIndex);
  }

  function closeLesson(complete=false) {
    if (!learningState.active) return;
    const {lessonId,returnClassId,returnPage,practiceClassId}=learningState;
    if (complete) markLessonComplete(lessonId);
    else updateResumeProgress();
    learningState.active=false;
    cancelAnimationFrame(learningState.frame);
    learningState.frame=0;
    el('guidedLessonOverlay').setAttribute('aria-hidden','true');
    learningState.layerHandle?.unregister();
    learningState.layerHandle=null;
    if (practiceClassId && state.activeClassId===practiceClassId && !uiState.pageLocked &&
        state.classes.some(c=>c.id===returnClassId)) {
      persistActiveClass();
      state.activeClassId=returnClassId;
      applyClassToState(returnClassId);
      renderAll();
      Classroom.enter();
    }
    learningState.practiceClassId='';
    if(Classroom.available() && !DialogManager.top() && state.activeClassId===returnClassId) {
      if (returnPage!==Classroom.currentPage()) Classroom.navigate(returnPage);
      document.querySelector('#classroom [data-cp="guide"]')?.focus({preventScroll:true});
    }
    updateResumeButtons();
    if (complete) setLiveStatusMessage(lessonById(lessonId).title+' complete.');
  }

  function renderStep() {
    const step=activeStep(), lesson=activeLesson(), index=learningState.stepIndex;
    if(!Classroom.available()) return closeLesson();
    // Stay on the current page where possible, especially for temporary Quick shuffle lists.
    if(step.page!==Classroom.currentPage() || !stepTarget(step)) Classroom.navigate(step.page);
    el('guidedLessonSection').textContent=(learningState.practiceClassId?'Practice · ':'')+lesson.title;
    el('guidedLessonProgress').textContent=`${index+1} / ${lesson.steps.length}`;
    el('guidedLessonTitle').textContent=step.title;
    el('guidedLessonBody').textContent=step.body;
    el('guidedLessonBackBtn').disabled=index===0;
    el('guidedLessonNextBtn').textContent=index===lesson.steps.length-1?'Finish':'Next';
    el('guidedLessonPopover').scrollTop=0;
    updateResumeProgress();
    positionGuide(true);
    el('guidedLessonPopover').focus({preventScroll:true});
    queuePosition();
  }

  function advance(direction) {
    if(!learningState.active)return;
    if (direction>0) {
      markStepComplete(learningState.lessonId,activeStep().id);
      if(learningState.stepIndex+1===activeLesson().steps.length) return closeLesson(true);
    }
    learningState.stepIndex=Math.max(0,learningState.stepIndex+direction);
    renderStep();
  }

  function handleKeyboard(event) {
    if(!learningState.active || DialogManager.top() || event.repeat || event.isComposing ||
       event.ctrlKey || event.metaKey || event.altKey) return;
    const input=event.target.closest('input,textarea,select,[contenteditable="true"]');
    if(event.key!=='Escape' && input)return;
    if(['Enter',' '].includes(event.key) && event.target.closest('button,a'))return;
    if(!['Escape','ArrowLeft','ArrowRight','Enter',' '].includes(event.key))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(event.key==='Escape')closeLesson();
    else advance(event.key==='ArrowLeft'?-1:1);
  }
