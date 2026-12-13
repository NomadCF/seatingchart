function setSideTab(tabName) {
  const tab = ['students','groups','zones'].includes(tabName) ? tabName : 'students';
  uiState.activeSideTab = tab;
  document.querySelectorAll('[data-side-tab]').forEach(button => {
    const isActive = button.dataset.sideTab === tab;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
  document.querySelectorAll('[data-side-tab-panel]').forEach(panel => {
    panel.classList.toggle('active', panel.dataset.sideTabPanel === tab);
  });
}

function renderAll() {
  upgradeLegacyRoom();
  if (state.layoutMode === 'freeform') restoreFreeformGeometryFromCache({ seedIfEmpty: true });
  const freeformRenderSnapshot = state.layoutMode === 'freeform' ? captureFreeformObjectStateSnapshot() : null;
  cleanupInvalidAssignmentsAndAnchors();
  if (freeformRenderSnapshot) restoreFreeformObjectStateSnapshot(freeformRenderSnapshot, { includeAssignments: true });
  syncFreeformControlsFromState();
  renderClassManager();
  renderGroupMemberPicker();
  renderStudents();
  renderGroups();
  renderZones();
  if (el('groupManagerModal')?.classList.contains('show')) renderGroupManager();
  setSideTab(uiState.activeSideTab);
  renderCustomObjectMenus();
  renderCustomObjectManager();
  renderZoneControls();
  refreshAddStudentCollapse();
  refreshNamesOnlyToggle();
  applyDesignModeUi();
  applyVisibilityClasses();
  renderGrid();
  renderStatus();
  updateCellSelectionVisuals();
  persistActiveClass();
  applyTooltips();
  queueEnhanceHints();
  scheduleLinkedAutoSave('render');
  updateSaveHealthPanel();
  ModernizationSuite.enhanceRenderedWorkspace();
  ClassroomWorkflowV53?.enhanceRenderedWorkspace?.();
  window.Classroom?.refresh();
  ClassroomState.refresh();
}


function renderTargeted(targets = ['all'], options = {}) {
  const requested = new Set(Array.isArray(targets) ? targets : [targets]);
  if (requested.has('all')) { renderAll(); return; }
  cleanupInvalidAssignmentsAndAnchors();
  if (requested.has('class-manager')) renderClassManager();
  if (requested.has('roster')) { renderGroupMemberPicker(); renderStudents(); refreshAddStudentCollapse(); }
  if (requested.has('rules')) { renderGroups(); renderZones(); if (el('groupManagerModal')?.classList.contains('show')) renderGroupManager(); renderZoneControls(); }
  if (requested.has('room')) { syncFreeformControlsFromState(); renderCustomObjectMenus(); renderCustomObjectManager(); applyDesignModeUi(); renderGrid(); updateCellSelectionVisuals(); }
  if (requested.has('status')) renderStatus();
  if (requested.has('settings')) { updatePageSettingsForm(); applyVisibilityClasses(); }
  if (requested.has('saving')) updateSaveHealthPanel();
  setSideTab(uiState.activeSideTab);
  persistActiveClass();
  applyTooltips();
  queueEnhanceHints();
  if (options.autosave !== false) scheduleLinkedAutoSave(options.reason || 'targeted-render');
  ModernizationSuite.enhanceRenderedWorkspace();
  ClassroomWorkflowV53?.enhanceRenderedWorkspace?.();
  window.Classroom?.refresh();
}




