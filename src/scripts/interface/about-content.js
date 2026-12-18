const APP_LICENSE = {
  name: 'MIT License',
  spdx: 'MIT',
  holder: APP_CONFIG.copyrightHolder || 'Chris L. Franklin',
  year: APP_CONFIG.copyrightYear || '2026',
  shortText: `MIT License. Copyright © ${APP_CONFIG.copyrightYear || '2026'} ${APP_CONFIG.copyrightHolder || 'Chris L. Franklin'}.`,
  text: [
    'MIT License',
    '',
        `Copyright (c) ${APP_CONFIG.copyrightYear || '2026'} ${APP_CONFIG.copyrightHolder || 'Chris L. Franklin'}`,
        '',
        'Permission is hereby granted, free of charge, to any person obtaining a copy',
        'of this software and associated documentation files (the "Software"), to deal',
        'in the Software without restriction, including without limitation the rights',
        'to use, copy, modify, merge, publish, distribute, sublicense, and/or sell',
        'copies of the Software, and to permit persons to whom the Software is',
        'furnished to do so, subject to the following conditions:',
        '',
        'The above copyright notice and this permission notice shall be included in all',
        'copies or substantial portions of the Software.',
        '',
        'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
        'IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,',
        'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE',
        'AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER',
        'LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,',
        'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE',
        'SOFTWARE.',
        '',
        'Additional project notice:',
        'This license covers the Classroom Seating Planner application code, interface text, help content, CSS, JavaScript, and bundled documentation. It does not claim ownership over user-entered classroom, student, roster, note, seating-chart, save-file, or backup data. Users are responsible for protecting student information and following applicable school, district, privacy, and data-retention rules.',
  ] .join('\n')
};

const PROJECT_FEATURES = [
  { title: 'Quick shuffle', text: 'Paste a temporary list to pick a name, assign random seats or make groups. You can do this before setting a password.' },
  { title: 'Teaching tools', text: 'Search for a tool or open Daily tasks for attendance, seating plans, seating options, activity layouts, station rotations and tests.' },
  { title: 'Planner Packs', text: 'Bundle reusable room templates, student-need presets, custom room objects, Activity Layouts, Station Rotation blueprints, and Testing Mode defaults into privacy-guarded portable JSON packs that can be installed locally and shared without a server or roster data.' },
  { title: 'Testing Mode', text: 'Generate a separate testing Activity Layout that maximizes practical student separation, preserves locked seat positions and assignments, checks accessibility/front/aisle needs, explains physical spacing limits, and produces a normal-room-to-testing transition plan before anything is applied.' },
  { title: 'Station Rotations', text: 'Build timed classroom station rounds over the existing Digital Twin, use Activity Stations, Lab Stations, or tables as destinations, create explicit rotation teams from the active roster, and advance rounds without changing seat assignments.' },
  { title: 'Activity Layouts', text: 'Keep multiple named room arrangements for different lesson formats, switch without changing the shared physical room, duplicate or reflow arrangements from six classroom starters, and compare movement visually before resetting the room.' },
  { title: 'Classroom Digital Twin', text: 'Give rooms real dimensions, use scaled grids and rulers, align a floor-plan reference image, measure physical distances, and add fixed classroom furniture while preserving existing seating assignments and interactions.' },
  { title: 'Grouped seating visual language', text: 'Tables, pods, seats, presentation views, printed charts, copied chart images, and plan comparisons share a clearer grouped-seating treatment with subtle pod boundaries, deliberate open-seat states, compact status cues, and zoom-aware readability.' },
  { title: 'Classroom Intelligence', text: 'Choose a planning objective, inspect plan health and concrete blockers, preview the smallest useful seating repair before applying it, and favor fairness or stability without hiding the underlying teacher-defined rules.' },
  { title: 'Live seat guidance', text: 'Preview valid, caution, conflicting, and locked seats while selecting or dragging a student, explain each result in plain language, and place the student in the best currently available seat.' },
  { title: 'Conflict resolution and intentional overrides', text: 'Move to a suggested seat, compare alternatives, keep an intentional exception, and retain the override for Review rather than silently discarding the teacher’s decision.' },
  { title: 'Planning history and fairness', text: 'Compare named plans, review repeated neighbors and location patterns, schedule plans by weekday or date, and use bulk requirement presets without assigning behavioral scores to students.' },
  { title: 'Portable templates and public formats', text: 'Exchange shared room-template libraries, locale packs, assignment and violation CSV files, sanitized support bundles, and documented JSON-schema data contracts while keeping the final release as one portable HTML file.' },
  { title: 'Roster and class management', text: 'Maintain multiple classes, compare and merge class records, import or reconcile CSV rosters, preserve notes and requirements, archive classes, and roll classes into a new term.' },
  { title: 'Seating rules and student needs', text: 'Model together, avoid, anchored, spread, location, zone, object-distance, accessibility, and individual student requirements.' },
  { title: 'Explainable seating options', text: 'Run a preflight conflict inspector, then compare visual seating options using rule matches, required conflicts, individual needs, and student movement before applying a chart.' },
  { title: 'Room design', text: 'Arrange desks, tables and fixtures with clockwise, counterclockwise, and free-drag rotation, collision handling, groups, layers, alignment, history, minimap, and room audits.' },
  { title: 'Manual and keyboard placement', text: 'Drag, swap, lock, clear, or keyboard-place students while preserving anchors, reserved seats, and intentional geometry.' },
  { title: 'Review and integrity checks', text: 'Inspect unassigned students, rule outcomes, duplicate assignments, invalid locks, overlaps, hidden objects, and other room or data problems.' },
  { title: 'Encrypted saving and recovery', text: 'Use encrypted browser autosave, linked working files, downloaded backups, snapshots, selective restore, guarded startup recovery, and an optional separately stored password-recovery package.' },
  { title: 'Optional Google Drive collaboration', text: 'Save and load encrypted working files through Google Drive, choose people by Google-account email, combine Drive Viewer or Editor roles with per-person Hidden, View only, or Can edit interface areas, and merge overlapping saves without pretending the app provides live cursor-level co-editing.' },
  { title: 'Purpose-limited sharing', text: 'Create teacher, substitute, student-facing, support-team, anonymous, and room-only outputs with a privacy summary before export.' },
  { title: 'Printing and room output', text: 'Prepare names-only, substitute, or detailed charts with selectable fields, notes, configuration details, paper sizes, scale, tiling, crop marks, and an optional crop-to-content mode that removes unused outer room space and enlarges the occupied room while keeping the chart on one page. Selected notes and configuration may follow on supporting pages.' },
  { title: 'Security and privacy controls', text: 'Protect Settings, use Lock and Presentation Mode PINs, auto-lock the page, present a finished read-only chart, reveal sensitive notes deliberately, and erase browser-resident data through explicit recovery workflows.' },
  { title: 'Maintenance and diagnostics', text: 'Review build/schema information, storage health, privacy-safe activity/errors, import and integration recovery, deployment readiness, repair tools, sample data, cleanup, and Factory Reset.' },
  { title: 'Accessible responsive workspace', text: 'Use keyboard navigation, focus-managed dialogs, live announcements, skip navigation, focus mode, collapsible regions, mobile room controls, a full-screen Canvas-only Room Design view, full-height mobile option sheets, and reduced-motion support.' },
  { title: 'Room design', text: 'Give each table 1 to 16 places, set surface height and mark accessible seats. Move or turn tables with their chairs, students and attached items.' },
  { title: 'Offline and portable deployment', text: 'Run the self-contained HTML release or deploy the same application as a same-origin installable PWA with offline support and build verification.' }
];

const RELEASE_HISTORY = [
  {
    version: APP_REVISION,
    date: APP_LAST_UPDATED,
    title: 'One classroom · Simpler setup',
    current: true,
    changes: ['After password setup, choose a room or reopen your saved chart.', 'Open Students → Roster tools to work on enrollment. Review setup now includes progress, the room preview and roster checks.', 'Choose Manage classes → Reuse a class to copy selected parts of a class.']
  },
  {
    version:'13.4.1',
    title: 'One classroom · Compact classmate lists',
    changes: ['See more names at once in Prefer to sit near and Keep apart from. Select a classmate anywhere on the row.']
  },
  {
    version:'13.4.0',
    title: 'One classroom · Zigzag and nearby classmates',
    changes: ['Every other seat keeps gaps open. Zigzag shifts the starting desk in alternate rows. Review who would wait before using skipped desks.', 'Find classmates under Prefer to sit near and Keep apart from. Changes update both lists.', 'Reserved desks no longer force a group to sit together. Check group rules in Needs.']
  },
  {
    version:'13.3.0',
    title: 'One classroom · Keep apart and fill order',
    changes: ['Edit Keep apart from on either student’s record. Both lists update together.', 'Keep a suitable desk for the student who needs it while moving classmates to maintain separation.', 'Choose Random, Front to back, Back to front or Every other seat for each class.']
  },
  {
    version:'13.2.0',
    title: 'One classroom · Recheck seating',
    changes: ['Review seating even when saving the same needs again. Compare alternatives that move several students together.', 'See which desks are closest to the teacher and whether a seat is inside the nearby area. When possible, compare a layout with a desk between students.']
  },
  {
    version:'13.1.0',
    title: 'One classroom · Seating priorities',
    changes: ['Rank seating preferences for each class. Required needs and locks still come first.', 'Preview and save seat changes with student needs, see why a request could not be met and review alternatives.', 'Add students and Quick shuffle show one example name per line.']
  },
  {
    version:'13.0.0',
    title: 'One classroom · Review changes',
    changes: ['Compare seating proposals and review the effects of linked changes, temporary plans and new student needs.', 'Use Today for daily tools and Students for profile history, transfers and duplicate review.', 'Plan measured routes, edit custom furniture and recover individual saved arrangements.']
  },
  {
    version:'12.0.0',
    title:'One classroom',
    changes: ['Start fresh attendance each day, schedule needs and review seating shortages.', 'Check clearances, save lesson setups and share encrypted furniture designs.', 'Recover individual records. Analytics now requires opt-in.']
  },
  {
    version:'11.0.0',
    title:'One classroom',
    changes: ['Link student records across periods, manage shared room revisions and reserve furniture.', 'Use attendance in daily activities and projection. Recover a deleted record in an independent period.']
  },
  {
    version:'10.0.0',
    title:'One classroom',
    changes: ['Schedule rooms, draw custom layers, review sightlines, manage enrollment and run daily classroom activities.', 'Compare recovery versions and track decisions on team suggestions.']
  },
  {
    version:'9.0.0',
    date:'December 13, 2026',
    title:'One classroom',
    changes: ['Item designer, seating previews, protected note editing, offline recovery and roll call.']
  },
  {
    version:'8.5.0',
    date:'December 13, 2026',
    title:'Linked periods',
    changes: ["Link class periods to one room, start a clean school year, schedule rotations and restore temporary seating."]
  },
  {
    version: '8.4.0',
    date: 'December 13, 2026',
    title: 'One classroom',
    changes: ["Limit shared copies, protect private notes separately, and set collaborator roles and expiring invitations."]
  },
  {
    version: '8.3.0',
    date: 'December 13, 2026',
    title: 'One classroom',
    changes: ["Discuss students and furniture, highlight incoming changes, reserve the room and undo individual seating moves."]
  },
  {
    version: '8.2.0',
    date: 'December 13, 2026',
    title: 'One classroom',
    changes: ["Find personal, shared, recent, favorite and archived classrooms together, with room previews and recovery status."]
  },
  {
    version: '8.1.0',
    date: 'December 13, 2026',
    title: 'One classroom',
    changes: ["Coordinate Drive uploads, verify saves, and keep separate encrypted recovery copies for disconnected classrooms."]
  },
  {
    version: '8.0.1',
    date: 'December 13, 2026',
    title: 'One classroom with shared Drive editing',
    changes: [
      'Find your own classrooms and those shared with you under Print & share → Drive classrooms.',
      'Use Switch file to move between personal and shared planners. Work together checks for saved changes every 2 seconds.',
      'See recent editors, merge independent changes and review conflicting edits before saving.'
    ]
  },
  {
    version: '8.0.0',
    date: 'December 13, 2026',
    title: 'One classroom',
    changes: [
      'Design and seat in one room with shared furniture, tables and desk sets. Older grid saves open automatically.',
      'Open Needs beside a student to adjust seating preferences and access requirements.',
      'Follow Guide me in the classroom and search the expanded help.',
      'Choose whether to see reminders to save outside this browser.'
    ]
  },
  {
    version: '7.3.0',
    date: 'December 13, 2026',
    title: 'Classroom edition',
    changes: [
      'Use Quick shuffle without saving a class, or start with a sample classroom.',
      'Design a room with desks, tables and fixtures. Chairs and attached items move and rotate with the table.',
      'Find students by grade, form subgroups and check seating needs before sharing a chart.',
      'Find all six Daily tasks in Teaching tools, including attendance and testing arrangements.',
      'Use at least 8 characters for new passwords. A longer passphrase is recommended.'
    ]
  },
  {
    version: '6.7.0',
    date: 'September 4, 2026',
    title: 'Production hardening, public contracts, and collaboration history',
    current: false,
    changes: [
      'Added deterministic source splitting and single-file rebuild validation, browser regression CI, release packaging, and public save/encryption JSON Schemas without changing data schema 13 or encryption envelope 3.',
      'Added repository-level MIT licensing, security, privacy, and data-handling documentation plus deployment guidance for Google OAuth and hosted releases.',
      'Fixed collaboration editing notices so presence metadata survives normalization and is actually included in saved planner documents.',
      'Added a bounded collaboration activity ledger showing editing notices, detected remote revisions, merge outcomes, and recent shared-file activity.',
      'Preserved the existing live seat guidance, fairness/history tools, scheduled plans, visual comparison, CSV/image/support exports, comments, template libraries, mobile workflow, and Analytics default-on behavior.'
    ]
  },
  {
    version: '6.6.3',
    date: 'September 4, 2026',
    title: 'Hosted PWA completion and Drive Picker deployment readiness',
    current: false,
    changes: [
      'Completed the hosted PWA package with a web app manifest, service worker, install icons, offline application-shell caching, and update-aware service-worker registration.',
      'Changed deployment diagnostics to report real service-worker registration and page-control state instead of treating browser support alone as a successful PWA deployment.',
      'Configured the Google Picker App ID from the existing Google Cloud project number and added precise diagnostics for the remaining browser API key requirement.',
      'Improved Google Picker unavailable messaging so shared-Drive access problems identify the missing deployment credential instead of silently falling back.',
      'Kept Google Analytics enabled by default while preserving the existing user opt-out control.'
    ]
  },
  {
    version: '6.6.2',
    date: 'September 4, 2026',
    title: 'Full code review, workflow repairs, and dead-style cleanup',
    current: false,
    changes: [
      'Fixed bulk requirement editing so preferred and excluded zone selections use a shared in-scope helper instead of throwing a ReferenceError.',
      'Repaired guided Google Drive access, startup error logging, and the Ctrl+Alt+S Save Now shortcut so each path targets the active production module or save workflow.',
      'Removed duplicate browser-storage marker keys, a duplicate Advanced Tools click handler, an unused exception binding, and obsolete CSS selectors left behind by earlier UI revisions.',
      'Standardized window-attached module references used by advanced tools and shortcuts for clearer, more robust classic-script behavior.',
      'Revalidated JavaScript syntax, CSS parsing, DOM IDs and accessibility references, responsive workflow bounds, and core modal/workflow smoke paths while preserving schema 13 and encryption envelope 3.'
    ]
  },
  {
    version: '6.6.1',
    date: 'July 16, 2026',
    title: 'Single-file audit, rendering efficiency, and delegated manager interactions',
    current: false,
    changes: [
      'Reduced broad and targeted rendering to one active-class snapshot instead of two while preserving the same post-render saved state.',
      'Made the Groups & Zones Manager render only while open and replaced per-card drag listeners with one guarded delegated handler set.',
      'Reused one assignment snapshot and one baseline rule evaluation during live seat guidance, with guaranteed restoration after each simulated placement.',
      'Indexed zone usage once per manager render instead of repeatedly scanning every room cell and group for each zone.',
      'Consolidated repeated CSV rejection mapping, print configuration rows, Freeform geometry restoration, security-wizard scrolling, and onboarding error handling.',
      'Preserved the single portable HTML product, schema 13, schema-12 compatibility, encryption envelope 3, storage keys, integrations, and recovery workflows.'
    ]
  },
  {
    version: '6.6.0',
    date: 'July 16, 2026',
    title: 'Live seat guidance, planning intelligence, portable data tools, and modular source',
    current: false,
    changes: [
      'Added live Grid and Freeform seat-validity previews, valid-seat highlighting, best-seat placement, plain-language conflict explanations, and intentional rule overrides.',
      'Added seating-history and fairness analysis, scheduled plans, visual plan comparison, bulk student requirement presets, duplicate-roster suggestions, and advanced student filters.',
      'Added shared room-template libraries, assignment and violation CSV exports, sanitized support bundles, chart-image copying, blank-layout printing, comments, configurable shortcuts, and a locale-pack framework.',
      'Added optional revision polling and remote-change notices for Google Drive collaboration without claiming server-style live co-editing.',
      'Split new planning capabilities into maintained source modules while the build still produces one self-contained portable HTML release.',
      'Published JSON Schema contracts, example files, and validation tooling for saves, class records, room-template libraries, and locale packs without changing schema 13 or encryption envelope 3.'
    ]
  },
  {
    version: '6.5.13',
    date: 'July 16, 2026',
    title: 'Compact mobile close controls and full-screen room canvas',
    current: false,
    changes: [
      'Replaced the filled red circular mobile Close treatment with a smaller square X button while retaining accessible names and full desktop Close labels.',
      'Applied the compact X treatment consistently to modal, sheet, and dynamically rendered Close controls on mobile.',
      'Added Canvas only to mobile Room Design so the top bar, workflow guidance, headers, menus, and tool panels can be hidden while the classroom canvas uses the full viewport.',
      'Added a small floating controls button and Escape support to restore the Room Design interface without leaving the canvas.',
      'Verified mobile Room Design controls, close-button normalization, responsive canvas focus, and the existing interaction and regression suites.'
    ]
  },
  {
    version: '6.5.12',
    date: 'July 16, 2026',
    title: 'Direct mobile room controls and stable Prismatic surfaces',
    current: false,
    changes: [
      'Added persistent Grid and Freeform choices above the mobile Room Design canvas with direct mode-specific options.',
      'Opened Grid and Freeform tools in a full-height mobile sheet with backdrop, Escape, and compact red-X dismissal.',
      'Kept advanced room actions available separately so basic layout controls no longer depend on a nested menu.',
      'Enlarged the printer control and converted mobile Close buttons to accessible traditional red X controls.',
      'Stabilized Prismatic Flow panels, dialogs, menus, seats, and cards while retaining animated jewel-tone background, top-strip, and primary-control effects.',
      'Verified phone portrait, phone landscape, tablet, real-browser interaction, Prismatic compositor styles, and the full regression suite.'
    ]
  },
  {
    version: '6.5.11',
    date: 'July 16, 2026',
    title: 'Full codebase consolidation and runtime listener optimization',
    current: false,
    changes: [
      'Completed a project-wide reference, control, dependency, duplicate-code, compatibility, and performance audit without changing the data schema or encryption envelope.',
      'Replaced per-render Freeform-object and zone-card listeners with fixed delegated handlers while preserving mouse, touch, drag, context-menu, and seat-settings behavior.',
      'Consolidated equivalent workflow forwarding functions, Grid-cell ordering, touch seat-settings gestures, and Freeform rotation suppression logic.',
      'Condensed release history, removed reproducible audit clutter, expanded static guards, and repaired tablet Class Setup navigation overflow.'
    ]
  },
  {
    version: '6.5.10',
    date: 'July 16, 2026',
    title: 'Clear rule warnings, Freeform safeguards, and SIS import repair',
    current: false,
    changes: [
      'Replaced technical seat-unit rule text with plain-language proximity descriptions.',
      'Added override-or-move-back warnings when Freeform moves introduce new seating-rule conflicts.',
      'Kept moved Freeform seats visually stable and repaired the dynamically created SIS / OneRoster file chooser.'
    ]
  },
  {
    version: '6.5.9',
    date: 'July 16, 2026',
    title: 'Presentation exit, batch seat zones, and rule integrity',
    current: false,
    changes: [
      'Added a persistent Presentation exit action and expanded Class Setup with a dedicated Groups & Zones Manager step.',
      'Added individual and batch group/zone assignment to Grid and Freeform seat settings.',
      'Unified review, placement warnings, and generated seating around student needs, groups, zones, room objects, reserved seats, and distance rules.'
    ]
  },
  {
    version: '6.5.7–6.5.8',
    date: 'July 15–16, 2026',
    title: 'Mobile control compaction and real-browser seat interaction repair',
    current: false,
    changes: [
      'Added stable mobile collapse states and workflow-specific compact room action menus.',
      'Repaired unlocked Grid and Freeform seat settings for real mouse double-clicks, touch double-tap, and long-press while preserving dragging.',
      'Restored Build/Resize as a visible, cancellable, undoable, and persistent mode, and added real Chromium interaction coverage.'
    ]
  },
  {
    version: '6.5.0–6.5.6',
    date: 'July 14–15, 2026',
    title: 'Security, Presentation, responsive UI, and import hardening',
    current: false,
    changes: [
      'Hardened encryption work limits, protected viewer packages, imports, downloads, service-worker boundaries, storage reset behavior, and privacy-safe diagnostics.',
      'Expanded Presentation privacy and lockout behavior, universal room zoom/text controls, crop-to-content exports, and optional hosted analytics.',
      'Completed responsive mobile and tablet audits, full-viewport room panning, workflow panel routing, theme contrast repair, and permanent UI/control release gates.',
      'Removed obsolete settings and report clutter while preserving save, schema, Drive, Classroom, viewer, and recovery compatibility.'
    ]
  },
  {
    version: '6.4.0–6.4.8',
    date: 'July 2026',
    title: 'Drive collaboration, protected sharing, Freeform rotation, and export fidelity',
    current: false,
    changes: [
      'Added direct Freeform rotation controls, cleanup and rendering optimizations, and complete Help and collaboration guidance.',
      'Added faithful encrypted read-only classroom packages, protected package profiles, revision-aware Drive sharing, conflict handling, and collaborator-specific workflow access.',
      'Improved print, PDF, and Freeform one-page output, Drive reload continuity, visual themes, and regression coverage.'
    ]
  },
  {
    version: '6.3.0–6.3.4',
    date: 'July 2026',
    title: 'Groups migration, data integrity, stable startup, and workspace repair',
    current: false,
    changes: [
      'Completed the Groups migration and manager interaction repair, including touch-friendly membership workflows.',
      'Hardened data cleanup and startup defaults, added optional About-page support, and repaired roster and Freeform workspace behavior.'
    ]
  },
  {
    version: '6.2.0–6.2.1',
    date: 'July 2026',
    title: 'Conflict insight, class merging, recovery, and responsive dialogs',
    current: false,
    changes: [
      'Added conflict inspection, class merge and recovery workflows, and improved candidate explanations.',
      'Repaired responsive dialog sizing and narrow-screen action reachability.'
    ]
  },
  {
    version: '6.1.0–6.1.3',
    date: 'July 2026',
    title: 'Guided learning, readable source architecture, and render optimization',
    current: false,
    changes: [
      'Introduced state-aware guided learning and unified popup, tour, and modal layering.',
      'Improved source organization, verified cleanup, and reduced unnecessary rendering while retaining dynamic workflows.'
    ]
  },
  {
    version: '6.0.0–6.0.4',
    date: 'July 2026',
    title: 'Clean generation reset, schema compatibility, search, Help, and CSS maintenance',
    current: false,
    changes: [
      'Reset format generation around a clean architecture while retaining schema-based save compatibility.',
      'Improved Global Search containment, Help and tour controls, Class Setup polish, and CSS maintainability.'
    ]
  },
  {
    version: '5.7–5.8',
    date: '2026',
    title: 'District integrations, cloud lifecycle, reliability, and deployment',
    current: false,
    changes: [
      'Expanded Google Drive and Classroom integration, cloud-file lifecycle management, recovery, diagnostics, and hosted deployment safeguards.',
      'Completed project-wide reliability and production-readiness audits.'
    ]
  },
  {
    version: '5.0–5.6',
    date: '2026',
    title: 'Production classroom workflow, saving, Class Setup, and cascade cleanup',
    current: false,
    changes: [
      'Matured the classroom workflow, Class Setup, reliable local and Drive saving, recovery, and production packaging.',
      'Consolidated CSS cascade structure and version history while preserving established behavior.'
    ]
  },
  {
    version: '4.0–4.6',
    date: '2026',
    title: 'Workflow-first product redesign',
    current: false,
    changes: [
      'Reorganized the product around setup, room design, seating, review, and sharing workflows.',
      'Expanded responsive navigation, presentation, printing, settings, and classroom-facing usability.'
    ]
  },
  {
    version: '3.0–3.1',
    date: '2026',
    title: 'Hosted deployment and complete Freeform rooms',
    current: false,
    changes: [
      'Added hosted deployment support and the complete Freeform room-design model, including persistent objects and canvas behavior.'
    ]
  },
  {
    version: '2.0',
    date: '2026',
    title: 'Architecture stabilization',
    current: false,
    changes: [
      'Stabilized application state, save/load behavior, rendering, and maintainable separation of major responsibilities.'
    ]
  },
  {
    version: '1.0–1.19',
    date: '2026',
    title: 'Seating planner foundation and operational classroom tools',
    current: false,
    changes: [
      'Established roster management, Grid seating, rules, assignment, review, print, undo/redo, settings, and privacy controls.',
      'Added mobile workspace support, substitute and operational tools, security, recovery, maintenance, and data-integrity improvements.'
    ]
  }
];

