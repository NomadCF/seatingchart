  const LESSONS = Object.freeze([
    {
      id: 'quick-start',
      category: 'Start here',
      title: 'Quick Start',
      summary: 'Understand the complete planning workflow in eight focused steps.',
      duration: '4–6 minutes',
      difficulty: 'Beginner',
      practiceSupported: false,
      steps: [
        simpleStep('class', 'Choose the class', 'Each class keeps its own roster, room, rules, notes, seating plans, and snapshots.', 'Choose or create the class you want to work on.', '.v4-class-dock', { workflow: 'setup', check: CHECKS.always }),
        simpleStep('roster', 'Add or import the roster', 'Class Setup keeps manual entry, Google Classroom, SIS/OneRoster CSV, and mapped CSV import in one place.', 'Open Import Roster or Students depending on how your roster arrives.', '#classSetupImportMain', { fallback: '#classSetupImportTab', workflow: 'setup', classSetupSection: 'import', check: CHECKS.always }),
        simpleStep('rules', 'Add only meaningful rules', 'Groups, relationship rules, individual needs, and zones guide the generator without replacing teacher judgment.', 'Configure only the requirements that matter for this class.', '#classSetupRulesPanel .class-setup-section-heading', { fallback: '#classSetupRulesTab', workflow: 'setup', classSetupSection: 'rules', check: CHECKS.always }),
        simpleStep('room', 'Build the real room', 'Choose Standard Grid for rows and columns or Freeform for precise physical placement and irregular layouts.', 'Select the room model and create all usable seats.', '#layoutModeSelect', { workflow: 'room', expandLayoutTools: true, check: CHECKS.always }),
        simpleStep('seat', 'Seat students', 'Place important students manually, lock required placements, randomize quickly, or generate rule-aware candidates.', 'Open Seat Students and choose the method that fits the task.', '#generateBtn', { workflow: 'seating', panel: 'left', check: CHECKS.always }),
        simpleStep('review', 'Review before accepting', 'Placement totals, rule results, conflicts, and analysis explain whether the chart is usable.', 'Review required conflicts first and decide which preferences matter.', '#analyzeBtn', { workflow: 'review', panel: 'right', check: CHECKS.always }),
        simpleStep('save', 'Save and create restore points', 'Browser autosave is convenient; linked files, Drive saves, downloads, named plans, and snapshots protect important work.', 'Take a snapshot before large changes and keep a durable backup.', '#snapshotQuickBtn', { workflow: 'share', check: CHECKS.always }),
        simpleStep('share', 'Print or share the right amount', 'Print options and read-only packages let you include only the names, notes, and room details each audience needs.', 'Use Print or Safe Sharing instead of sending the editable master save.', '#printBtn', { workflow: 'share', check: CHECKS.always })
      ]
    },
    {
      id: 'class-roster',
      category: 'Class setup',
      title: 'Create a Class and Import a Roster',
      summary: 'Learn manual entry, Google Classroom, SIS/OneRoster CSV, mapped CSV, notes, and reconciliation.',
      duration: '8–12 minutes',
      difficulty: 'Beginner',
      practiceSupported: true,
      steps: [
        simpleStep('import-options', 'Choose the right roster method', 'Google Classroom and SIS imports recognize known fields automatically. Mapped CSV works with arbitrary spreadsheets.', 'Review the import choices before adding records.', '#classSetupImportMain', { workflow: 'setup', classSetupSection: 'import', check: CHECKS.rosterImportViewed, requiredInPractice: false }),
        simpleStep('manual-add', 'Add one student manually', 'Manual entry is useful for a small class, a late enrollee, or a correction after import.', 'Enter a first and last name, then choose Add Student.', '#addStudentBtn', { workflow: 'setup', classSetupSection: 'students', check: CHECKS.studentAdded }),
        simpleStep('edit-record', 'Review a student record', 'The editor holds names, IDs, grade, notes, individual seating needs, and archive status.', 'Open a student for editing, review the fields, and save or close it.', '#studentList', { workflow: 'setup', classSetupSection: 'students', check: CHECKS.studentEditorOpened, requiredInExplain: true }),
        simpleStep('mapped-csv', 'Use mapped CSV for an unusual spreadsheet', 'Mapped CSV lets the user identify which columns contain names, IDs, grade, nickname, and other fields.', 'Open the mapped CSV flow or continue if your district uses Classroom or SIS fields.', '#importMappedCsvBtn', { workflow: 'setup', classSetupSection: 'import', check: CHECKS.mappedCsvOpened, requiredInPractice: false }),
        simpleStep('reconcile', 'Reconcile instead of replacing blindly', 'Roster reconciliation preserves existing notes, requirements, memberships, and seat references for matched students.', 'After choosing a Classroom or SIS roster, the reconciliation window shows matched, new, missing, and duplicate records before anything is applied.', '#classSetupImportMain', { workflow: 'setup', classSetupSection: 'import', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('review', 'Review setup readiness', 'The review page points out missing names, duplicate IDs, or setup choices that may affect seating.', 'Open Review Setup and resolve issues that matter for this class.', '#classSetupReviewPanel', { workflow: 'setup', classSetupSection: 'review', check: CHECKS.reviewOpened })
      ]
    },
    {
      id: 'grid-room',
      category: 'Room design',
      title: 'Design a Standard Grid Room',
      summary: 'Create rows, select cells, mark room objects, build seats, and save a reusable room template.',
      duration: '8–10 minutes',
      difficulty: 'Beginner',
      practiceSupported: true,
      steps: [
        simpleStep('mode', 'Switch to Standard Grid', 'Grid mode is the fastest way to model rows, columns, aisles, and rectangular rooms.', 'Choose Standard Grid from Layout Mode.', '#layoutModeSelect', { workflow: 'room', expandLayoutTools: true, check: CHECKS.gridMode }),
        simpleStep('size', 'Set the room size', 'Rows and columns define the editable grid. Start close to the real room and adjust later.', 'Change Rows or Columns, then apply the grid size.', '#buildGridBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.gridSizeChanged }),
        simpleStep('select', 'Select several cells', 'Multi-select applies one room type, zone, or other change to several cells at once.', 'Turn on Select Cells and select at least two cells.', '#selectCellsBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.cellsSelected }),
        simpleStep('objects', 'Mark room objects and pathways', 'Doors, boards, teacher areas, blocked spaces, and walkways make the digital room match the physical one.', 'Apply a non-seat room object to a selected cell.', '#layoutTool', { workflow: 'room', expandLayoutTools: true, check: CHECKS.gridObjectAdded }),
        simpleStep('seats', 'Create usable seats', 'Only cells marked as seats can receive students.', 'Convert empty cells to seats or use Make All Seats.', '#makeAllSeatsBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.gridSeatsAdded }),
        simpleStep('inspect', 'Inspect the finished room', 'Check that room objects are not counted as seats and that every intended seat is available.', 'Pan through the grid and correct any accidental object types.', '#seatGrid', { workflow: 'room', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('template', 'Save the room as a template', 'Templates let several classes reuse the same physical room without sharing rosters or assignments.', 'Open Room Templates and save the current layout.', '#openRoomTemplatesBtn', { workflow: 'room', check: CHECKS.templateSaved })
      ]
    },
    {
      id: 'freeform-room',
      category: 'Room design',
      title: 'Master Freeform Room Design',
      summary: 'Practice adding, moving, resizing, rotating, aligning, grouping, locking, seating, undoing, and templating.',
      duration: '15–20 minutes',
      difficulty: 'Intermediate',
      practiceSupported: true,
      steps: [
        simpleStep('mode', 'Switch to Freeform Room', 'Freeform uses physical positions instead of fixed rows and columns.', 'Choose Freeform Room from Layout Mode.', '#layoutModeSelect', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformMode }),
        simpleStep('add-seat', 'Add a seat', 'Freeform seats can be placed anywhere on the room canvas.', 'Choose the Seat object type and add one seat.', '#addFreeformObjectBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformSeatAdded }),
        simpleStep('add-object', 'Add a room object', 'Boards, doors, tables, walkways, and teacher areas make the layout understandable and improve location rules.', 'Add one non-seat room object.', '#freeformObjectTool', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformObjectAdded }),
        simpleStep('move', 'Move an object', 'Drag an unlocked object or use the arrow keys after selecting it.', 'Move any Freeform object to a new position.', '#seatGrid', { workflow: 'room', check: CHECKS.freeformMoved }),
        simpleStep('resize', 'Resize an object', 'Resize handles and the object inspector change width and height precisely.', 'Resize the selected seat or room object.', '#freeformObjectInspector', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformResized }),
        simpleStep('rotate', 'Rotate an object', 'Rotation helps model angled tables, boards, doors, and irregular furniture.', 'Click either corner rotation handle for a 15-degree step, drag a handle for free rotation, or enter a precise value in the inspector.', '#rotateFreeformObjectBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformRotated }),
        simpleStep('duplicate', 'Duplicate an object', 'Duplicate is faster than repeatedly rebuilding identical seats or tables.', 'Duplicate the selected object.', '#duplicateFreeformObjectBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformDuplicated }),
        simpleStep('multi-select', 'Select several objects', 'Box Select, marquee selection, Shift-click, and group selection let tools operate on several objects.', 'Select at least two Freeform objects.', '#toggleFreeformMarqueeBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformMultiSelected }),
        simpleStep('arrange', 'Align or distribute the selection', 'Alignment creates clean rows, columns, and evenly spaced pods without hand-tuning every coordinate.', 'Use any Align or Distribute command.', '#freeformMultiSelectionTools', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformArranged }),
        simpleStep('group', 'Group the selection', 'A group lets several objects move together while preserving their relative positions.', 'Group the selected objects.', '#groupFreeformSelectionBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformGrouped }),
        simpleStep('move-group', 'Move the group', 'Grouped objects can be repositioned as one unit.', 'Move the newly created group.', '#seatGrid', { workflow: 'room', check: CHECKS.freeformGroupMoved }),
        simpleStep('ungroup', 'Ungroup the objects', 'Ungrouping returns independent control to every member.', 'Select any group member and choose Ungroup.', '#ungroupFreeformSelectionInlineBtn', { fallback: '#ungroupFreeformBtn', workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformUngrouped }),
        simpleStep('lock', 'Lock an object or group', 'Locking prevents accidental movement, resizing, conversion, or reassignment.', 'Lock one selected object or group.', '#lockFreeformObjectBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.freeformLocked }),
        simpleStep('place-student', 'Place a student into a Freeform seat', 'Freeform seats accept the same roster, locking, notes, zones, and rules as grid seats.', 'Move to Seat Students and assign one student.', '#studentList', { workflow: 'seating', panel: 'left', sideTab: 'students', check: CHECKS.assignmentAdded }),
        simpleStep('undo', 'Undo a change', 'Undo restores room and seating changes without requiring a snapshot.', 'Use Undo once, then Redo if you want the change back.', '#undoBtn', { check: CHECKS.undoUsed }),
        simpleStep('template', 'Save the Freeform room as a template', 'A template preserves room geometry without carrying student assignments.', 'Open Room Templates and save this practice room.', '#openRoomTemplatesBtn', { workflow: 'room', check: CHECKS.templateSaved })
      ]
    },
    {
      id: 'manual-seating',
      category: 'Seat students',
      title: 'Place Students Manually',
      summary: 'Select, place, swap, clear, lock, find, and undo student assignments on desktop or mobile.',
      duration: '8–10 minutes',
      difficulty: 'Beginner',
      practiceSupported: true,
      steps: [
        simpleStep('roster', 'Open the seating roster', 'Seat Students keeps the roster and room visible together.', 'Find an unassigned student in the roster.', '#studentList', { workflow: 'seating', panel: 'left', sideTab: 'students', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('place', 'Place one student', 'Select or drag a student, then choose an open seat.', 'Assign one student to an open seat.', '#studentList', { workflow: 'seating', panel: 'left', check: CHECKS.assignmentAdded }),
        simpleStep('swap', 'Swap two students', 'Placing a student on an occupied seat swaps or replaces according to the selected workflow.', 'Place a second student, then move one onto the other student’s seat.', '#seatGrid', { workflow: 'seating', check: CHECKS.assignmentChanged }),
        simpleStep('lock', 'Lock an important placement', 'Locked placements remain fixed during randomization and candidate generation.', 'Lock one assigned student or seat.', '#seatGrid', { workflow: 'seating', check: CHECKS.assignmentLocked }),
        simpleStep('clear', 'Clear an assignment', 'Clearing removes the student from the seat without deleting the student record.', 'Clear one assigned seat or student assignment.', '#seatGrid', { workflow: 'seating', check: CHECKS.assignmentChanged }),
        simpleStep('mobile', 'Use mobile carry-and-place when needed', 'On a phone, select a student, switch to Room Layout, and tap the destination seat.', 'Review the mobile placement guidance. The same data and locks are used on desktop.', '#mobilePanelNav', { workflow: 'seating', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('undo', 'Recover a mistaken placement', 'Undo and Redo are faster than manually reconstructing a chart after a mistaken swap.', 'Use Undo once.', '#undoBtn', { check: CHECKS.undoUsed })
      ]
    },
    {
      id: 'random-seating',
      category: 'Seat students',
      title: 'Create Random Seating',
      summary: 'Use quick random seating while preserving locks, absences, unusable seats, and deliberate placements.',
      duration: '6–8 minutes',
      difficulty: 'Beginner',
      practiceSupported: true,
      steps: [
        simpleStep('locks', 'Review locked placements', 'Random seating preserves locked or manual assignments and fills only the remaining seats.', 'Lock any placement that must not move, or continue without locks.', '#seatGrid', { workflow: 'seating', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('randomize', 'Randomize and seat everyone', 'Randomize clears unlocked assignments, shuffles eligible students, and fills usable seats.', 'Choose Randomize + Seat Everyone.', '#randomizeAllBtn', { workflow: 'seating', check: CHECKS.randomizationUsed }),
        simpleStep('review', 'Review the result', 'Random does not mean rule-aware perfection. Check locks, absences, open seats, and obvious conflicts.', 'Open Review or Analyze the chart.', '#analyzeBtn', { workflow: 'review', panel: 'right', check: CHECKS.analysisUsed }),
        simpleStep('undo', 'Undo the random chart', 'Undo restores the previous assignment state immediately.', 'Use Undo to return to the previous chart.', '#undoBtn', { check: CHECKS.undoUsed }),
        simpleStep('again', 'Create a different random chart', 'A second randomization should produce a different arrangement while preserving the same fixed placements.', 'Return to Seat Students and randomize again.', '#randomizeAllBtn', { workflow: 'seating', check: CHECKS.randomizationUsed }),
        simpleStep('plan', 'Save a useful result as a named plan', 'Named plans preserve an arrangement for later comparison or restoration.', 'Open Plans and save the current chart.', '#openSeatingPlansBtn', { workflow: 'seating', check: CHECKS.seatingPlanSaved })
      ]
    },
    {
      id: 'best-fit-seating',
      category: 'Seat students',
      title: 'Generate and Compare Best-Fit Seating',
      summary: 'Generate rule-aware candidates, understand scores, request unique alternatives, apply one, and save it.',
      duration: '10–14 minutes',
      difficulty: 'Intermediate',
      practiceSupported: true,
      steps: [
        simpleStep('rules', 'Review the rules being scored', 'Candidate generation uses shared rules, individual needs, zones, reserved seats, room objects, and locked placements.', 'Review Groups & Seating Rules before generation.', '#classSetupRulesPanel .class-setup-section-heading', { workflow: 'setup', classSetupSection: 'rules', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('generate', 'Generate candidate seating plans', 'Generation creates several alternatives instead of immediately replacing the current chart.', 'Choose Generate Chart.', '#generateBtn', { workflow: 'seating', check: CHECKS.candidateGenerated, requiredInExplain: true }),
        simpleStep('compare', 'Compare candidate cards', 'Each candidate explains required conflicts, fulfilled preferences, student movement, and other trade-offs.', 'Select a candidate card to inspect its details.', '#seatingCandidateGrid', { check: CHECKS.candidateInspected }),
        simpleStep('details', 'Read the explanation, not just the score', 'Scores are comparative. Required conflicts and named student or rule findings matter more than a raw number.', 'Review the candidate detail panel and identify one trade-off.', '#seatingCandidateDetail', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('more', 'Generate genuinely different options', 'Generate More advances the batch seed and excludes assignments already shown.', 'Choose Generate Different Options.', '#generateMoreCandidatesBtn', { check: CHECKS.moreCandidatesGenerated }),
        simpleStep('apply', 'Apply a candidate', 'Applying changes the current chart only after you choose the candidate.', 'Select a candidate and choose Apply.', '#acceptSeatingCandidateBtn', { check: CHECKS.candidateApplied }),
        simpleStep('analyze', 'Analyze the applied chart', 'Analysis verifies placements and explains remaining rule conflicts or warnings.', 'Open Analyze and review the result.', '#analyzeBtn', { workflow: 'review', panel: 'right', check: CHECKS.analysisUsed }),
        simpleStep('undo', 'Undo the applied candidate', 'Undo restores the chart that existed before the candidate was applied.', 'Use Undo once.', '#undoBtn', { check: CHECKS.undoUsed }),
        simpleStep('save-plan', 'Save the preferred chart', 'Named plans preserve a useful candidate without replacing snapshots or external backups.', 'Apply or restore the preferred chart, then save a named plan.', '#openSeatingPlansBtn', { workflow: 'seating', check: CHECKS.seatingPlanSaved })
      ]
    },
    {
      id: 'groups-rules-zones',
      category: 'Class setup',
      title: 'Use Groups, Rules, Student Needs, and Zones',
      summary: 'Model relationships and location preferences without over-constraining candidate generation.',
      duration: '10–14 minutes',
      difficulty: 'Intermediate',
      practiceSupported: true,
      steps: [
        simpleStep('rule', 'Create a shared seating rule', 'Use together, apart, spread, support, location, or special rules for needs shared by several students.', 'Create one rule and choose at least two students.', '#addGroupBtn', { workflow: 'setup', classSetupSection: 'rules', check: CHECKS.groupAdded }),
        simpleStep('priority', 'Choose required versus preferred behavior', 'High priority and required rules constrain the generator more strongly. Too many hard rules can leave no valid chart.', 'Review the rule priority and use the minimum strength that matches the real need.', '#groupPriority', { workflow: 'setup', classSetupSection: 'rules', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('individual', 'Use Student Needs for one student', 'Front, aisle, access, distance, and other individual needs belong on the student record rather than in a group.', 'Open an individual student requirement and review its options.', '#classSetupRequirementsPanel', { workflow: 'setup', classSetupSection: 'requirements', check: CHECKS.studentEditorOpened, requiredInPractice: false, requiredInExplain: true }),
        simpleStep('zone', 'Create a named zone', 'Zones give meaningful names to room areas such as Near Teacher, Quiet Work, or Accessible Path.', 'Create one zone.', '#addZoneBtn', { workflow: 'setup', classSetupSection: 'zones', check: CHECKS.zoneAdded }),
        simpleStep('apply-zone', 'Assign seats to the zone', 'A zone does nothing until seats are included in it.', 'Move to Room Design, select seats, and apply the zone.', '#applyZoneToSelectionBtn', { workflow: 'room', expandLayoutTools: true, check: CHECKS.zoneApplied }),
        simpleStep('connect', 'Connect a rule or need to the zone', 'Zone preferences can be shared by a group or assigned to one student.', 'Return to Groups & Rules or Student Needs and choose the new zone.', '#groupZoneSelect', { workflow: 'setup', classSetupSection: 'rules', check: CHECKS.always, requiredInPractice: false }),
        simpleStep('generate', 'Generate a chart using the rules', 'The generator balances required constraints first and then compares preferred outcomes.', 'Generate candidates and inspect whether the new rule or zone was honored.', '#generateBtn', { workflow: 'seating', check: CHECKS.candidateGenerated }),
        simpleStep('review', 'Resolve conflicts intentionally', 'A warning may be acceptable; a required conflict usually needs a rule, room, or lock change.', 'Open Review and inspect the rule results.', '#analyzeBtn', { workflow: 'review', panel: 'right', check: CHECKS.analysisUsed })
      ]
    },
    {
      id: 'today-mode',
      category: 'Daily use',
      title: 'Use Today Mode',
      summary: 'Handle absences, guests, temporary notes, and day-only seating without changing the master chart.',
      duration: '6–8 minutes',
      difficulty: 'Beginner',
      practiceSupported: true,
      steps: [
        simpleStep('open', 'Open Today mode', 'Today mode keeps temporary classroom changes separate from the permanent roster and master seating plan.', 'Open Today.', '#todayModeBtn', { workflow: 'seating', check: () => el('todayModeModal')?.classList.contains('show'), requiredInExplain: true }),
        simpleStep('enable', 'Enable Today mode', 'Turning Today mode on captures the master assignments so they can be restored later.', 'Enable Use Today mode.', '#todayModeActiveToggle', { check: CHECKS.todayEnabled }),
        simpleStep('attendance', 'Mark an absence', 'Absent students are excluded from day-only generation without being removed from the roster.', 'Mark at least one student absent.', '#todayAttendanceList', { check: () => signalSeen('today-attendance-changed') }),
        simpleStep('guest', 'Add a guest', 'Guests can be included for one day without creating a permanent roster record.', 'Enter a guest name and add the guest.', '#addTodayGuestBtn', { check: CHECKS.todayGuestAdded }),
        simpleStep('note', 'Add a temporary note', 'Today-only notes can explain testing, substitute, or schedule changes.', 'Enter a temporary note.', '#todayNoteInput', { check: () => Boolean(el('todayNoteInput')?.value.trim()) }),
        simpleStep('save', 'Save the daily state', 'Save Today records the attendance, guests, and temporary note.', 'Choose Save Today.', '#saveTodayModeBtn', { check: CHECKS.todaySaved }),
        simpleStep('restore', 'Return to the master chart', 'Restore Master Seating or end Today mode when the temporary situation is over.', 'Review the restore controls. Do not end the practice mode unless you are ready.', '#restoreMasterFromTodayBtn', { check: CHECKS.always, requiredInPractice: false })
      ]
    },
    {
      id: 'save-recover',
      category: 'Save and recover',
      title: 'Save, Snapshot, and Recover Safely',
      summary: 'Understand browser autosave, durable files, Drive, snapshots, named plans, selective restore, and recovery.',
      duration: '10–12 minutes',
      difficulty: 'Intermediate',
      practiceSupported: true,
      steps: [
        simpleStep('status', 'Read the current save status', 'The top save status explains whether work is only in browser storage, linked to a file, synchronized to Drive, paused, or needs attention.', 'Open the save status.', '#inlineSaveStatus', { workflow: 'share', check: CHECKS.saveOptionsOpened, requiredInExplain: true }),
        simpleStep('snapshot', 'Take a restore-point snapshot', 'Snapshots are fast, named checkpoints inside the planner.', 'Close Save Options if needed, then use the camera beside Settings.', '#snapshotQuickBtn', { workflow: 'share', check: CHECKS.snapshotCreated }),
        simpleStep('change', 'Make a visible practice change', 'A restore point becomes meaningful only after something changes.', 'Move or reassign one student in the practice class.', '#seatGrid', { workflow: 'seating', check: CHECKS.assignmentChanged }),
        simpleStep('snapshot-list', 'Open snapshot history', 'The snapshot list previews and restores earlier application states.', 'Open the Snapshot Timeline and locate the checkpoint you created.', '#openSnapshotTimelineBtn', { check: () => el('snapshotModal')?.classList.contains('show'), requiredInExplain: true, prepare: () => openSettingsPageForLearning('snapshots') }),
        simpleStep('plans', 'Know when to use named seating plans', 'Named plans preserve seating arrangements for comparison; snapshots protect broader application state.', 'Open Plans and review the saved-plan tools.', '#openSeatingPlansBtn', { workflow: 'seating', check: () => el('seatingPlansModal')?.classList.contains('show'), requiredInExplain: true }),
        simpleStep('durable', 'Choose a durable save destination', 'A linked file, Drive copy, or downloaded backup protects against browser cleanup and device loss.', 'Open Save Options and review the available durable methods.', '#inlineSaveStatus', { workflow: 'share', check: CHECKS.saveOptionsOpened, requiredInExplain: true }),
        simpleStep('download', 'Create a portable backup', 'Downloaded backups can be stored in district-approved storage and restored on another device.', 'Review Download All Classes or the complete backup package.', '#saveSetupModal', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('restore', 'Use selective restore carefully', 'Selective restore can recover classes, templates, settings, or snapshots without replacing everything.', 'Review the restore/upload controls before using them with real data.', '#saveSetupModal', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('health', 'Run Save Health when uncertain', 'Save Health verifies encryption, browser records, snapshots, linked files, and cloud status.', 'Open Settings → Saving and review Save Health.', '#saveHealthPanel', { check: CHECKS.always, requiredInPractice: false, prepare: () => openSettingsPageForLearning('saving') })
      ]
    },
    {
      id: 'print-share',
      category: 'Print and share',
      title: 'Print and Create Safe Classroom Packages',
      summary: 'Choose print fields, substitute notes, privacy presets, and read-only packages for the intended audience.',
      duration: '7–9 minutes',
      difficulty: 'Beginner',
      practiceSupported: true,
      steps: [
        simpleStep('open', 'Open Print Options', 'Print Options separates what is visible on screen from what is included in the output.', 'Open Print Options.', '#printBtn', { workflow: 'share', check: CHECKS.printOptionsOpened, requiredInExplain: true }),
        simpleStep('mode', 'Choose the print type', 'Print as seen, clean names only, and substitute print serve different audiences.', 'Choose a print type and review the explanation.', '#printOptionMode', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('details', 'Choose student details', 'Names, grade, nickname, ID, and other fields should be included only when the audience needs them.', 'Review the student-detail checkboxes.', '#printOptionsModal .print-options-grid', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('notes', 'Choose note categories deliberately', 'Substitute notes may be appropriate while private notes are not.', 'Review the note-category choices.', '#printNoteSubstituteLabel', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('preview', 'Open print preview', 'Preview catches clipping, unwanted details, and page-layout problems before printing.', 'Open Print Preview.', '#openPrintPreviewBtn', { check: CHECKS.printPreviewOpened, requiredInExplain: true }),
        simpleStep('safe-share', 'Create a read-only package', 'Safe Sharing creates audience-specific HTML without including the editable application or hidden sensitive data.', 'Open Safe Sharing and choose an audience preset.', '#downloadReadOnlyClassroomBtn', { workflow: 'share', check: CHECKS.safeShareOpened, requiredInExplain: true }),
        simpleStep('verify', 'Verify the audience before sending', 'Teacher, substitute, student-facing, support-team, anonymous, and room-only packages include different information.', 'Review the preview before downloading or sharing.', '#safeSharePreview', { check: CHECKS.always, requiredInPractice: false })
      ]
    },
    {
      id: 'security-privacy',
      category: 'Security and privacy',
      title: 'Set Up Security, Locking, and Privacy',
      summary: 'Use the Security Guided Help to verify encryption, Settings access, Lock and Presentation PINs, auto-lock, and encrypted storage.',
      duration: '7–9 minutes',
      difficulty: 'Intermediate',
      practiceSupported: false,
      steps: [
        simpleStep('open', 'Open Security Guided Help', 'The security wizard gathers the related controls in one status-driven checklist.', 'Open Settings > Security & Data, then choose Open Security Guided Help.', '#securitySetupWizardOpenBtn', { check: CHECKS.securityWizardOpened, requiredInExplain: true, prepare: () => openSettingsPageForLearning('security') }),
        simpleStep('encryption', 'Verify the encryption password', 'The active encryption password protects browser saves, snapshots, downloaded saves, Drive saves, and protected viewer packages. It is not recoverable unless a recovery package was created beforehand.', 'Review Encryption password status.', '#securityWizardSteps [data-security-check="encryption"]', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('settings-access', 'Protect Settings access', 'Settings can require the Lock PIN, Presentation PIN, encryption password, or an automatic fallback order. No prompt is available but should be intentional.', 'Open Settings access requirement and review the selected method.', '#securityWizardSteps [data-security-check="settings"]', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('lock-pin', 'Configure the Lock PIN', 'The Lock PIN restores a normally locked or auto-locked page. It is stored as a salted PBKDF2 hash rather than plain text.', 'Review the Lock PIN row.', '#securityWizardSteps [data-security-check="lock"]', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('eye-pin', 'Configure the Presentation Mode PIN', 'Presentation Mode hides disallowed details and uses its exit PIN without exposing the full encryption password during ordinary classroom display.', 'Review the Presentation Mode PIN row.', '#securityWizardSteps [data-security-check="eye"]', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('autolock', 'Choose auto-lock triggers', 'Inactivity, window blur, hidden-tab, and return-after-time rules can protect an unattended classroom screen.', 'Review the Auto-lock rules row.', '#securityWizardSteps [data-security-check="autolock"]', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('storage', 'Confirm encrypted browser storage', 'After setup, save once so the current browser record and snapshot index are encrypted with the active password.', 'Review Storage encryption status.', '#securityWizardSteps [data-security-check="storage"]', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('finish', 'Save and finish deliberately', 'Valid fields auto-save; Save Security Setup provides an explicit checkpoint. Unmatched PIN fields prevent completion.', 'Use Save Security Setup or Done after the checklist reflects the intended policy.', '#securityWizardSaveBtn', { check: CHECKS.always, requiredInPractice: false })
      ]
    },
    {
      id: 'drive-collaboration',
      category: 'Google Drive sharing',
      title: 'Share an Editable Drive Save with Other Staff',
      summary: 'Choose collaborators, combine Drive roles with per-person planner access, explain how recipients open the file, and understand revision-aware merging.',
      duration: '6–8 minutes',
      difficulty: 'Intermediate',
      practiceSupported: false,
      steps: [
        simpleStep('open', 'Open Share and collaborate', 'The collaborator picker belongs to the active Google Drive save, not to browser-only autosave or a downloaded file.', 'Open Save & Share > Share Drive Save with People, the disk menu command, or Settings > Google > Share Current Drive Save.', '#openSharedDriveManagerBtn', { workflow: 'share', check: CHECKS.sharedDriveManagerOpened, requiredInExplain: true }),
        simpleStep('prerequisite', 'Confirm the active Drive file', 'Connect Drive and save or load the master file first. The status line names the Drive file and whether the current account may manage sharing.', 'Read the sharing status before adding anyone.', '#sharedDriveStatus', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('email', 'Choose the person', 'Enter the Google-account email that should receive access. Google Drive owns this permission; the planner does not create a separate app account.', 'Review the Google account email field.', '#sharedDriveEmail', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('role', 'Choose Drive Viewer or Editor', 'Drive Viewer is always read-only. Drive Editor allows saving only when the planner interface profile also grants Can edit access to the relevant area.', 'Choose the least Drive access the recipient needs.', '#sharedDriveRole', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('interface-access', 'Choose the planner areas this person can use', 'Start with Full editor, Seating assistant, Room designer, Roster and rules editor, or Reviewer and printer. Expand the custom grid to set Class Setup, Room Design, Seat Students, Review/Print, Save, Share, Settings, and Class Management to Hidden, View only, or Can edit.', 'Review the Planner interface access preset and its eight-area permission grid.', '#sharedDriveInterfacePreset', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('notify', 'Send useful opening instructions', 'Google can notify the recipient. The message should identify the district-hosted planner and tell the recipient to connect the Google account that received access.', 'Review the notification and optional message controls.', '#sharedDriveNotify', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('permissions', 'Review and maintain access', 'Current Drive permissions lets the owner change Viewer/Editor roles, change presets, customize each interface area, save the interface profile, or remove a collaborator later.', 'Review the permission list and the Save interface access action.', '#sharedDrivePermissionList', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('recipient', 'Explain how the recipient opens the save', 'The recipient opens the same hosted planner, connects Drive, and uses Load from Drive or Manage Saves & Revisions. Google Picker may be required to grant per-file access when the deployment provides it.', 'Use Copy Drive link only as a convenience; the recipient still opens the file through the planner.', '#copySharedDriveLinkBtn', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('merge', 'Understand multi-user timing', 'This is not live cursor-level co-editing. The app checks Drive revisions when saving, merges non-overlapping changes, and asks which value wins for overlapping edits.', 'Remember that another editor sees changes after loading or refreshing the Drive copy.', '#sharedDriveHowTo', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('viewer', 'Use a viewer package when data must be excluded', 'Planner interface profiles hide or disable controls but do not remove fields from the encrypted master save. A password-protected read-only HTML or encrypted viewer file is safer for substitutes, students, or anyone who should not receive parts of the master data.', 'Review the separate encrypted viewer controls and send its password through another channel.', '#sharedViewerPreset', { check: CHECKS.always, requiredInPractice: false })
      ]
    },
    {
      id: 'google-connections',
      category: 'Google tools',
      title: 'Connect Google Drive and Google Classroom',
      summary: 'Understand authorization, Drive saves, revisions, conflicts, Classroom rosters, and deployment-managed Picker support.',
      duration: '8–10 minutes',
      difficulty: 'Intermediate',
      practiceSupported: false,
      steps: [
        simpleStep('settings', 'Open the Google Settings page', 'Google Drive and Classroom authorization are managed centrally without asking teachers for API keys.', 'Open Settings → Google.', '#settingsPageGoogle', { check: CHECKS.settingsGoogleOpened, prepare: () => openSettingsPageForLearning('google') }),
        simpleStep('drive-auth', 'Connect Google Drive', 'Drive uses a narrow OAuth scope to create, update, list, revise, and manage files available to the planner.', 'Use Connect Drive when the hosted deployment is configured.', '#googleHubDriveConnectBtn', { check: CHECKS.driveActionUsed, requiredInPractice: false }),
        simpleStep('drive-files', 'Manage Drive saves', 'The Drive manager can choose the active file, rename, duplicate, open, trash, and browse revisions.', 'Open Manage Drive Files and review the controls.', '#settingsGoogleDriveManageBtn', { check: () => el('driveManagerModal')?.classList.contains('show'), requiredInPractice: false, requiredInExplain: true }),
        simpleStep('sharing', 'Know where collaborators are chosen', 'After a Drive save is active, use Save & Share > Share Drive Save with People, the disk menu command, or Settings > Google > Share Current Drive Save. The dedicated Drive Sharing lesson explains roles and recipient opening steps.', 'Review the Share Current Drive Save entry point.', '#googleHubDriveShareBtn', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('conflicts', 'Understand revision-aware conflicts', 'Before overwriting, the planner compares version, head revision, checksum, and modified time. If a real conflict occurs, the choices are overwrite deliberately, save a new copy, merge, or cancel.', 'Review the Drive manager status and remember that the conflict window appears only when a genuine remote change is detected.', '#driveManagerStatus', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('picker', 'Understand optional Google Picker', 'Picker is a deployment feature for browsing other Drive files. Teachers never enter API keys or project IDs.', 'Check the Picker deployment status on the Google page.', '#googleHubPickerStatus', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('classroom-auth', 'Connect Google Classroom', 'Classroom uses separate read-only course and roster scopes.', 'Connect Classroom when authorized by the district.', '#googleHubClassroomConnectBtn', { check: CHECKS.classroomActionUsed, requiredInPractice: false }),
        simpleStep('course', 'Choose a Classroom course', 'Selecting a course loads its roster into the reconciliation preview instead of replacing the current class immediately.', 'Refresh courses, choose one, and review the roster preview.', '#googleHubClassroomCourseSelect', { check: CHECKS.always, requiredInPractice: false }),
        simpleStep('privacy', 'Keep deployment and privacy boundaries clear', 'OAuth client IDs and restricted Picker keys belong to the deployment. Student data should follow district storage and retention policies.', 'Review the Google deployment and privacy guidance before broad rollout.', '#settingsPageGoogle', { check: CHECKS.always, requiredInPractice: false, prepare: () => openSettingsPageForLearning('google') })
      ]
    }
  ]);
