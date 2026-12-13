  function privacyProfiles(mode) {
    return {
      teacher: { hideClassActions:false, hideWizard:false, hideSaveLoad:false, hideSettings:false, hidePrint:false, hideLayoutTools:false, hideStudentsPanel:true, hideStatusPanel:false, hideChartActions:false, forceNamesOnly:false, hideGroupDetails:false, disableSeatEditing:false, disableRoomEditing:false, disableStudentEditing:false, disableGroupEditing:false },
      substitute: { hideClassActions:true, hideWizard:true, hideSaveLoad:true, hideSettings:true, hidePrint:false, hideLayoutTools:true, hideStudentsPanel:true, hideStatusPanel:false, hideChartActions:true, forceNamesOnly:true, hideGroupDetails:false, disableSeatEditing:true, disableRoomEditing:true, disableStudentEditing:true, disableGroupEditing:true },
      student: { hideClassActions:true, hideWizard:true, hideSaveLoad:true, hideSettings:true, hidePrint:true, hideLayoutTools:true, hideStudentsPanel:true, hideStatusPanel:true, hideChartActions:true, forceNamesOnly:true, hideGroupDetails:true, disableSeatEditing:true, disableRoomEditing:true, disableStudentEditing:true, disableGroupEditing:true },
      admin: { hideClassActions:false, hideWizard:true, hideSaveLoad:false, hideSettings:false, hidePrint:false, hideLayoutTools:false, hideStudentsPanel:true, hideStatusPanel:false, hideChartActions:false, forceNamesOnly:false, hideGroupDetails:false, disableSeatEditing:true, disableRoomEditing:true, disableStudentEditing:false, disableGroupEditing:false },
      privacy: { hideClassActions:true, hideWizard:true, hideSaveLoad:true, hideSettings:true, hidePrint:true, hideLayoutTools:true, hideStudentsPanel:true, hideStatusPanel:true, hideChartActions:true, forceNamesOnly:true, hideGroupDetails:true, disableSeatEditing:true, disableRoomEditing:true, disableStudentEditing:true, disableGroupEditing:true }
    }[mode] || null;
  }

  function applyPrivacyDisplayMode(mode) {
    const profile = privacyProfiles(mode);
    if (!profile) return;
    uiState.pageSettings = mergePageSettings({ ...pageSettings(), privacyDisplayMode: mode, visibility: { ...pageSettings().visibility, ...profile } });
    updatePageSettingsForm();
    applyPageSettings(uiState.pageSettings, { skipRender: false });
    setLiveStatusMessage(`Applied ${mode.replace(/^[a-z]/, c => c.toUpperCase())} privacy display profile for Presentation Mode.`);
  }

  function noteRevealTimeoutMs() {
    const seconds = Number(pageSettings().noteRevealTimeoutSeconds || 0);
    return seconds > 0 ? seconds * 1000 : 0;
  }

  function clearNoteRevealTimers() {
    Object.values(uiState.noteRevealTimers || {}).forEach(timer => clearTimeout(timer));
    uiState.noteRevealTimers = {};
  }

  function revealNoteLineInEditor(noteKey) {
    revealNoteLineInEditorCore(noteKey);
    const key = String(noteKey || '');
    if (!key) return;
    uiState.noteRevealTimers = uiState.noteRevealTimers || {};
    if (uiState.noteRevealTimers[key]) clearTimeout(uiState.noteRevealTimers[key]);
    const ms = noteRevealTimeoutMs();
    if (ms > 0) {
      uiState.noteRevealTimers[key] = setTimeout(() => {
        if (uiState.noteEditorRevealed) delete uiState.noteEditorRevealed[key];
        delete uiState.noteRevealTimers[key];
        renderNotesEditor();
      }, ms);
    }
  }

  function closeStudentNotesModal() { clearNoteRevealTimers(); closeStudentNotesModalCore(); }

  function hideRevealedSensitiveNotes(reason = '') {
    if (!uiState.noteEditorRevealed || !Object.keys(uiState.noteEditorRevealed).length) return;
    uiState.noteEditorRevealed = {};
    clearNoteRevealTimers();
    renderNotesEditor();
    if (reason) setLiveStatusMessage(reason);
  }
