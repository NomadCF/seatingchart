function mobilePanelsForWorkflow(workflow = document.body.dataset.workflow || 'setup') {
  if (uiState.visibilityMode) return ['layout'];
  if (workflow === 'seating') return ['layout', 'people'];
  if (workflow === 'review') return ['layout', 'status'];
  return [];
}

function syncMobilePanelNavigation(preferredPanel = uiState.mobileActivePanel || 'layout') {
  const mobile = isMobileViewport();
  const allowedPanels = mobile ? mobilePanelsForWorkflow() : [];
  const panel = allowedPanels.includes(preferredPanel) ? preferredPanel : (allowedPanels[0] || 'layout');
  const switcherVisible = mobile && allowedPanels.length > 1;
  uiState.mobileActivePanel = panel;
  document.body.classList.toggle('mobile-view-layout', mobile && panel === 'layout');
  document.body.classList.toggle('mobile-view-people', mobile && panel === 'people');
  document.body.classList.toggle('mobile-view-status', mobile && panel === 'status');
  document.body.classList.toggle('mobile-panel-switcher-active', switcherVisible);
  const nav = el('mobilePanelNav');
  if (nav) nav.hidden = !switcherVisible;
  document.querySelectorAll('[data-mobile-panel]').forEach(button => {
    const available = allowedPanels.includes(button.dataset.mobilePanel);
    const active = available && button.dataset.mobilePanel === panel;
    button.hidden = !available;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
    button.tabIndex = available ? 0 : -1;
  });
  return panel;
}

function setMobilePanel(panelName = 'layout') {
  const validPanels = new Set(['layout', 'people', 'status']);
  const requestedPanel = validPanels.has(panelName) ? panelName : 'layout';
  const panel = syncMobilePanelNavigation(requestedPanel);
  if (typeof updateMobileCarryUi === 'function') updateMobileCarryUi();
  syncMobileRoomPanUi();
  return panel;
}

function isMobileViewport() {
  return window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
}

function refreshLayoutToolsToggle() {
  const button = el('toggleLayoutToolsBtn');
  if (!button) return;
  const collapsed = document.body.classList.contains('layout-tools-collapsed');
  button.textContent = collapsed ? '▾' : '▴';
  button.dataset.mobileLabel = collapsed ? 'Layout tools' : 'Hide tools';
  button.setAttribute('aria-label', collapsed ? 'Expand layout tools' : 'Collapse layout tools');
  button.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

function applyMobileLayoutToolsPreference(workflow = document.body.dataset.workflow || '') {
  if (!isMobileViewport() || workflow !== 'room') return;
  const stored = safeStorageGet('sessionStorage', 'seatingPlannerMobileLayoutTools');
  const collapsed = stored === 'expanded' ? false : true;
  document.body.classList.toggle('layout-tools-collapsed', collapsed);
  refreshLayoutToolsToggle();
}

function refreshNamesOnlyToggle() {
  document.body.classList.toggle('names-only-layout', !!uiState.namesOnlyLayout);
  const button = el('layoutNamesOnlyBtn');
  if (button) {
    button.setAttribute('aria-pressed', uiState.namesOnlyLayout ? 'true' : 'false');
    button.textContent = uiState.namesOnlyLayout ? 'Names Only: On' : 'Names Only';
  }
}

function refreshUnassignedSeatTitlesToggle() {
  const hidden = !!pageSettings().hideUnassignedSeatTitles;
  document.body.classList.toggle('hide-unassigned-seat-titles', hidden);
  const button = el('hideUnassignedTitlesBtn');
  if (!button) return;
  button.setAttribute('aria-pressed', hidden ? 'true' : 'false');
  button.textContent = hidden ? 'Show Empty Titles' : 'Hide Empty Titles';
  button.title = hidden
    ? 'Show the Drop student here and Unassigned titles on empty seats.'
    : 'Hide the Drop student here and Unassigned titles on empty seats while keeping the seats usable.';
}

function refreshHeaderToggle() {
  const button = el('toggleHeaderBtn');
  if (!button) return;
  const collapsed = document.body.classList.contains('header-collapsed');
  button.textContent = collapsed ? '▾' : '▴';
  button.setAttribute('aria-label', collapsed ? 'Expand header' : 'Collapse header');
  button.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

function refreshPanelToggleButtons() {
  const left = document.body.classList.contains('left-collapsed');
  const leftBtn = el('toggleLeftPanelBtn');
  if (leftBtn) {
    leftBtn.textContent = left ? '▸' : '◂';
    leftBtn.setAttribute('aria-label', left ? 'Expand Students, Groups & Zones panel' : 'Collapse Students, Groups & Zones panel');
    leftBtn.setAttribute('aria-expanded', left ? 'false' : 'true');
  }
  const right = document.body.classList.contains('right-collapsed');
  const rightBtn = el('toggleRightPanelBtn');
  if (rightBtn) {
    rightBtn.textContent = right ? '◂' : '▸';
    rightBtn.setAttribute('aria-label', right ? 'Expand Chart Status panel' : 'Collapse Chart Status panel');
    rightBtn.setAttribute('aria-expanded', right ? 'false' : 'true');
  }
}

function setCsvCollapsed(collapsed) {
  const body = el('csvImportBody');
  const btn = el('toggleCsvImportBtn');
  if (!body || !btn) return;
  body.classList.toggle('collapsed', !!collapsed);
  btn.textContent = collapsed ? '▾' : '▴';
  btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

function ensureAddStudentCollapseUi() {
  const panel = el('studentsSideTabPanel');
  if (!panel || panel.dataset.addStudentWrapped === 'true') return;
  const sections = Array.from(panel.querySelectorAll(':scope > section.section'));
  const section = sections.find(item => item.querySelector('h3')?.textContent?.trim() === 'Add Student');
  if (!section) return;
  panel.dataset.addStudentWrapped = 'true';
  const heading = section.querySelector('h3');
  const header = document.createElement('div');
  header.className = 'section-header-row';
  const title = document.createElement('h3');
  title.textContent = 'Add Student';
  const button = document.createElement('button');
  button.id = 'toggleAddStudentBtn';
  button.className = 'tiny secondary icon-button no-print';
  button.type = 'button';
  button.title = 'Expand or collapse the Add Student panel.';
  button.setAttribute('aria-expanded', 'false');
  header.append(title, button);
  const body = document.createElement('div');
  body.id = 'addStudentBody';
  body.className = 'add-student-body';
  heading.replaceWith(header);
  while (header.nextSibling) body.appendChild(header.nextSibling);
  section.appendChild(body);
  button.addEventListener('click', () => {
    uiState.addStudentCollapsed = !body.classList.contains('collapsed');
    refreshAddStudentCollapse();
  });
}

function refreshAddStudentCollapse() {
  ensureAddStudentCollapseUi();
  const body = el('addStudentBody');
  const btn = el('toggleAddStudentBtn');
  if (!body || !btn) return;
  if (!state.students.length && !isMobileViewport()) uiState.addStudentCollapsed = false;
  if (typeof uiState.addStudentCollapsed !== 'boolean') uiState.addStudentCollapsed = !!pageSettings().addStudentCollapsed;
  const collapsed = !!uiState.addStudentCollapsed && (state.students.length > 0 || isMobileViewport());
  body.classList.toggle('collapsed', collapsed);
  const section = body.closest('.class-setup-student-form-card');
  const workspace = body.closest('.class-setup-students-main');
  section?.classList.toggle('add-student-panel-collapsed', collapsed);
  workspace?.classList.toggle('add-student-panel-collapsed', collapsed);
  btn.textContent = collapsed ? '▸' : '◂';
  btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  btn.setAttribute('aria-label', collapsed ? 'Expand Add Student panel' : 'Collapse Add Student panel');
  btn.title = collapsed ? 'Expand the Add Student panel.' : 'Collapse the Add Student panel to give the roster more room.';
}

function applyPageLoadDefaults(cfg) {
  uiState.namesOnlyLayout = !!cfg.defaultNamesOnly;
  uiState.designCellSize = clampNumber(cfg.designCellSize, 20, 72);
  uiState.addStudentCollapsed = !!cfg.addStudentCollapsed;

  const productWorkspace = document.body.classList.contains('product-v4');
  if (productWorkspace) {
     
     
    document.body.classList.remove('header-collapsed', 'left-collapsed', 'right-collapsed');
    WorkspaceLayoutV41.applyPageLoadDefaults(cfg);
  } else {
    document.body.classList.toggle('header-collapsed', !!cfg.headerCollapsed);
    document.body.classList.toggle('left-collapsed', !!cfg.leftCollapsed);
    document.body.classList.toggle('right-collapsed', !!cfg.rightCollapsed);
  }

  document.body.classList.toggle('layout-tools-collapsed', !!cfg.layoutToolsCollapsed);
  refreshHeaderToggle();
  refreshPanelToggleButtons();
  refreshLayoutToolsToggle();
  refreshNamesOnlyToggle();
  setCsvCollapsed(!!cfg.csvCollapsed);
  applyDesignModeUi();
  refreshAddStudentCollapse();
  setSideTab(uiState.activeSideTab);
}

function applyPageSettings(settings = pageSettings(), options = {}) {
  uiState.pageSettings = mergePageSettings(settings);
  const cfg = pageSettings();
  document.body.dataset.theme = cfg.theme || 'default';
  document.body.classList.toggle('hide-all-hints', !!cfg.hideHints);
  document.body.classList.toggle('hide-object-type-labels', !!cfg.hideObjectTypeLabels);
  document.body.classList.toggle('freeform-clean-view', !!cfg.freeformCleanView);
  document.body.style.setProperty('--seat-text-scale', String(seatTextScale()));
  refreshUnassignedSeatTitlesToggle();
  syncSeatDisplayControls();
  if (options.applyLoadDefaults === true) applyPageLoadDefaults(cfg);
  queueEnhanceHints();
  applyVisibilityClasses();
  resetAutoLockTimer();
  syncSameTabReloadKeyForSettings(cfg);
  if (!options.skipRender && el('seatGrid')) renderGrid();
}

function applyMobileFirstLoadCollapseDefaults() {
  if (document.body.classList.contains('product-v4')) {
    document.body.classList.remove('header-collapsed', 'left-collapsed', 'right-collapsed');
  } else {
    document.body.classList.add('header-collapsed', 'left-collapsed', 'right-collapsed');
  }
  document.body.classList.add('layout-tools-collapsed');
  uiState.addStudentCollapsed = true;
  setCsvCollapsed(true);
  refreshHeaderToggle();
  refreshPanelToggleButtons();
  refreshLayoutToolsToggle();
  refreshAddStudentCollapse();
}

function keepMobileWorkspaceUsable() {
  if (isMobileViewport()) {
    setMobilePanel(uiState.mobileActivePanel || 'layout');
    if (!document.body.classList.contains('mobile-tools-initialized')) {
      document.body.classList.add('mobile-tools-initialized');
    }
    if (uiState.appReady && !document.body.classList.contains('mobile-first-load-collapsed')) {
      document.body.classList.add('mobile-first-load-collapsed');
      applyMobileFirstLoadCollapseDefaults();
    }
  } else {
    syncMobilePanelNavigation('layout');
    setMobileRoomPanActive(false);
  }
  syncMobileRoomPanUi();
  ClassSetupWorkspaceV54?.syncResponsiveCollapsibles?.();
}


