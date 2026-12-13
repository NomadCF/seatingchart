function hideMobileActionDrawer() {
  el('mobileActionDrawer')?.classList.remove('show');
}

function wireEvents() {
  el('welcomeSecurityStartBtn')?.addEventListener('click', completeWelcomeSecuritySetup);
  el('welcomeTogglePasswordBtn')?.addEventListener('click', () => toggleWelcomePasswordVisibility('welcomeEncryptionKeyInput'));
  el('welcomeTogglePasswordConfirmBtn')?.addEventListener('click', () => toggleWelcomePasswordVisibility('welcomeEncryptionKeyConfirmInput'));
  el('welcomeLoadExistingBtn')?.addEventListener('click', chooseExistingSaveFromWelcome);
  el('welcomeLoadGoogleDriveBtn')?.addEventListener('click', () => { loadGoogleDriveSaveFromWelcome().catch(err => { showWelcomeSecurityError(err.message || 'Could not list Google Drive saves.'); }); });
  el('closeGoogleDriveFileBtn')?.addEventListener('click', () => closeGoogleDriveFileChooser());
  el('cancelGoogleDriveFileBtn')?.addEventListener('click', () => closeGoogleDriveFileChooser());
  el('refreshGoogleDriveFilesBtn')?.addEventListener('click', () => { void refreshGoogleDriveFileChooser(); });
  el('googleDriveFileSearch')?.addEventListener('input', renderGoogleDriveFileList);
  el('openGoogleDriveFileBtn')?.addEventListener('click', () => { void openSelectedGoogleDriveFile(); });
  el('welcomeImportJson')?.addEventListener('change', importExistingSaveFromWelcome);
  ['welcomeEncryptionKeyInput','welcomeEncryptionKeyConfirmInput'].forEach(id => {
    el(id)?.addEventListener('keydown', event => { if (event.key === 'Enter') completeWelcomeSecuritySetup(); });
    el(id)?.addEventListener('input', () => updatePasswordStrengthDisplay('welcomeEncryptionKeyInput', 'welcomePasswordStrength'));
  });
  el('classSelect').addEventListener('change', event => switchClass(event.target.value));
  el('newClassBtn').addEventListener('click', newClass);
  el('renameClassBtn').addEventListener('click', renameActiveClass);
  el('duplicateClassBtn').addEventListener('click', duplicateActiveClass);
  el('deleteClassBtn').addEventListener('click', deleteActiveClass);
  el('closeClassNameBtn').addEventListener('click', closeClassNameModal);
  el('cancelClassNameBtn').addEventListener('click', closeClassNameModal);
  el('saveClassNameBtn').addEventListener('click', saveClassNameFromModal);
  el('classNameInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') saveClassNameFromModal();
  });
  el('classNameModal').addEventListener('click', event => {
    if (event.target.id === 'classNameModal') closeClassNameModal();
  });

  el('addStudentBtn').addEventListener('click', () => {
    if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
    const first = el('firstName').value.trim();
    const last = el('lastName').value.trim();
    const id = el('studentId').value.trim();
    const error = el('studentEntryError');
    if (!first && !last && !id) {
      error.textContent = 'Enter a first name, last name or student ID.';
      error.hidden = false;
      el('firstName').focus();
      return;
    }
    if (id && state.students.some(student => String(student.id) === id)) {
      error.textContent = 'This ID is already in use. Edit the existing student or enter a different ID.';
      error.hidden = false;
      el('studentId').focus();
      return;
    }
    error.hidden = true;
    pushUndoSnapshot('Add student');
    const sensitiveDraft = noteDraftFromFields('studentNotes');
    if (sensitiveNotesNeedEncryptionWarning(sensitiveDraft)) warnSensitiveNotesNeedEncryption(sensitiveDraft);
    addStudent({
      firstName: el('firstName').value,
      lastName: el('lastName').value,
      nickName: el('nickName').value,
      grade: el('grade').value,
      id: id || uid('student'),
      notesPrivate: el('studentNotesPrivate').value,
      notesSubstitute: el('studentNotesSubstitute').value,
      notesPublic: el('studentNotesPublic').value
    });
    ['firstName','lastName','nickName','grade','studentId','studentNotesPrivate','studentNotesSubstitute','studentNotesPublic'].forEach(id => el(id).value = '');
    refreshAddStudentNotesSummary();
    renderAll();
    const dups = duplicateStudentFindings();
    if (dups.length) setLiveStatusMessage(dups[0].message);
    else setLiveStatusMessage('Student added. ' + state.students.length + ' on the roster.');
    el('firstName').focus();
  });

  ['firstName','lastName','nickName','grade','studentId','studentNotesPrivate','studentNotesSubstitute','studentNotesPublic'].forEach(id => {
    el(id).addEventListener('input', () => { el('studentEntryError').hidden = true; });
    el(id).addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing && event.target.tagName !== 'TEXTAREA') {
        event.preventDefault();
        el('addStudentBtn').click();
      }
    });
  });

  el('openAddStudentNotesBtn')?.addEventListener('click', () => openStudentNotesModal({ mode: 'add' }));
  refreshAddStudentNotesSummary();

  el('clearStudentsBtn').addEventListener('click', () => {
    if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
    showInAppConfirm('Clear all students and remove them from groups and seats?', () => {
      state.students = [];
      state.groups.forEach(b => b.studentIds = []);
      clearAssignments(false);
      renderAll();
      setLiveStatusMessage('All students cleared.');
    }, {
      title: 'Clear Students?',
      confirmText: 'Clear Students',
      cancelText: 'Cancel'
    });
  });

  el('csvFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      openCsvMappingWizard(await readTextFileWithinLimits(file, 'CSV roster', IMPORT_LIMITS.csvBytes));
    } catch (err) {
      WorkflowRecoveryV62.reportFailure({
        operation: 'Open CSV Roster Import',
        source: file.name,
        error: err,
        dataChanged: false,
        snapshotCreated: false,
        remedy: 'Confirm the file is a valid comma-separated roster with one header row and at least one student row.',
        retry: async () => openCsvMappingWizard(await readTextFileWithinLimits(file, 'CSV roster', IMPORT_LIMITS.csvBytes))
      });
    } finally {
      event.target.value = '';
    }
  });

  el('addGroupBtn').addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
    saveGroupEditor();
  });

  el('cancelGroupEditBtn')?.addEventListener('click', () => {
    document.querySelector('.class-setup-rule-form-card')?.classList.remove('editing-rule');
    resetGroupEditor();
    setLiveStatusMessage('Rule editing canceled.');
  });

  el('clearGroupsBtn').addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
    showInAppConfirm('Clear all groups and seat anchors?', () => {
      state.groups = [];
      Object.values(state.cells).forEach(cell => cell.anchorGroupIds = []);
      renderAll();
      setLiveStatusMessage('All groups and anchors cleared.');
    }, {
      title: 'Clear Groups?',
      confirmText: 'Clear Groups',
      cancelText: 'Cancel'
    });
  });

  el('settingsAddCustomObjectBtn').addEventListener('click', () => {
    addCustomObject(el('settingsCustomObjectName').value);
    el('settingsCustomObjectName').value = '';
    renderCustomObjectManager();
  });
  el('settingsCustomObjectName').addEventListener('keydown', event => {
    if (event.key === 'Enter') el('settingsAddCustomObjectBtn').click();
  });

  el('selectCellsBtn').addEventListener('click', () => { if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room'); toggleCellSelectionMode(); });
  el('clearCellSelectionBtn').addEventListener('click', clearCellSelection);
  installGridEventDelegation();
  document.addEventListener('mousemove', selectCellFromPointer);
  document.addEventListener('mouseup', endCellSelection);

  el('buildGridBtn').addEventListener('click', applyGridResizeFromInputs);
  el('cancelGridResizeBtn')?.addEventListener('click', () => cancelGridResizeMode());
  ['rowsInput', 'colsInput'].forEach(id => {
    el(id)?.addEventListener('focus', () => enterGridResizeMode({ announce: false }));
    el(id)?.addEventListener('input', () => {
      enterGridResizeMode({ announce: false });
      syncGridResizeControls();
    });
    el(id)?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyGridResizeFromInputs();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelGridResizeMode();
      }
    });
  });

  el('layoutModeSelect')?.addEventListener('change', event => switchLayoutMode(event.target.value));
  el('convertGridToFreeformBtn')?.addEventListener('click', () => {
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    showInAppConfirm('Convert the current grid into a freeform layout? Existing student assignments will be carried over into draggable seats.', () => {
      rebuildFreeformFromGrid({ keepAssignments: true });
      state.layoutMode = 'freeform';
      renderAll();
    }, { title: 'Convert Grid to Freeform?', confirmText: 'Convert', cancelText: 'Cancel' });
  });
  el('mapFreeformToGridBtn')?.addEventListener('click', () => {
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    syncFreeformAssignmentsToGridByPosition();
    state.layoutMode = 'grid';
    renderAll();
    setLiveStatusMessage('Freeform seat order was mapped back into the standard grid.');
  });
  el('freeformCanvasWidthInput')?.addEventListener('change', updateFreeformCanvasSettings);
  el('freeformCanvasHeightInput')?.addEventListener('change', updateFreeformCanvasSettings);
  el('freeformGridSizeInput')?.addEventListener('change', updateFreeformCanvasSettings);
  el('freeformFrontSideSelect')?.addEventListener('change', updateFreeformCanvasSettings);
  el('freeformSnapToggle')?.addEventListener('change', updateFreeformCanvasSettings);
  el('freeformSeatPassThroughToggle')?.addEventListener('change', updateFreeformCanvasSettings);
  el('freeformSeatOverlapToggle')?.addEventListener('change', () => {
    updateFreeformCanvasSettings();
    ModernizationSuite?.handleSeatOverlapSettingChanged?.();
  });
  el('freeformMagneticGuidesToggle')?.addEventListener('change', updateFreeformCanvasSettings);
  el('addFreeformObjectBtn')?.addEventListener('click', () => { if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room'); addFreeformObject(); });
  el('duplicateFreeformObjectBtn')?.addEventListener('click', duplicateSelectedFreeformObject);
  el('deleteFreeformObjectBtn')?.addEventListener('click', deleteSelectedFreeformObject);
  el('clearFreeformRoomBtn')?.addEventListener('click', clearFreeformRoom);
  el('lockFreeformObjectBtn')?.addEventListener('click', () => lockSelectedFreeformObject(true));
  el('rotateFreeformObjectBtn')?.addEventListener('click', () => { const obj = selectedFreeformObject(); if (obj) rotateFreeformObject(obj.id, 15); });
  el('toggleFreeformCleanViewBtn')?.addEventListener('click', () => {
    uiState.pageSettings = mergePageSettings({ ...pageSettings(), freeformCleanView: !pageSettings().freeformCleanView });
    applyPageSettings(uiState.pageSettings, { skipRender: true });
    schedulePageSettingsPersistence('freeform-clean-view');
    syncFreeformToolbarState();
  });
  el('toggleFreeformMinimapInlineBtn')?.addEventListener('click', () => {
    if (typeof ModernizationSuite?.toggleFreeformMinimap === 'function') ModernizationSuite.toggleFreeformMinimap();
  });

  el('makeAllSeatsBtn').addEventListener('click', () => {
    if (state.layoutMode === 'freeform') return setLiveStatusMessage('Switch to Standard Grid to use All Seats. Use Freeform Add Object to add seats.');
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    Object.values(state.cells).forEach(cell => cell.type = 'seat');
    if (state.layoutMode === 'freeform') rebuildFreeformFromGrid({ keepAssignments: true });
    renderAll();
  });

  el('emptyGridBtn').addEventListener('click', () => {
    if (state.layoutMode === 'freeform') return setLiveStatusMessage('Switch to Standard Grid to empty the row/column grid. Delete freeform objects directly in Freeform mode.');
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    showInAppConfirm('Set every grid cell to empty and clear assignments and anchors?', () => {
      Object.values(state.cells).forEach(cell => {
        cell.type = 'empty';
        cell.assignedStudentId = null;
        cell.manual = false;
        cell.anchorGroupIds = [];
      });
      state.groups.forEach(b => b.anchorSeats = []);
      if (state.layoutMode === 'freeform') rebuildFreeformFromGrid({ keepAssignments: false });
      clearCellSelection();
      renderAll();
      setLiveStatusMessage('Grid emptied.');
    }, {
      title: 'Empty Grid?',
      confirmText: 'Empty Grid',
      cancelText: 'Cancel'
    });
  });

  el('generateBtn').addEventListener('click', () => ModernizationSuite.startCandidateGeneration('generate'));
  el('randomizeAllBtn').addEventListener('click', () => ModernizationSuite.startCandidateGeneration('randomize'));
  el('clearAssignmentsBtn').addEventListener('click', () => { if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat'); clearAssignments(false); renderAll(); });
  el('clearAnchorsBtn').addEventListener('click', () => { if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group'); clearAnchors(); renderAll(); });
  el('analyzeBtn').addEventListener('click', runAnalyzeReport);
  el('settingsSampleBtn').addEventListener('click', handleLoadSampleData);
  el('resetDismissedHintsBtn')?.addEventListener('click', resetDismissedHints);

  document.body.addEventListener('dragstart', event => {
    const studentCard = event.target.closest('.student-card[data-student-id]');
    if (studentCard) {
      if (eyeModeBlocksSeatEditing()) { event.preventDefault(); return blockEyeModeAction('seat'); }
      studentCard.classList.add('dragging');
      event.dataTransfer.setData('application/json', JSON.stringify({ type: 'student', id: studentCard.dataset.studentId }));
      event.dataTransfer.setData('text/plain', JSON.stringify({ type: 'student', id: studentCard.dataset.studentId }));
      event.dataTransfer.effectAllowed = 'move';
      return;
    }

    const groupCard = event.target.closest('.group-card[data-group-id]');
    if (groupCard) {
      if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) { event.preventDefault(); return blockEyeModeAction('group'); }
      groupCard.classList.add('dragging');
      event.dataTransfer.setData('application/json', JSON.stringify({ type: 'group', id: groupCard.dataset.groupId }));
      event.dataTransfer.setData('text/plain', JSON.stringify({ type: 'group', id: groupCard.dataset.groupId }));
      event.dataTransfer.effectAllowed = 'copyMove';
    }
  });

  document.body.addEventListener('dragend', event => {
    const card = event.target.closest('.student-card, .group-card');
    if (card) card.classList.remove('dragging');
  });


  document.body.addEventListener('dragover', event => {
    const groupCard = event.target.closest('.group-card[data-group-id]');
    if (!groupCard) return;
    if (eyeModeBlocksGroupEditing()) { event.preventDefault(); return blockEyeModeAction('group'); }
    event.preventDefault();
    groupCard.classList.add('drop-target', 'drag-drop-active');
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });

  document.body.addEventListener('dragleave', event => {
    const groupCard = event.target.closest('.group-card[data-group-id]');
    if (!groupCard) return;
    const related = event.relatedTarget;
    if (related && groupCard.contains(related)) return;
    groupCard.classList.remove('drop-target', 'drag-drop-active');
  });

  document.body.addEventListener('drop', event => {
    const groupCard = event.target.closest('.group-card[data-group-id]');
    if (!groupCard) return;
    event.preventDefault();
    if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
    groupCard.classList.remove('drop-target', 'drag-drop-active');
    const data = readDragData(event);
    if (data?.type === 'student') addStudentToGroup(groupCard.dataset.groupId, data.id, true);
    if (data?.type === 'zone') attachGroupToZone(groupCard.dataset.groupId, data.id, true);
  });

  document.body.addEventListener('contextmenu', event => {
    const studentCard = event.target.closest('.student-card[data-student-id], .group-member-chip[data-student-id], .group-manager-member[data-student-id]');
    if (studentCard) {
      event.preventDefault();
      if (eyeModeBlocksStudentEditing() && eyeModeBlocksGroupEditing()) { blockEyeModeAction('student'); return; }
      showStudentGroupContextMenu(studentCard.dataset.studentId, event.clientX, event.clientY);
      return;
    }
  });

  document.body.addEventListener('click', async event => {
    const mobileCarryPayload = mobileCarryPayloadFromTarget(event.target);
    if (mobileCarryPayload) {
      event.preventDefault();
      event.stopPropagation();
      setMobileCarryItem(mobileCarryPayload);
      return;
    }

    const studentGroupBtn = event.target.closest('[data-toggle-student-group]');
    if (studentGroupBtn) {
      event.preventDefault();
      event.stopPropagation();
      if (eyeModeBlocksGroupEditing()) { hideStudentGroupContextMenu(); return blockEyeModeAction('group'); }
      toggleStudentGroupMembership(studentGroupBtn.getAttribute('data-menu-student-id'), studentGroupBtn.getAttribute('data-toggle-student-group'));
      hideStudentGroupContextMenu();
      return;
    }

    const editStudentNotesBtn = event.target.closest('[data-edit-student-notes]');
    if (editStudentNotesBtn) {
      event.preventDefault();
      event.stopPropagation();
      openStudentNotesModal({ mode: 'student', studentId: editStudentNotesBtn.getAttribute('data-edit-student-notes') });
      hideStudentGroupContextMenu();
      return;
    }

    const editStudentBtn = event.target.closest('[data-edit-student-id]');
    if (editStudentBtn) {
      event.preventDefault();
      event.stopPropagation();
      if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
      openStudentEditModal(editStudentBtn.getAttribute('data-edit-student-id'));
      hideStudentGroupContextMenu();
      return;
    }

    const saveMenuBtn = event.target.closest('[data-save-menu-action]');
    if (saveMenuBtn) {
      event.preventDefault();
      const action = saveMenuBtn.getAttribute('data-save-menu-action');
      const insideSaveOptions = !!saveMenuBtn.closest('#saveSetupModal');
      await handleSaveMenuAction(action, insideSaveOptions);
      return;
    }

    const renameCustomBtn = event.target.closest('[data-rename-custom-object]');
    if (renameCustomBtn) {
      const type = renameCustomBtn.getAttribute('data-rename-custom-object');
      const input = Array.from(el('customObjectManagerList').querySelectorAll('[data-custom-object-label]')).find(item => item.getAttribute('data-custom-object-label') === type);
      renameCustomObject(type, input ? input.value : '');
      return;
    }

    const deleteCustomBtn = event.target.closest('[data-delete-custom-object]');
    if (deleteCustomBtn) {
      deleteCustomObject(deleteCustomBtn.getAttribute('data-delete-custom-object'));
      return;
    }

    if (!event.target.closest('#studentGroupContextMenu')) hideStudentGroupContextMenu();
    if (!event.target.closest('#saveLoadMenu') && !event.target.closest('#saveLoadMenuBtn')) hideSaveLoadMenu();

    const customObjectMenuBtn = event.target.closest('[data-add-custom-object-from-menu]');
    if (customObjectMenuBtn) {
      requestOpenSettingsModal();
      setTimeout(() => el('settingsCustomObjectName')?.focus(), 150);
      hideCellContextMenu();
      return;
    }

    const menuTypeBtn = event.target.closest('[data-menu-cell-type]');
    if (menuTypeBtn) {
      const menu = el('cellContextMenu');
      const freeformObjectId = menu?.dataset.freeformObjectId || '';
      const cellKey = menu?.dataset.cellKey || '';
      if (eyeModeBlocksRoomEditing()) { hideCellContextMenu(); return blockEyeModeAction('room'); }
      if (freeformObjectId) setFreeformObjectType(freeformObjectId, menuTypeBtn.dataset.menuCellType);
      else if (cellKey) setCellsType(contextCellKeys(cellKey), menuTypeBtn.dataset.menuCellType);
      hideCellContextMenu();
      return;
    }

    const clearSelectionMenuBtn = event.target.closest('[data-clear-cell-selection-from-menu]');
    if (clearSelectionMenuBtn) {
      clearCellSelection();
      return;
    }
    if (!event.target.closest('#cellContextMenu')) hideCellContextMenu();

    const removeGroupMemberBtn = event.target.closest('[data-remove-group-member]');
    if (removeGroupMemberBtn) {
      event.preventDefault();
      event.stopPropagation();
      if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
      removeStudentFromGroup(removeGroupMemberBtn.getAttribute('data-remove-group-member'), removeGroupMemberBtn.getAttribute('data-remove-student-id'));
      return;
    }

    const deleteStudentBtn = event.target.closest('[data-delete-student]');
    if (deleteStudentBtn) { if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student'); deleteStudent(deleteStudentBtn.dataset.deleteStudent); }

    const editGroupBtn = event.target.closest('[data-edit-group]');
    if (editGroupBtn) {
      event.preventDefault();
      if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
      beginEditGroup(editGroupBtn.dataset.editGroup);
      return;
    }

    const deleteGroupBtn = event.target.closest('[data-delete-group]');
    if (deleteGroupBtn) { if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group'); deleteGroup(deleteGroupBtn.dataset.deleteGroup); }


    const freeformClearBtn = event.target.closest('[data-freeform-clear-seat]');
    if (freeformClearBtn) {
      event.preventDefault();
      event.stopPropagation();
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      const obj = (state.freeformLayout?.objects || []).find(item => item.id === freeformClearBtn.dataset.freeformClearSeat);
      if (obj) {
        obj.assignedStudentId = null;
        obj.manual = false;
        obj.locked = false;
        mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates: false });
        rememberFreeformGeometry([obj]);
        commitFreeformLayoutChange('freeform-clear-seat', { render: true, syncToGrid: false });
      }
      return;
    }

    const freeformLockBtn = event.target.closest('[data-freeform-lock]');
    if (freeformLockBtn) {
      event.preventDefault();
      event.stopPropagation();
      const obj = (state.freeformLayout?.objects || []).find(item => item.id === freeformLockBtn.dataset.freeformLock);
      if (!obj) return;
      if (obj.type === 'seat' ? eyeModeBlocksSeatEditing() : eyeModeBlocksRoomEditing()) return blockEyeModeAction(obj.type === 'seat' ? 'seat' : 'room');
      setFreeformObjectLocked(obj, !obj.locked);
      rememberFreeformGeometry([obj]);
      commitFreeformLayoutChange('freeform-lock-object', { render: true, syncToGrid: false });
      return;
    }

    const freeformDeleteBtn = event.target.closest('[data-freeform-delete]');
    if (freeformDeleteBtn) {
      event.preventDefault();
      event.stopPropagation();
      if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
      uiState.freeformSelectedObjectIds = new Set([freeformDeleteBtn.dataset.freeformDelete]);
      deleteSelectedFreeformObject();
      return;
    }

    const toggleSeatLockBtn = event.target.closest('[data-toggle-seat-lock]');
    if (toggleSeatLockBtn) {
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      toggleSeatLock(toggleSeatLockBtn.dataset.toggleSeatLock);
      return;
    }

    const clearSeatBtn = event.target.closest('[data-clear-seat]');
    if (clearSeatBtn) {
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      const cell = state.cells[clearSeatBtn.dataset.clearSeat];
      if (cell) {
        cell.assignedStudentId = null;
        cell.manual = false;
        mirrorLinkedFreeformSeatsFromGrid(clearSeatBtn.dataset.clearSeat);
        renderAll();
      }
      return;
    }

    const toggleStudentLockBtn = event.target.closest('[data-toggle-student-lock]');
    if (toggleStudentLockBtn) {
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      toggleStudentLock(toggleStudentLockBtn.dataset.toggleStudentLock);
      return;
    }

    const clearStudentAssignmentBtn = event.target.closest('[data-clear-student-assignment]');
    if (clearStudentAssignmentBtn) {
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      unassignStudent(clearStudentAssignmentBtn.dataset.clearStudentAssignment);
      return;
    }

    const blockSeatBtn = event.target.closest('[data-block-seat]');
    if (blockSeatBtn) { if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room'); setCellType(blockSeatBtn.dataset.blockSeat, 'blocked'); }

    const makeSeatBtn = event.target.closest('[data-make-seat]');
    if (makeSeatBtn) { if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room'); setCellType(makeSeatBtn.dataset.makeSeat, 'seat'); }

    const clearAnchorBtn = event.target.closest('[data-clear-anchor-seat]');
    if (clearAnchorBtn) {
      if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
      const cellKey = clearAnchorBtn.dataset.clearAnchorSeat;
      const cell = state.cells[cellKey];
      if (cell) {
        [...(cell.anchorGroupIds || [])].forEach(groupId => removeAnchorFromCell(groupId, cellKey));
      }
    }
  });

  el('toggleHeaderBtn').addEventListener('click', () => {
    document.body.classList.toggle('header-collapsed');
    refreshHeaderToggle();
  });

  el('toggleLeftPanelBtn').addEventListener('click', () => {
    document.body.classList.toggle('left-collapsed');
    refreshPanelToggleButtons();
  });

  el('toggleRightPanelBtn').addEventListener('click', () => {
    document.body.classList.toggle('right-collapsed');
    refreshPanelToggleButtons();
  });

  el('toggleLayoutToolsBtn').addEventListener('click', () => {
    document.body.classList.toggle('layout-tools-collapsed');
    if (isMobileViewport()) {
      safeStorageSet('sessionStorage', 'seatingPlannerMobileLayoutTools', document.body.classList.contains('layout-tools-collapsed') ? 'collapsed' : 'expanded');
    }
    refreshLayoutToolsToggle();
  });

  el('layoutNamesOnlyBtn').addEventListener('click', () => {
    uiState.namesOnlyLayout = !uiState.namesOnlyLayout;
    refreshNamesOnlyToggle();
    renderGrid();
  });

  el('hideUnassignedTitlesBtn')?.addEventListener('click', () => {
    uiState.pageSettings = mergePageSettings({ ...pageSettings(), hideUnassignedSeatTitles: !pageSettings().hideUnassignedSeatTitles });
    applyPageSettings(uiState.pageSettings, { skipRender: false });
    schedulePageSettingsPersistence('hide-unassigned-seat-titles');
    scheduleLinkedAutoSave('settings');
    setLiveStatusMessage(pageSettings().hideUnassignedSeatTitles ? 'Empty seat titles hidden.' : 'Empty seat titles shown.');
  });

  el('studioArtToggle')?.addEventListener('click', () => {
    if(state.layoutMode!=='freeform'||!studioAccess('room'))return;
    state.freeformLayout.canvas.roomArt = !state.freeformLayout.canvas.roomArt;
    commitFreeformLayoutChange('freeform-room-art');
  });
  el('seatViewZoomSlider')?.addEventListener('input', event => setSeatViewZoom(event.target.value));
  el('seatViewZoomSlider')?.addEventListener('change', event => setSeatViewZoom(event.target.value, { announce: true }));
  el('seatTextSizeSlider')?.addEventListener('input', event => setSeatTextScale(event.target.value));
  el('seatTextSizeSlider')?.addEventListener('change', event => setSeatTextScale(event.target.value, { announce: true }));
  el('mobileRoomPanBtn')?.addEventListener('click', toggleMobileRoomPan);
  installMobileRoomPanHandlers();
  syncMobileRoomPanUi();

  el('designModeBtn').addEventListener('click', () => {
    uiState.designMode = !uiState.designMode;
    hideDesignModeTooltip();
    applyDesignModeUi();
    renderGrid();
  });

  el('designSizeSlider').addEventListener('input', event => {
    uiState.designCellSize = clampNumber(event.target.value, 20, 72);
    applyDesignModeUi();
    if (uiState.designMode) renderGrid();
  });

  el('settingsBtn').addEventListener('click', requestOpenSettingsModal);
  el('settingsAccessContinueBtn').addEventListener('click', attemptSettingsAccess);
  el('settingsAccessCancelBtn').addEventListener('click', closeSettingsAccessModal);
  el('settingsAccessCancelTopBtn').addEventListener('click', closeSettingsAccessModal);
  el('settingsAccessModal').addEventListener('click', event => { if (event.target.id === 'settingsAccessModal') closeSettingsAccessModal(); });
  el('settingsAccessInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') attemptSettingsAccess();
    if (event.key === 'Escape') closeSettingsAccessModal();
  });
  el('visibilityModeBtn').addEventListener('click', requestEnterVisibilityMode);
  el('presentationExitBtn')?.addEventListener('click', openVisibilityExitModal);
  el('pageLockBtn').addEventListener('click', startPageLockFlow);
  el('pageUnlockBtn').addEventListener('click', attemptPageUnlock);
  el('pageLockUnlockInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') attemptPageUnlock();
  });
  el('pageLockNowContinueBtn').addEventListener('click', verifyPinAndLockNow);
  el('pageLockNowCancelBtn').addEventListener('click', closePageLockNowModal);
  el('pageLockNowCancelTopBtn').addEventListener('click', closePageLockNowModal);
  el('pageLockNowModal').addEventListener('click', event => {
    if (event.target.id === 'pageLockNowModal') closePageLockNowModal();
  });
  el('pageLockNowInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') verifyPinAndLockNow();
    if (event.key === 'Escape') closePageLockNowModal();
  });
  el('pageLockSetupSaveBtn').addEventListener('click', savePageLockSetupAndLock);
  el('pageLockSetupCancelBtn').addEventListener('click', closePageLockSetupModal);
  el('pageLockSetupCancelTopBtn').addEventListener('click', closePageLockSetupModal);
  el('pageLockSetupModal').addEventListener('click', event => {
    if (event.target.id === 'pageLockSetupModal') closePageLockSetupModal();
  });
  ['pageLockSetupInput', 'pageLockSetupConfirmInput'].forEach(id => {
    el(id).addEventListener('keydown', event => {
      if (event.key === 'Enter') savePageLockSetupAndLock();
      if (event.key === 'Escape') closePageLockSetupModal();
    });
  });
  el('toggleCsvImportBtn').addEventListener('click', () => {
    const body = el('csvImportBody');
    setCsvCollapsed(body ? !body.classList.contains('collapsed') : true);
  });
  el('settingsEncryptionEnabled').addEventListener('change', event => {
    uiState.encryptionEnabled = !!event.target.checked;
    setLiveStatusMessage(uiState.encryptionEnabled ? 'Encryption enabled. Entering a key encrypts the full save payload for local saves, linked saves, downloads, snapshots, settings, rosters, notes, groups, zones, and room data.' : 'Encryption preference turned off, but secure save/export still requires an active session password.');
  });
  el('settingsEncryptionKey').addEventListener('input', () => updatePasswordStrengthDisplay('settingsEncryptionKey', 'settingsPasswordStrength'));
  el('settingsApplyEncryptionKeyBtn')?.addEventListener('click', applySettingsEncryptionKeyChange);
  el('settingsOpenSaveSetupBtn')?.addEventListener('click', openSaveSetupModal);
  el('inlineSaveStatus')?.addEventListener('click', openSaveSetupModal);
  el('localSaveBannerInfoBtn')?.addEventListener('click', openSaveSetupModal);
  el('localSaveBannerCloseBtn')?.addEventListener('click', () => {
    uiState.dismissedSaveFallbackWarning = String(uiState.saveFallbackWarning || '');
    updateLocalSaveBanner();
  });
  el('settingsGoogleDriveConnectBtn')?.addEventListener('click', connectGoogleDriveFromUi);
  el('settingsGoogleDriveSaveBtn')?.addEventListener('click', () => writeGoogleDriveSaveFile({ reason: 'manual', announce: true }));
  el('settingsGoogleDriveLoadBtn')?.addEventListener('click', loadFromGoogleDriveFile);
  el('settingsGoogleDriveForgetBtn')?.addEventListener('click', forgetGoogleDriveLink);
  el('settingGoogleAnalyticsEnabled')?.addEventListener('change', event => {
    setGoogleAnalyticsEnabled(!!event.target.checked, { announce: true });
  });
  ['saveOptionGoogleDriveFolderName'].forEach(id => {
    el(id)?.addEventListener('input', () => syncGoogleDriveInputsToSettings('saveOptions'));
  });
  el('settingsForgetLinkedFileBtn')?.addEventListener('click', () => {
    showInAppConfirm('Forget the linked save file permission? This does not delete the actual file.', () => { forgetLinkedSaveFile(); }, {
      title: 'Forget Linked File?',
      confirmText: 'Forget Linked File',
      cancelText: 'Cancel'
    });
  });
  el('closeSaveSetupBtn')?.addEventListener('click', () => closeSaveSetupModal(false));
  el('saveSetupDoneBtn')?.addEventListener('click', () => closeSaveSetupModal(true));
  el('saveSetupModal')?.addEventListener('click', event => { if (event.target.id === 'saveSetupModal') closeSaveSetupModal(false); });
  ['settingTheme','settingDefaultNamesOnly','settingHeaderCollapsed','settingLeftCollapsed','settingRightCollapsed','settingLayoutToolsCollapsed','settingCsvCollapsed','settingAddStudentCollapsed','settingHideHints','settingHideObjectTypeLabels','settingAutoSaveMinutes','settingPreferredStorage','settingGoogleDriveFolderName','settingDesignCellSize','settingSettingsAccessMethod','settingAutoLockMinutes','settingAutoLockOnBlur','settingAutoLockOnTabHidden','settingAutoLockOnReturnMinutes','settingPbkdf2Iterations','visHidePrint','visForceNamesOnly','visHideGroupDetails'].forEach(id => {
    const control = el(id);
    if (!control) return;
    control.addEventListener(control.tagName === 'SELECT' || control.type === 'number' ? 'input' : 'change', readPageSettingsForm);
  });
  el('applyPageLoadDefaultsNowBtn')?.addEventListener('click', () => {
    applyPageSettings(pageSettings(), { skipRender: false, applyLoadDefaults: true });
    setLiveStatusMessage('Page Load Defaults applied to the current workspace.');
  });
  el('settingsSaveLockPinBtn')?.addEventListener('click', saveLockPinFromSettings);
  el('settingsSaveVisibilityPinBtn')?.addEventListener('click', saveVisibilityPinFromSettings);
  el('visibilityProtectKeyContinueBtn')?.addEventListener('click', protectEncryptionKeyAndEnterVisibilityMode);
  el('visibilityProtectKeyCancelBtn')?.addEventListener('click', closeVisibilityProtectKeyModal);
  el('visibilityProtectKeyCancelTopBtn')?.addEventListener('click', closeVisibilityProtectKeyModal);
  el('visibilityProtectKeyModal')?.addEventListener('click', event => {
    if (event.target.id === 'visibilityProtectKeyModal') closeVisibilityProtectKeyModal();
  });
  el('visibilityProtectKeyInput')?.addEventListener('keydown', event => {
    if (event.key === 'Enter') protectEncryptionKeyAndEnterVisibilityMode();
    if (event.key === 'Escape') closeVisibilityProtectKeyModal();
  });
  el('visibilityExitContinueBtn')?.addEventListener('click', attemptVisibilityExit);
  el('visibilityExitCancelBtn')?.addEventListener('click', closeVisibilityExitModal);
  el('visibilityExitCancelTopBtn')?.addEventListener('click', closeVisibilityExitModal);
  el('visibilityExitModal')?.addEventListener('click', event => { if (event.target.id === 'visibilityExitModal') closeVisibilityExitModal(); });
  el('visibilityExitInput')?.addEventListener('keydown', event => {
    if (event.key === 'Enter') attemptVisibilityExit();
    if (event.key === 'Escape') closeVisibilityExitModal();
  });
  el('visibilitySetupSaveBtn')?.addEventListener('click', saveVisibilitySetupAndEnter);
  el('visibilitySetupCancelBtn')?.addEventListener('click', closeVisibilitySetupModal);
  el('visibilitySetupCancelTopBtn')?.addEventListener('click', closeVisibilitySetupModal);
  el('visibilitySetupModal')?.addEventListener('click', event => { if (event.target.id === 'visibilitySetupModal') closeVisibilitySetupModal(); });
  ['visibilitySetupInput','visibilitySetupConfirmInput'].forEach(id => {
    el(id)?.addEventListener('keydown', event => {
      if (event.key === 'Enter') saveVisibilitySetupAndEnter();
      if (event.key === 'Escape') closeVisibilitySetupModal();
    });
  });
  document.querySelectorAll('[data-side-tab]').forEach(button => {
    button.addEventListener('click', () => setSideTab(button.dataset.sideTab));
  });
  document.querySelectorAll('[data-mobile-panel]').forEach(button => {
    button.addEventListener('click', () => setMobilePanel(button.dataset.mobilePanel));
  });
  window.addEventListener('resize', keepMobileWorkspaceUsable);
  keepMobileWorkspaceUsable();

  el('openGroupManagerBtn').addEventListener('click', openGroupManagerModal);
  el('closeGroupManagerBtn').addEventListener('click', closeGroupManagerModal);
  el('groupManagerModal').addEventListener('click', event => {
    if (event.target.id === 'groupManagerModal') {
      closeGroupManagerModal();
      return;
    }

    const pickButton = event.target.closest('[data-group-manager-pick]');
    if (pickButton) {
      event.preventDefault();
      event.stopPropagation();
      setGroupManagerCarry({
        type: pickButton.dataset.groupManagerPick,
        id: pickButton.dataset.managerItemId,
        sourceGroupId: pickButton.dataset.managerSourceGroupId || ''
      });
      return;
    }

    if (!uiState.groupManagerCarryItem || event.target.closest('button, input, select, textarea, a')) return;
    const removeTarget = event.target.closest('#groupManagerRemoveZone');
    const groupTarget = event.target.closest('.group-manager-group[data-group-id]');
    const zoneTarget = event.target.closest('.group-manager-zone[data-zone-id]');
    if (removeTarget) {
      event.preventDefault();
      event.stopPropagation();
      applyGroupManagerCarry('remove', '');
    } else if (groupTarget) {
      event.preventDefault();
      event.stopPropagation();
      applyGroupManagerCarry('group', groupTarget.dataset.groupId);
    } else if (zoneTarget) {
      event.preventDefault();
      event.stopPropagation();
      applyGroupManagerCarry('zone', zoneTarget.dataset.zoneId);
    }
  });
  el('groupManagerCarryCancelBtn')?.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    clearGroupManagerCarry();
  });
  installGroupManagerPointerDragSupport();
  installGroupManagerDragDelegation();
  el('closeSettingsBtn').addEventListener('click', closeSettingsModal);
  el('settingsModal').addEventListener('click', event => {
    if (event.target.id === 'settingsModal') closeSettingsModal();
  });
  document.querySelectorAll('[data-settings-nav]').forEach(button => {
    button.addEventListener('click', () => setSettingsPage(button.dataset.settingsNav));
  });

  if (el('closeAboutBtn')) el('closeAboutBtn').addEventListener('click', () => el('aboutModal').classList.remove('show'));
  if (el('aboutChangeLogBtn')) el('aboutChangeLogBtn').addEventListener('click', openChangeLogModal);
  if (el('settingsChangeLogBtn')) el('settingsChangeLogBtn').addEventListener('click', openChangeLogModal);
  if (el('aboutLicenseBtn')) el('aboutLicenseBtn').addEventListener('click', openLicenseModal);
  if (el('settingsLicenseBtn')) el('settingsLicenseBtn').addEventListener('click', openLicenseModal);
  if (el('closeChangeLogBtn')) el('closeChangeLogBtn').addEventListener('click', closeChangeLogModal);
  if (el('closeLicenseBtn')) el('closeLicenseBtn').addEventListener('click', closeLicenseModal);
  if (el('aboutModal')) el('aboutModal').addEventListener('click', event => {
    if (event.target.id === 'aboutModal') el('aboutModal').classList.remove('show');
  });
  installPayPalDonationSupport();
  if (el('licenseModal')) el('licenseModal').addEventListener('click', event => {
    if (event.target.id === 'licenseModal') closeLicenseModal();
  });

  installHelpGuideSupport();

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (uiState.selectedCellKeys.size || uiState.selectionMode) {
        uiState.selectionMode = false;
        clearCellSelection();
      }
      hideCellContextMenu();
      hideSaveLoadMenu();
      hideStudentGroupContextMenu();
      closeClassNameModal();
      closeSettingsModal();
      closeStudentEditModal();
      closeSeatEditModal();
      closePageLockSetupModal();
      closePageLockNowModal();
      closeVisibilityExitModal();
      closeVisibilitySetupModal();
      const encryptionKeyModal = el('encryptionKeyModal');
      if (encryptionKeyModal && encryptionKeyModal.classList.contains('show') && el('encryptionKeyCancelBtn')) {
        el('encryptionKeyCancelBtn').click();
      }
      if (el('aboutModal')) el('aboutModal').classList.remove('show');
    }
  });

  el('saveLoadMenuBtn').addEventListener('click', event => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    showSaveLoadMenu(rect.left, rect.bottom + 4);
  });
  el('saveLoadMenu')?.addEventListener('click', async event => {
    const saveMenuBtn = event.target.closest('[data-save-menu-action]');
    if (!saveMenuBtn) return;
    event.preventDefault();
    event.stopPropagation();
    await handleSaveMenuAction(saveMenuBtn.getAttribute('data-save-menu-action'), false);
  });
  el('snapshotQuickBtn')?.addEventListener('click', quickSnapshotAndOpenList);
  el('openRoomTemplatesBtn')?.addEventListener('click', openRoomTemplateModal);

  el('importJson').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      await importStateFromText(await readTextFileWithinLimits(file, `uploaded file ${file.name}`, IMPORT_LIMITS.saveBytes), `uploaded file ${file.name}`);
    } catch (err) {
      WorkflowRecoveryV62.reportFailure({
        operation: 'Open Classes Save File',
        source: file.name,
        error: err,
        dataChanged: false,
        snapshotCreated: false,
        remedy: 'Use a current schema-compatible Classroom Seating Planner save and enter the matching encryption password when prompted.',
        retry: async () => importStateFromText(await readTextFileWithinLimits(file, `uploaded file ${file.name}`, IMPORT_LIMITS.saveBytes), `uploaded file ${file.name}`)
      });
    } finally {
      event.target.value = '';
    }
  });

  el('undoBtn')?.addEventListener('click', undoLastChange);
  el('redoBtn')?.addEventListener('click', redoLastChange);

  el('closeSelectiveRestoreBtn')?.addEventListener('click', closeSelectiveRestoreModal);
  el('cancelSelectiveRestoreBtn')?.addEventListener('click', closeSelectiveRestoreModal);
  el('applySelectiveRestoreBtn')?.addEventListener('click', applySelectiveRestore);
  el('restoreAllClassesToggle')?.addEventListener('change', updateRestorePartialEnabled);
  el('restoreSourceClassSelect')?.addEventListener('change', renderSelectiveRestoreModal);
  el('selectiveRestoreModal')?.addEventListener('click', event => {
    if (event.target.id === 'selectiveRestoreModal') closeSelectiveRestoreModal();
    const all = event.target.closest('[data-restore-select-all]');
    const none = event.target.closest('[data-restore-select-none]');
    if (all || none) {
      const kind = (all || none).getAttribute(all ? 'data-restore-select-all' : 'data-restore-select-none');
      document.querySelectorAll(`[data-restore-item="${kind}"]`).forEach(node => node.checked = !!all);
    }
  });

  el('closeSnapshotModalBtn')?.addEventListener('click', closeSnapshotModal);
  el('saveSnapshotBtn')?.addEventListener('click', saveClassSnapshot);
  el('snapshotModal')?.addEventListener('click', event => {
    if (event.target.id === 'snapshotModal') closeSnapshotModal();
    const restore = event.target.closest('[data-restore-snapshot]');
    const del = event.target.closest('[data-delete-snapshot]');
    if (restore) restoreClassSnapshot(restore.getAttribute('data-restore-snapshot'));
    if (del) deleteClassSnapshot(del.getAttribute('data-delete-snapshot'));
  });
  el('closeRoomTemplateModalBtn')?.addEventListener('click', closeRoomTemplateModal);
  el('saveRoomTemplateBtn')?.addEventListener('click', saveRoomTemplate);
  el('roomTemplateModal')?.addEventListener('click', event => {
    if (event.target.id === 'roomTemplateModal') closeRoomTemplateModal();
    const apply = event.target.closest('[data-apply-room-template]');
    const del = event.target.closest('[data-delete-room-template]');
    if (apply) applyRoomTemplate(apply.getAttribute('data-apply-room-template'));
    if (del) deleteRoomTemplate(del.getAttribute('data-delete-room-template'));
  });
  el('closeCsvMapModalBtn')?.addEventListener('click', () => el('csvMapModal')?.classList.remove('show'));
  el('cancelCsvMapBtn')?.addEventListener('click', () => el('csvMapModal')?.classList.remove('show'));
  el('importMappedCsvBtn')?.addEventListener('click', importMappedCsvStudents);
  el('csvMapModal')?.addEventListener('change', event => {
    if (event.target.closest('[data-csv-map-field]')) renderCsvPreview();
  });
  el('csvMapModal')?.addEventListener('click', event => { if (event.target.id === 'csvMapModal') el('csvMapModal')?.classList.remove('show'); });

  el('saveZoneFromSelectionBtn')?.addEventListener('click', saveSelectedCellsAsZone);
  el('applyZoneToSelectionBtn')?.addEventListener('click', applyZoneToSelectedCells);
  el('clearZonesFromSelectionBtn')?.addEventListener('click', clearZonesFromSelectedCells);
  document.addEventListener('click', event => {
    const renameZoneBtn = event.target.closest('[data-rename-zone]');
    if (renameZoneBtn) { renameZone(renameZoneBtn.dataset.renameZone); return; }
    const deleteZoneBtn = event.target.closest('[data-delete-zone]');
    if (deleteZoneBtn) { deleteZone(deleteZoneBtn.dataset.deleteZone); return; }
    const removeZoneStudentBtn = event.target.closest('[data-remove-zone-student]');
    if (removeZoneStudentBtn) { removeStudentFromZone(removeZoneStudentBtn.dataset.removeZoneStudent, removeZoneStudentBtn.dataset.removeStudentId, true); return; }
    const detachZoneGroupBtn = event.target.closest('[data-detach-zone-group]');
    if (detachZoneGroupBtn) { detachGroupFromZone(detachZoneGroupBtn.dataset.detachGroupId, detachZoneGroupBtn.dataset.detachZoneGroup, true); return; }
  });
  el('saveChartDetailsBtn')?.addEventListener('click', saveChartDetailsFromSettings);
  el('clearLocalDataBtn')?.addEventListener('click', clearAllLocalData);
  el('factoryResetEverythingBtn')?.addEventListener('click', factoryResetEverything);

  el('mobileActionPlaceBtn')?.addEventListener('click', () => { ProductExperience?.setWorkflow?.('seating'); setMobilePanel('layout'); });
  el('mobileActionCancelBtn')?.addEventListener('click', clearMobileCarryItem);
  el('mobileActionEditBtn')?.addEventListener('click', () => {
    if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
    if (uiState.mobileCarryItem?.type === 'student') openStudentEditModal(uiState.mobileCarryItem.id);
  });
  el('mobileActionGroupBtn')?.addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
    if (uiState.mobileCarryItem?.type === 'student') showStudentGroupContextMenu(uiState.mobileCarryItem.id, 16, window.innerHeight - 220);
  });


  el('openEditStudentNotesBtn')?.addEventListener('click', () => openStudentNotesModal({ mode: 'edit' }));
  el('closeStudentNotesBtn')?.addEventListener('click', closeStudentNotesModal);
  el('cancelStudentNotesBtn')?.addEventListener('click', closeStudentNotesModal);
  el('saveStudentNotesBtn')?.addEventListener('click', saveStudentNotesModal);
  el('addStudentNoteLineBtn')?.addEventListener('click', addNoteLineToEditor);
  el('studentNotesModal')?.addEventListener('click', event => {
    if (event.target.id === 'studentNotesModal') closeStudentNotesModal();
    const revealBtn = event.target.closest?.('[data-reveal-note-key]');
    if (revealBtn) {
      event.preventDefault();
      revealNoteLineInEditor(revealBtn.getAttribute('data-reveal-note-key'));
      return;
    }
    const deleteBtn = event.target.closest?.('[data-delete-note-category]');
    if (deleteBtn) {
      event.preventDefault();
      deleteNoteLineFromEditor(deleteBtn.getAttribute('data-delete-note-category'), deleteBtn.getAttribute('data-delete-note-index'));
    }
  });

  el('closeStudentEditBtn').addEventListener('click', closeStudentEditModal);
  el('cancelStudentEditBtn').addEventListener('click', closeStudentEditModal);
  el('studentEditModal').addEventListener('click', event => {
    if (event.target.id === 'studentEditModal') closeStudentEditModal();
  });
  el('saveStudentEditBtn').addEventListener('click', () => {
    const oldId = el('editStudentOriginalId').value;
    const sensitiveDraft = noteDraftFromFields('editStudentNotes');
    if (sensitiveNotesNeedEncryptionWarning(sensitiveDraft)) warnSensitiveNotesNeedEncryption(sensitiveDraft);
    const saved = updateStudentRecord(oldId, {
      firstName: el('editFirstName').value,
      lastName: el('editLastName').value,
      nickName: el('editNickName').value,
      grade: el('editGrade').value,
      id: el('editStudentId').value || oldId,
      notesPrivate: el('editStudentNotesPrivate').value,
      notesSubstitute: el('editStudentNotesSubstitute').value,
      notesPublic: el('editStudentNotesPublic').value,
      requirements: ModernizationSuite.readStudentRequirements(oldId)
    });
    if (saved) closeStudentEditModal();
  });

  el('closeSeatEditBtn').addEventListener('click', closeSeatEditModal);
  el('seatEditModal').addEventListener('click', event => {
    if (event.target.id === 'seatEditModal') closeSeatEditModal();
  });
  el('seatEditAssignStudentBtn').addEventListener('click', () => {
    if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
    if (activeSeatEditIsBatch()) { setLiveStatusMessage('Student assignment is an individual-seat action. Open one seat without a multi-selection.'); return; }
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const cellKey = uiState.activeSeatEditCellKey;
    const studentId = el('seatEditStudentSelect').value;
    if (!cellKey || !studentId) return;
    const cell = state.cells[cellKey];
    if (cell && cell.type !== 'seat') applyCellTypeWithoutRender(cellKey, 'seat');
    assignStudentToCell(studentId, cellKey, true, true);
    mirrorActiveSeatEditFreeformFromGrid();
    refreshSeatEditModal();
  });
  el('seatEditClearStudentBtn').addEventListener('click', () => {
    if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
    if (activeSeatEditIsBatch()) { setLiveStatusMessage('Clearing a student is an individual-seat action. Open one seat without a multi-selection.'); return; }
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const cell = state.cells[uiState.activeSeatEditCellKey];
    if (cell) {
      cell.assignedStudentId = null;
      cell.manual = false;
      mirrorLinkedFreeformSeatsFromGrid(uiState.activeSeatEditCellKey);
      renderAll();
      refreshSeatEditModal();
    }
  });
  el('seatEditLockBtn').addEventListener('click', () => {
    if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
    const obj = activeSeatEditFreeformObject();
    const key = uiState.activeSeatEditCellKey;
    if (obj) {
      setFreeformObjectLocked(obj, !obj.locked);
      commitFreeformLayoutChange('freeform-seat-editor-lock', { render: true, syncToGrid: false });
      refreshSeatEditModal();
      return;
    }
    if (key) {
      toggleSeatLock(key);
      mirrorActiveSeatEditFreeformFromGrid();
      refreshSeatEditModal();
    }
  });
  el('seatEditAddGroupBtn').addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const groupId = el('seatEditGroupSelect').value;
    const targets = editableSeatEditTargets();
    if (!groupId || !targets.length) return;
    targets.forEach(({ key }) => {
      addGroupAnchorWithoutRender(groupId, key);
      mirrorLinkedFreeformSeatsFromGrid(key);
    });
    renderAll();
    setLiveStatusMessage(targets.length > 1 ? `Reserved ${targets.length} selected seats for that group.` : 'Seat group reservation updated.');
    refreshSeatEditModal();
  });
  el('seatEditClearGroupsBtn').addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const targets = editableSeatEditTargets();
    if (!targets.length) return;
    targets.forEach(({ key, cell }) => {
      [...(cell.anchorGroupIds || [])].forEach(groupId => {
        const group = getGroup(groupId);
        if (group) group.anchorSeats = (group.anchorSeats || []).filter(seatKey => seatKey !== key);
      });
      cell.anchorGroupIds = [];
      mirrorLinkedFreeformSeatsFromGrid(key);
    });
    renderAll();
    setLiveStatusMessage(targets.length > 1 ? `Cleared group reservations from ${targets.length} selected seats.` : 'Seat group reservations cleared.');
    refreshSeatEditModal();
  });
  el('seatEditAddZoneBtn').addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const zoneId = el('seatEditZoneSelect').value;
    const zone = zoneById(zoneId);
    const targets = editableSeatEditTargets();
    if (!zone || !targets.length) return;
    targets.forEach(({ key, cell }) => {
      cell.zoneIds = [...new Set([...(cell.zoneIds || []).map(String), String(zone.id)])];
      mirrorLinkedFreeformSeatsFromGrid(key);
    });
    renderAll();
    setLiveStatusMessage(`Assigned ${zone.name} to ${targets.length} seat${targets.length === 1 ? '' : 's'}.`);
    refreshSeatEditModal();
  });
  el('seatEditClearZonesBtn').addEventListener('click', () => {
    if (eyeModeBlocksGroupEditing() || eyeModeBlocksSeatEditing()) return blockEyeModeAction('group');
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const targets = editableSeatEditTargets();
    if (!targets.length) return;
    targets.forEach(({ key, cell }) => {
      cell.zoneIds = [];
      mirrorLinkedFreeformSeatsFromGrid(key);
    });
    renderAll();
    setLiveStatusMessage(`Cleared zone assignments from ${targets.length} seat${targets.length === 1 ? '' : 's'}.`);
    refreshSeatEditModal();
  });
  el('seatEditApplyTypeBtn').addEventListener('click', () => {
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    if (activeSeatEditIsBatch()) { setLiveStatusMessage('Cell type is an individual-seat action in this editor. Use the Room Design selection tools for batch type changes.'); return; }
    if (activeSeatEditLocked()) return blockLockedSeatEditAction();
    const key = uiState.activeSeatEditCellKey;
    const nextType = el('seatEditTypeSelect').value;
    const obj = activeSeatEditFreeformObject();
    if (obj) {
      setFreeformObjectType(obj.id, nextType);
      refreshSeatEditModal();
      return;
    }
    if (!key) return;
    setCellType(key, nextType);
    mirrorLinkedFreeformSeatsFromGrid(key);
    refreshSeatEditModal();
  });

  el('printBtn')?.addEventListener('click', openPrintOptionsModal);
  el('closePrintOptionsBtn')?.addEventListener('click', closePrintOptionsModal);
  el('cancelPrintOptionsBtn')?.addEventListener('click', closePrintOptionsModal);
  el('openPrintPreviewBtn')?.addEventListener('click', startPrintPreviewFromOptions);
  el('printDownloadPdfBtn')?.addEventListener('click', exportChartPdf);
  el('printDownloadSvgBtn')?.addEventListener('click', exportChartSvg);
  el('printOptionsModal')?.addEventListener('click', event => {
    if (event.target.id === 'printOptionsModal') closePrintOptionsModal();
  });
  el('printOptionMode')?.addEventListener('change', event => setPrintOptionDefaultsForMode(event.target.value));

  const exitPrintPreviewBtn = el('exitPrintPreviewBtn');
  if (exitPrintPreviewBtn) exitPrintPreviewBtn.addEventListener('click', closePrintPreview);

  window.addEventListener('afterprint', closePrintPreview);
  installHistoryCapture();
  installAutoLockActivityTracking();
  updateUndoRedoButtons();
}


