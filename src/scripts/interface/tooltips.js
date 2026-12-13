const CONTROL_TOOLTIPS = {
  toggleHeaderBtn: 'Collapse or expand the title/header area to give the room grid more vertical space.',
  toggleLeftPanelBtn: 'Collapse or expand the Students, Groups & Zones panel to give the room grid more horizontal space.',
  studentsSideTabBtn: 'Show the student tools: add students, import CSV, and view the student list.',
  groupsSideTabBtn: 'Show group and seating-rule tools: create rules, choose students, and review existing rules.',
  toggleRightPanelBtn: 'Collapse or expand the Chart Status panel to give the room grid more horizontal space.',
  guidedLearningBtn: 'Open Quick Start and focused lessons for Freeform, room design, seating, rules, saving, printing, and Google tools.',
  helpGuideBtn: 'Open the searchable help guide with explanations, tips, examples, security guidance, and troubleshooting for the whole application.',
  settingsBtn: 'Open Settings for page defaults, Presentation Mode, security PINs, encryption, recommended saving workflow, custom room objects, sample data, About, and the Change Log.',
  visibilityModeBtn: 'Enter or exit Presentation mode. Presentation switches to Review, hides editing/navigation controls, and protects hidden data. Exiting requires the Presentation PIN, Lock PIN, or current encryption key.',
  presentationExitBtn: 'Exit Presentation Mode and restore the normal workflow. A Presentation PIN, Lock PIN, or encryption key may be required.',
  seatEditZoneSelect: 'Choose a zone to assign to this seat or all selected seats.',
  seatEditAddZoneBtn: 'Assign the selected zone to this seat or all selected seats.',
  seatEditClearZonesBtn: 'Remove all zone assignments from this seat or all selected seats.',
  pageLockBtn: 'Lock the page with a PIN/password. If no lock PIN/password exists yet, you will be asked to create one before the screen locks.',
  saveLoadMenuBtn: 'Open the Save menu for Save Now, Load Save File, and More Save Options.',
  snapshotQuickBtn: 'Take a snapshot of the current class and open the snapshot list so snapshots can be restored later.',
  openRoomTemplatesBtn: 'Open room templates to save the current room layout or apply a saved layout template.',
  printBtn: 'Open print options for print-as-seen, clean names-only, substitute print, student detail fields, and note categories.',
  openPrintPreviewBtn: 'Open the printable page using the selected print options. Use Ctrl+P/Cmd+P or your browser menu to send it to a printer.',
  settingsSampleBtn: 'Load sample students, groups, anchors, and a room layout into the current class so you can test the tool quickly.',
  settingsOpenSaveSetupBtn: 'Open the Save & Backup Options panel for downloads, selected-data exports, and restore/upload tools.',
  settingsForgetLinkedFileBtn: 'Forget the linked file permission without deleting the actual file.',
  settingsGoogleDriveConnectBtn: 'Connect Google Drive with the built-in app OAuth Client ID so encrypted saves can be stored in the user\'s Drive.',
  settingsGoogleDriveSaveBtn: 'Upload the encrypted full-app save to Google Drive.',
  settingsGoogleDriveLoadBtn: 'Download the encrypted full-app save from Google Drive and open restore options.',
  settingsGoogleDriveForgetBtn: 'Forget this page\'s Google Drive token and file/folder link without deleting Drive files.',
  classSelect: 'Switch between classes. Each class has its own students, groups, layout, seats, locks, anchors, and placements.',
  newClassBtn: 'Create a new empty class with its own independent roster, groups, layout, anchors, locks, and seating chart.',
  renameClassBtn: 'Rename the current class without changing its students, groups, layout, or seating chart.',
  duplicateClassBtn: 'Copy the current class, including students, groups, grid, custom objects, seats, anchors, locks, and placements.',
  deleteClassBtn: 'Delete the current class and everything inside it. At least one class must remain.',
  addStudentBtn: 'Add the student using the first name, last name, nickname, grade, and ID fields above.',
  clearStudentsBtn: 'Remove every student, clear their group memberships, and clear all seat assignments.',
  addGroupBtn: 'Create a group/rule using the selected rule type, priority, and checked students.',
  clearGroupsBtn: 'Remove all groups and all group anchors from the seating chart.',
  generateBtn: 'Generate a seating chart using group rules while keeping locked seats in place. In Freeform mode, this fills the existing freeform seats and mirrors the result to the grid.',
  randomizeAllBtn: 'Clear unlocked assignments, keep locked seats fixed, compare many randomized charts against the rules, and keep the strongest match. In Freeform mode, this fills existing freeform seats only.',
  clearAssignmentsBtn: 'Clear all seat assignments, including locked seats. Groups, anchors, and layout objects stay in place.',
  clearAnchorsBtn: 'Remove all group anchors from seats without deleting the groups themselves.',
  toggleLayoutToolsBtn: 'Show or hide the full Layout Tools section for rows, columns, click tools, and multi-cell selection.',
  layoutNamesOnlyBtn: 'Toggle the Room Layout into a names-only view that hides group color bars and reservation dots while editing.',
  hideUnassignedTitlesBtn: 'Hide or show the Drop student here and Unassigned titles on empty seats without removing the seats.',
  buildGridBtn: 'Apply the row and column numbers and resize the grid while keeping existing cells that still fit.',
  makeAllSeatsBtn: 'Turn every grid cell into an assignable student seat.',
  emptyGridBtn: 'Turn every grid cell into empty space and clear all assignments and anchors.',
  analyzeBtn: 'Refresh the rule report and show likely group conflicts in the current chart.',
  closeAboutBtn: 'Close the About window.',
  aboutChangeLogBtn: 'Open the Change Log showing each revision and what changed.',
  settingsChangeLogBtn: 'Open the Change Log showing each revision and what changed.',
  aboutLicenseBtn: 'Open the embedded app license and copyright notice.',
  settingsLicenseBtn: 'Open the embedded app license and copyright notice.',
  closeChangeLogBtn: 'Close the Change Log window.',
  closeLicenseBtn: 'Close the License window.',
  firstName: 'Enter the student first name used on student cards and seat labels.',
  lastName: 'Enter the student last name used on student cards and seat labels.',
  nickName: 'Enter an optional nickname. If present, this is the name shown on seats and student cards.',
  grade: 'Enter an optional grade level for reference and filtering later.',
  studentId: 'Enter a unique student ID. If left blank, the tool creates a temporary local ID.',
  csvFile: 'Import students from a CSV file with headers such as firstName,lastName,grade,id.',
  groupName: 'Name this group/rule so staff can understand the seating need.',
  groupType: 'Choose whether this group tries to seat students together, keep them apart, or place them near anchored seats.',
  groupPriority: 'Choose how strongly the generator should try to honor this group compared with other rules.',
  groupColor: 'Choose the color used for this group. Seats show color bars for student memberships and for seats reserved by this group.',
  rowsInput: 'Set the number of grid rows in the room layout. The grid updates after a short pause or with Build/Resize Grid.',
  colsInput: 'Set the number of grid columns in the room layout. The grid updates after a short pause or with Build/Resize Grid.',
  layoutTool: 'Choose what a normal left-click places on grid cells: seat, blocked, wall, walkway, teacher desk, table, door, window, projector, board, carpet, ADA space, custom objects, or empty.',
  selectCellsBtn: 'Turn multi-cell selection mode on or off. When on, drag or click grid cells to select several cells, then right-click a selected cell to apply one object to all selected cells. You can also hold Shift to add a range.',
  clearCellSelectionBtn: 'Clear the current multi-cell selection without changing any seats or room objects.',
  selectedCellCount: 'Shows how many grid cells are currently selected for a batch right-click action.',
  designModeBtn: 'Toggle Design Mode. Design Mode shrinks cells to layout-planning size and shows only the cell type or defined room object while keeping click, right-click, shift-select, and drag selection tools active.',
  designSizeSlider: 'Resize cells while Design Mode is on. This only affects the layout-design view; turning Design Mode off restores normal seat sizing.',
  settingHideHints: 'Hide all text hints throughout the app without deleting them from the file.',
  settingHideObjectTypeLabels: 'Hide the small Seat and room-object type indicators while keeping student names and custom seat labels visible.',
  settingGoogleAnalyticsEnabled: 'Allow or disable anonymous Google Analytics page measurement on this browser. This preference is not saved inside classroom files.',
  settingAutoSaveMinutes: 'Set how many minutes to wait before auto-saving changes to the chosen save file. Use 0 to turn auto-save off.',
  resetDismissedHintsBtn: 'Show hints again after they have been closed with the X button.',
  settingsCustomObjectName: 'Type a custom room object name to add to the Click Tool and right-click menu.',
  settingsAddCustomObjectBtn: 'Add the typed custom object to the Click Tool and right-click menu. It will save with this chart.',
  settingsSaveLockPinBtn: 'Save or replace the Lock/Unlock PIN/password. It is stored as a salted hash, not plain text.',
  settingsSaveVisibilityPinBtn: 'Save or replace the Presentation Mode exit PIN/password. It is stored as a salted hash, not plain text.',
  toggleAddStudentBtn: 'Expand or collapse the Add Student panel. When collapsed, the roster uses the reclaimed space. It opens automatically when there are no students.',
  closeClassNameBtn: 'Close the class name window without saving.',
  saveClassNameBtn: 'Create or rename the class using the entered class name.',
  cancelClassNameBtn: 'Close the class name window without saving.',
  closeSettingsBtn: 'Close the Settings window.',
  closeStudentEditBtn: 'Close the student edit window without saving changes.',
  saveStudentEditBtn: 'Save changes to this student and update any group memberships or seat assignments if the ID changed.',
  cancelStudentEditBtn: 'Close the student edit window without saving changes.',
  closeSeatEditBtn: 'Close the seat edit window.',
  seatEditAssignStudentBtn: 'Assign the selected student to this cell. If the cell is not a seat, it becomes a seat first.',
  seatEditClearStudentBtn: 'Remove the current student from this seat and unlock the seat.',
  seatEditLockBtn: 'Lock or unlock the current seat. In Freeform mode, locked seats cannot be moved, reassigned, converted, or retagged until unlocked.',
  seatEditAddGroupBtn: 'Reserve this seat for the selected group. More than one group can reserve the same seat.',
  seatEditClearGroupsBtn: 'Remove all group reservations from this seat.',
  seatEditApplyTypeBtn: 'Change this cell to the selected room object or seat type.',
  undoBtn: 'Undo the last seating, roster, group, or layout change.',
  redoBtn: 'Redo the last undone change.',
  saveSnapshotBtn: 'Save a named restore point for the current class.',
  saveRoomTemplateBtn: 'Save the current room layout as a reusable room template without student assignments.',
  saveZoneFromSelectionBtn: 'Create a named seat zone from the currently selected grid cells.',
  applyZoneToSelectionBtn: 'Apply the selected seat zone to the selected grid cells.',
  clearZonesFromSelectionBtn: 'Remove zone labels from selected grid cells.',
  saveChartDetailsBtn: 'Save chart title, date, period, room, and teacher information for print/export.',
  clearLocalDataBtn: 'Clear local saves, saved PIN hashes, dismissed hints, saved snapshot data, and session lock data from this browser.',
  factoryResetEverythingBtn: 'Factory reset the app from scratch by clearing Classroom Seating Planner browser storage, settings, classes, templates, snapshots, and saved file permission metadata. Cookies and data owned by other applications on the same origin are not touched.',
  localSaveBannerInfoBtn: 'Open Save & Backup Options to choose a linked save file or download a durable backup copy.',
  importMappedCsvBtn: 'Import students using the selected CSV column mapping.',
  mobileActionPlaceBtn: 'Open Seat Students with the chart visible so the selected item can be placed.',
  mobileActionEditBtn: 'Edit the selected mobile student.',
  mobileActionGroupBtn: 'Open group membership options for the selected mobile student.',
  mobileActionCancelBtn: 'Cancel the selected mobile item.',
  closeHelpGuideBtn: 'Close the searchable Help Guide.',
  helpGuideSearch: 'Search the Help Guide by feature, setting, button name, or problem.',
  helpGuideOpenSettingsBtn: 'Close the Help Guide and open Settings.',
  helpGuideOpenPrintBtn: 'Close the Help Guide and open Print Options.',
};

const CELL_TYPE_TOOLTIPS = {
  seat: 'Make this cell an assignable student seat. Students and groups can be dropped here.',
  blocked: 'Block this cell from seating. Any current student or group anchor is removed.',
  teacher: 'Mark this cell as a teacher desk. It is a layout object and cannot receive students.',
  table: 'Mark this cell as a table or furniture. It is a layout object and cannot receive students.',
  door: 'Mark this cell as a door. It is a layout object and cannot receive students.',
  wall: 'Mark this cell as a wall. It blocks assignments and helps represent the real room.',
  walkway: 'Mark this cell as a walkway. It blocks assignments while showing a walking path.',
  window: 'Mark this cell as a window area. It is a layout object and cannot receive students.',
  projector: 'Mark this cell as a projector area. It is a layout object and cannot receive students.',
  board: 'Mark this cell as a board or whiteboard area. It is a layout object and cannot receive students.',
  carpet: 'Mark this cell as carpet or floor group space. It is a layout object and cannot receive students.',
  ada: 'Mark this cell as ADA/accessibility space. It is reserved layout space and cannot receive students.',
  empty: 'Make this cell empty space. It is not counted as a usable student seat.'
};

function setTooltip(element, text) {
  if (!element || !text) return;
  element.title = text;
  if (!element.getAttribute('aria-label') && element.tagName === 'BUTTON') {
    element.setAttribute('aria-label', text);
  }
}

function applyTooltips(root = document) {
  Object.entries(CONTROL_TOOLTIPS).forEach(([id, text]) => setTooltip(el(id), text));

  root.querySelectorAll('[data-delete-student]').forEach(button => setTooltip(button, 'Delete this student from the roster, remove them from groups, and clear their seat assignment.'));
  root.querySelectorAll('[data-delete-group]').forEach(button => setTooltip(button, 'Delete this group/rule and remove any anchors it placed on the grid.'));
  root.querySelectorAll('[data-remove-group-member]').forEach(button => setTooltip(button, 'Remove this student from this group only. The student stays in the class and keeps any seat assignment.'));
  root.querySelectorAll('[data-clear-seat]').forEach(button => setTooltip(button, 'Clear the student from this seat and remove the lock from this seat.'));
  root.querySelectorAll('[data-toggle-seat-lock]').forEach(button => {
    const cell = state.cells[button.dataset.toggleSeatLock];
    setTooltip(button, cell?.manual ? 'Unlock this assigned student so Generate and Randomize may move them again.' : 'Lock this assigned student to this exact seat so Generate and Randomize will not move them.');
  });
  root.querySelectorAll('[data-toggle-student-lock]').forEach(button => {
    const cell = assignedSeatForStudent(button.dataset.toggleStudentLock);
    setTooltip(button, cell?.manual ? 'Unlock this student so Generate and Randomize may move them again.' : 'Lock this student to their current seat so Generate and Randomize will not move them.');
  });
  root.querySelectorAll('[data-clear-student-assignment]').forEach(button => setTooltip(button, 'Unassign this student from their current seat and remove any seat lock.'));
  root.querySelectorAll('[data-block-seat]').forEach(button => setTooltip(button, 'Turn this seat into a blocked cell. The current assignment and any anchors on this cell are removed.'));
  root.querySelectorAll('[data-make-seat]').forEach(button => setTooltip(button, 'Turn this blocked cell back into a usable student seat.'));
  root.querySelectorAll('[data-clear-anchor-seat]').forEach(button => setTooltip(button, 'Remove all group anchors from this seat. Student assignment stays unless you clear it separately.'));
  root.querySelectorAll('[data-menu-cell-type]').forEach(button => setTooltip(button, CELL_TYPE_TOOLTIPS[button.dataset.menuCellType] || `Mark this cell as ${objectLabel(button.dataset.menuCellType)}. Custom objects block student assignments.`));
  root.querySelectorAll('[data-add-custom-object-from-menu]').forEach(button => setTooltip(button, 'Add a new custom room object to this right-click menu and the Click Tool list.'));
  root.querySelectorAll('[data-clear-cell-selection-from-menu]').forEach(button => setTooltip(button, 'Clear the current selected cells without changing the room layout.'));
  root.querySelectorAll('[data-wizard-action="apply-grid"]').forEach(button => setTooltip(button, 'Apply the wizard row and column numbers to resize the room grid.'));
  root.querySelectorAll('[data-wizard-action="close-to-layout"]').forEach(button => setTooltip(button, 'Close the wizard so you can right-click or click grid cells to edit the room layout.'));
  root.querySelectorAll('[data-wizard-action="generate"]').forEach(button => setTooltip(button, 'Generate a seating chart from the wizard while keeping locked seats fixed.'));
  root.querySelectorAll('[data-wizard-action="randomize"]').forEach(button => setTooltip(button, 'Randomize from the wizard while keeping locked seats fixed and respecting group rules as much as possible.'));
  root.querySelectorAll('[data-save-menu-action="drive-share-manager"]').forEach(button => setTooltip(button, 'Open the Google Drive sharing manager to add, review, change, or remove Viewer and Editor access for the active Drive save.'));

  root.querySelectorAll('button').forEach(button => {
    if (!button.title) {
      const label = button.textContent.trim() || 'Button';
      setTooltip(button, `${label}: run this control.`);
    }
  });
}


