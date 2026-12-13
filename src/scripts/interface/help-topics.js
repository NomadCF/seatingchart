const HELP_GUIDE_SECTIONS = [
  {
    "id": "quick-start",
    "category": "Start",
    "title": "Quick Start Workflow",
    "keywords": "start first time workflow checklist sample quick start guided lessons practice explain",
    "intro": "Use the eight-step Quick Start for orientation, then open a focused lesson or the reference guide when you need deeper help.",
    "items": [
      {
        "title": "1. Choose or create a class",
        "text": "Use the Class dropdown, New, Rename, Duplicate, and trash controls to manage separate sections. Duplicate a class when several sections use the same room layout."
      },
      {
        "title": "2. Complete Class Setup",
        "text": "Use the Class Setup subsections to add or import students, define shared rules, review individual requirements, and create any named zones you expect to use."
      },
      {
        "title": "3. Build the room",
        "text": "Move to Room Design, choose Standard Grid or Freeform Room, then create seats and room objects such as walls, doors, walkways, boards, teacher desks, tables, windows, and custom objects."
      },
      {
        "title": "4. Review setup and seat students",
        "text": "Use Review Setup to catch roster or rule issues, then move to Seat Students for manual placement or generated seating options. Seat placement is not performed from the roster editor."
      },
      {
        "title": "5. Generate, review, print, and save",
        "text": "Generate or randomize the chart, run Analyze, choose print privacy options, then use Save Now and download a backup copy after major changes. For shared editing, use Share Drive Save and choose each person's Viewer or Editor role."
      }
    ],
    "tips": [
      "Use sample data before training staff or testing a new layout.",
      "Set encryption before saving or downloading real student notes."
    ],
    "examples": [
      "Build Room 104 once, save it as a room template, duplicate the class for Period 2, import the new roster, and generate a new chart."
    ],
    "warnings": [
      "Browser-managed data stays in the current browser. Use Save Now with a chosen file, Download All Classes, or Download Complete Backup Package when the data needs to be safe, portable, or stored elsewhere."
    ]
  },
  {
    "id": "planning-intelligence",
    "category": "Planning",
    "title": "Seat Guidance, Planning History, and Advanced Tools",
    "keywords": "valid seats live preview best seat conflict override fairness history schedule bulk requirements template library comments duplicate filters csv support bundle image shortcuts language collaboration polling",
    "intro": "Advanced classroom tools connect the seating rules to daily placement, long-term planning, exports, and shared-file checks without changing the portable single-file workflow.",
    "items": [
      {
        "title": "Show valid seats",
        "text": "Use Valid seats on a student card or Advanced tools > Seat guidance. Green seats satisfy current required rules, yellow seats need preference review, and red seats are locked, unavailable, or create a required conflict. Hover or focus a highlighted seat for the plain-language reason."
      },
      {
        "title": "Resolve or override conflicts",
        "text": "From Seat guidance, show alternatives, move the student to the best current seat, or intentionally ignore a specific finding. Recorded overrides remain visible and can be restored later."
      },
      {
        "title": "History, fairness, comparison, and schedules",
        "text": "History & fairness summarizes repeated seats, neighbors, and room areas across the current chart and named plans. Compare two plans side by side, add plan comments, and schedule a plan as a suggestion for selected days or date ranges. Scheduled plans never replace the current chart automatically."
      },
      {
        "title": "Bulk needs and roster quality",
        "text": "Apply reusable requirements to selected students, choose preferred or excluded zones, create a together group, or keep selected students separated. Roster quality suggests possible duplicate records but never merges them automatically."
      },
      {
        "title": "Shared templates, comments, and exports",
        "text": "Export or import room-template libraries through a shared Drive folder or district repository. Seat, zone, and plan comments remain optional. Export assignments or rule findings as CSV, copy the chart as an image, print a blank room, or download a privacy-sanitized support bundle."
      },
      {
        "title": "Drive checks, shortcuts, and language packs",
        "text": "Optional Drive change checks look for newer shared-file revisions while the page is open and send them through the existing merge workflow. Shortcuts can be reassigned, and translation packs can add interface dictionaries without changing classroom data."
      }
    ],
    "tips": [
      "Use valid-seat preview before placing a student instead of waiting for Review to report a conflict.",
      "Save named plans periodically so fairness analysis has meaningful history."
    ],
    "warnings": [
      "Drive polling provides revision notices and merge assistance, not simultaneous live seat movement or cursor presence."
    ]
  },
  {
    "id": "classes",
    "category": "Classes",
    "title": "Classes and Class Manager",
    "keywords": "class select new rename duplicate delete period sections class manager",
    "intro": "Classes are separate workspaces inside the same file. Each class has its own students, groups, zones, layout, assignments, locks, snapshots, and chart details.",
    "items": [
      {
        "title": "Class dropdown",
        "text": "Switches the active class. The roster, rules, layout, and assignments change with the selected class."
      },
      {
        "title": "New",
        "text": "Creates a blank class."
      },
      {
        "title": "Rename",
        "text": "Changes the class name only."
      },
      {
        "title": "Duplicate",
        "text": "Copies the current class, including layout and setup details. This is helpful when multiple sections share a room."
      },
      {
        "title": "Compare & Merge Class",
        "text": "Compares the active class with another class or a compatible save file, then merges selected categories. Student references are remapped, the destination class identity is preserved, and an optional snapshot protects the original state."
      },
      {
        "title": "Trash",
        "text": "Deletes the current class. At least one class must remain."
      }
    ],
    "tips": [
      "Use names that include period, course, teacher, or room when multiple staff members use the file."
    ],
    "examples": [
      "Period 1 Math - Room 104",
      "Reading Group A - Fall"
    ]
  },
  {
    "id": "save-load",
    "category": "Save",
    "title": "Saving, Backups, Uploads, and Recovery",
    "keywords": "save load local export import json pdf svg snapshot room template backup restore recovery kit key encrypted portable file",
    "intro": "The disk icon opens a short daily save menu: Save Now, Load Save File, and More Save Options. Use More Save Options for backup downloads, selected data exports, and restore/upload tools.",
    "items": [
      {
        "title": "Linked Save File",
        "text": "Recommended when supported. Choose a real JSON file once, then save directly back to it. Store it in a synced, network, or backed-up folder when available."
      },
      {
        "title": "Share Drive Save with People",
        "text": "After a Google Drive save is active, open Save & Share > Share Drive Save > Share and collaborate, use the disk menu, or open Settings > Google. Enter a Google-account email and choose Viewer or Editor."
      },
      {
        "title": "Password-protected read-only HTML",
        "text": "Safe Sharing can encrypt a faithful Grid or Freeform viewer with a separate password. The recipient can view the selected audience profile but cannot edit or overwrite the planner save."
      },
      {
        "title": "Auto-save interval",
        "text": "When enabled in Settings, major changes queue an automatic save to the selected file. Save Now remains available for manual control."
      },
      {
        "title": "Download All Classes",
        "text": "Downloads an editable backup containing every class. Use this after important changes and before experiments."
      },
      {
        "title": "Download Save Package",
        "text": "Advanced option: downloads a ZIP package containing classes.json, backup-info.json, and a README with restore instructions."
      },
      {
        "title": "Download All Current Classes",
        "text": "Downloads an editable backup containing every class currently in the app. This is a reliable fallback when linked saving is unavailable."
      },
      {
        "title": "Download Current Class",
        "text": "Downloads only the active class. Use this when sharing one class without the rest."
      },
      {
        "title": "Upload Classes File",
        "text": "Opens a saved or downloaded file and then asks what to restore. You can restore everything or selected students, groups, rooms, zones, snapshots, templates, and settings. Encrypted files require the same encryption key."
      },
      {
        "title": "Snapshots",
        "text": "Save named restore points for the current class before major edits, imports, or randomizing."
      },
      {
        "title": "Room Templates",
        "text": "Save a layout without student assignments so it can be reused in other classes."
      },
      {
        "title": "Offline Recovery Kit",
        "text": "Creates an encrypted recovery backup and a separate recovery key. Store the two files in different secure locations; anyone with both can open the backup."
      },
      {
        "title": "Password Recovery Package",
        "text": "Optional security tool that wraps the active encryption password with a separate one-time recovery code. Keep the package and code in different secure locations. Either item alone is useless."
      },
      {
        "title": "Operation Recovery Center",
        "text": "Records privacy-safe details for failed imports and Google operations, explains whether data changed, offers retries when available, and can download rejected CSV rows or a sanitized support report."
      },
      {
        "title": "PDF / SVG in Print Options",
        "text": "Print Preview, Download PDF, and Download SVG all use the same selected options. Standard Grid exports preserve the room cells and object styles; Freeform exports preserve canvas dimensions, object position, size, rotation, color, stacking, locks, and front-of-room orientation. PDF always shrinks the complete Freeform room onto one chart page, even when the canvas print mode is tiled or actual size. Enable Crop to occupied room content and fill the chart page to remove unused outer Grid cells or Freeform canvas margins and enlarge the remaining seats and room objects in both PDF and SVG output. The room stays on one chart page; selected notes, group configuration, and zone configuration are added as separate supporting pages. Use JSON when you need an editable backup."
      }
    ],
    "tips": [
      "Choose a real save file when the browser supports it, then use Save Now from the disk menu for day-to-day work.",
      "Download All Classes or a Complete Backup Package after major changes, even when auto-save is on.",
      "Take a snapshot before bulk imports, large roster edits, or randomizing.",
      "Use templates for common rooms such as labs, intervention rooms, or shared classrooms."
    ],
    "warnings": [
      "If student notes exist, save/export may require encryption to protect sensitive data."
    ],
    "examples": [
      "Before changing the plan for a new quarter, save a snapshot named Before Q2 changes."
    ]
  },
  {
    "id": "drive-sharing-collaboration",
    "category": "Share",
    "title": "Google Drive Sharing and Multi-User Collaboration",
    "keywords": "share drive save collaborator people user email viewer editor writer reader role permission multi-user multi user concurrent merge shared file picker notification revoke remove access hidden view only can edit preset custom seating assistant room designer reviewer",
    "intro": "The editable multi-user workflow uses one encrypted Google Drive save. The file owner chooses people and roles in Share and collaborate. This is revision-aware shared-file editing with conflict detection and three-way merge, not live Google Docs-style cursor streaming.",
    "items": [
      {
        "title": "Where the owner chooses people",
        "text": "Open Save & Share, find Share Drive Save, and choose Share and collaborate. The same dialog is available from the disk menu as Share Drive Save with People, and from Settings > Google as Share Current Drive Save."
      },
      {
        "title": "Prerequisite: an active Drive save",
        "text": "Connect Google Drive and save or load the editable planner file first. Sharing permissions belong to that active Drive file; browser-only or downloaded JSON files do not have a Google collaborator list."
      },
      {
        "title": "Choose the collaborator",
        "text": "Enter the person's Google-account email address in Choose who can open the editable save. The planner sends the permission request to the Google Drive API; it does not maintain a separate user directory or account database."
      },
      {
        "title": "Viewer versus Editor",
        "text": "Google Drive Viewer is always read-only and overrides every planner setting. Google Drive Editor makes saving technically possible, but the owner can still hide individual planner areas or make them view only. Give Editor only to staff who may modify at least part of the master working copy."
      },
      {
        "title": "Planner interface access",
        "text": "After choosing the Drive role, choose Full editor, Seating assistant, Room designer, Roster and rules editor, Reviewer and printer, or Custom permissions. Every profile can set Class Setup, Room Design, Seat Students, Review/Print, Save, Share, Settings, and Class Management to Hidden, View only, or Can edit. Drive Viewer automatically converts every Can edit choice to View only."
      },
      {
        "title": "What Hidden and View only do",
        "text": "Hidden removes workflow tabs, menu actions, settings entry points, and commands for that area. View only leaves the area available for inspection but blocks forms, buttons, Grid-cell actions, Freeform dragging, context menus, and keyboard mutations. Review/Print and non-mutating exports remain usable when their area is view only."
      },
      {
        "title": "Notification and message",
        "text": "Leave Send Google notification enabled to have Google email the recipient. The optional message can explain which hosted planner site to open, which interface profile was assigned, and whether the recipient should edit the master or only review it."
      },
      {
        "title": "How the recipient opens the shared save",
        "text": "The recipient opens the same hosted Classroom Seating Planner deployment, connects Google Drive, and uses Load from Drive or Manage Saves & Revisions. If the file is not visible under the narrow per-file scope, use Choose Another Drive File through Google Picker when the deployment provides it."
      },
      {
        "title": "Reloading the planner",
        "text": "An unexpired Drive access token is retained only for the current browser tab, so reloading that tab normally restores Drive access without another connection step. After the token expires, the next user-initiated Drive command requests fresh access and reuses the existing Google grant when possible. Disconnect, Lock, Presentation Mode, Factory Reset, a closed tab, or browser storage restrictions clear this temporary access."
      },
      {
        "title": "Current permissions",
        "text": "The Current Drive permissions list shows the people Google returns for the file. The owner can change Viewer/Editor access, choose a planner preset, customize all eight interface areas, save the interface profile, or remove a collaborator without creating a new save file."
      },
      {
        "title": "Concurrent edits and merge",
        "text": "The app checks Drive revision metadata before saving. Non-overlapping classroom changes can be merged automatically. Export timestamps, save hashes and revisions, backup manifests, record update times, and device-local settings are resolved automatically and never shown as classroom conflicts. Only genuine overlapping classroom edits open Resolve Drive merge conflicts. Users do not see each other's seats move live."
      },
      {
        "title": "Editable save versus encrypted viewer package",
        "text": "For collaborative editing, grant Google Drive Editor access and then give the person Can edit access only to the planner areas they need. Hidden and View only profiles control this application's workflows but do not remove data from the encrypted master save. Use an encrypted read-only HTML package or encrypted viewer file for substitutes, students, or anyone who must receive a purpose-limited copy. Send the viewer password through a separate channel."
      },
      {
        "title": "Copy link, change access, or revoke access",
        "text": "Copy Drive link copies Google's link for the active file. Use the permission list to change a role or remove access. Removing Drive access does not recall copies the recipient already downloaded or printed."
      }
    ],
    "tips": [
      "Use a short message that names the hosted planner URL and tells the recipient to connect the Google account that received the permission.",
      "Ask editors to save and close before another editor begins a large room redesign when practical; the merge system is a safety net, not a substitute for coordination.",
      "Use the encrypted viewer package when the recipient needs a stable view rather than the editable master."
    ],
    "warnings": [
      "Google Drive sharing does not provide live cursors or instant seat movement. Changes become visible after another user loads or refreshes the Drive copy.",
      "A Viewer cannot save changes back to the shared file. A recipient who needs to edit must receive Editor access from the owner and Can edit access for the relevant planner area.",
      "Planner interface profiles are convenience and workflow controls enforced by this application. They do not remove data from the encrypted save and are not a substitute for an encrypted purpose-limited viewer package when the recipient must not receive certain information.",
      "The application uses a narrow per-file Drive scope. A shared file may require Google Picker to grant this deployment access for the recipient."
    ],
    "examples": [
      "The intervention specialist receives Drive Editor plus Seating assistant access. A room aide receives Drive Editor plus Room designer access. A substitute receives a password-protected read-only HTML package instead."
    ]
  },
  {
    "id": "today-plans",
    "category": "Daily Workflow",
    "title": "Today Mode, Attendance, Guests, and Named Seating Plans",
    "keywords": "today attendance absent guest temporary seating named plan history restore compare testing substitute",
    "intro": "Use Today mode for temporary changes and named plans for durable seating milestones. Neither workflow requires rewriting the permanent roster each day.",
    "items": [
      { "title": "Today mode", "text": "Records absences, temporary guests, a day-only note, and temporary seating while preserving a master assignment snapshot." },
      { "title": "Generate for present students", "text": "Excludes students marked absent and includes temporary guests when producing new seating options." },
      { "title": "Restore master seating", "text": "Returns assignments to the snapshot captured when Today mode began without ending Today mode." },
      { "title": "End Today mode", "text": "Removes temporary guests, clears the daily attendance layer, and restores the permanent master seating chart." },
      { "title": "Named seating plans", "text": "Saves a dated room and assignment version with a name, reason, and notes. Restore assignments only or restore the entire room." },
      { "title": "Compare plans", "text": "Shows how many students moved, were added, or were removed and whether the room layout changed." }
    ],
    "tips": ["Use Today mode for one-day changes. Use named plans for quarter changes, testing layouts, or arrangements you may need again."],
    "examples": ["Mark two students absent, add a visiting student, generate a present-student chart, then end Today mode to return to the permanent plan."]
  },
  {
    "id": "security",
    "category": "Security",
    "title": "Security, Encryption, Locking, and Privacy",
    "keywords": "security encryption key encrypted save export private notes lock pin password eye visibility settings access auto-lock privacy FERPA substitute",
    "intro": "Use these controls before entering real student notes or sharing the file. They help protect student information in linked saves, downloads, uploads, and presentation views.",
    "items": [
      {
        "title": "Encrypt saved/downloaded classes files",
        "text": "Encrypts the full save payload using the current session encryption key, including browser local saves, linked saves, backup packages, snapshots, settings, rosters, notes, groups, zones, and room data."
      },
      {
        "title": "Encryption key",
        "text": "The key is remembered only for the current browser session and is not stored in exported files. During manual Lock or Presentation Mode with a PIN available, the key is stored only as an encrypted wrapped value and removed from active memory."
      },
      {
        "title": "Settings Access",
        "text": "Requires Auto, Lock PIN, Presentation PIN, or Encryption Key before Settings opens, or can be disabled after a warning confirmation."
      },
      {
        "title": "Lock PIN/password",
        "text": "Locks the chart screen, encrypts the full working dataset while locked, and wraps the session encryption key with the Lock PIN/password when available."
      },
      {
        "title": "Presentation Mode PIN",
        "text": "Protects exit from the locked Presentation workspace and can wrap the session encryption key while Presentation Mode is active. Presentation Mode always switches to Review, removes both side panels and editing controls, and blocks every Grid, Freeform, drag, keyboard, context-menu, and rotation mutation path."
      },
      {
        "title": "Auto-lock after inactive minutes",
        "text": "Locks the chart after inactivity. Use 0 to disable."
      },
      {
        "title": "Private/Substitute/Public notes",
        "text": "Note categories control which notes appear in print modes. Private notes stay hidden unless explicitly included."
      }
    ],
    "tips": [
      "Suggested setup: enable encryption, enter a key, save Lock PIN, save Presentation PIN, set Settings Access to Auto, then Download All Current Classes for your durable backup.",
      "Use Substitute notes for information a substitute should see; keep Private notes for staff-only context."
    ],
    "warnings": [
      "Encrypted exports still require the correct password unless you previously created and separately stored the optional Password Recovery Package and its recovery code. Losing all three means the data cannot be recovered."
    ],
    "examples": [
      "For a substitute copy, print first and last names with Substitute notes and Public notes only."
    ]
  },
  {
    "id": "settings",
    "category": "Settings",
    "title": "Settings: What Each Section Controls",
    "keywords": "settings chart details appearance theme prismatic defaults hints Presentation Mode access pin encryption custom objects sample data about changelog local data auto lock google analytics opt out object labels empty seat titles",
    "intro": "Settings controls chart details, security, default views, visibility restrictions, custom room objects, and local data tools.",
    "items": [
      {
        "title": "Seating Chart Details",
        "text": "Title, date, period, room, and teacher/owner. These appear in print views and save with the class."
      },
      {
        "title": "Classroom appearance and object labels",
        "text": "The planner uses one blue interface. You can hide seat and object indicators in Appearance while keeping student names and custom labels visible."
      },
      {
        "title": "Session Timeout / Local Data",
        "text": "Set auto-lock minutes or clear all locally saved browser data."
      },
      {
        "title": "Page Load Defaults",
        "text": "Choose default Names Only mode, workflow guidance, the Seating roster panel, Review status panel, Layout Tools, CSV/Add Student collapse, design cell size, and hint visibility. Only controls that still exist in the current product workspace are listed. Changes do not rearrange the current workspace until applied."
      },
      {
        "title": "Presentation Mode",
        "text": "Presentation Mode always removes the Students, Groups & Zones panel. Presentation Mode is always read-only: it switches to Review, hides editing/navigation/history controls and both side panels, and blocks seating, room, student, group, zone, drag, keyboard, context-menu, and rotation mutations. Zoom and Text remain available. The privacy profile controls the basic names, group details, print availability, and room-header details shown in that protected view."
      },
      {
        "title": "Settings Access",
        "text": "Choose which credential is required to open Settings, or deliberately disable the prompt after confirming the risk."
      },
      {
        "title": "Lock / Presentation PINs",
        "text": "Create or update the Lock PIN and Presentation Mode PIN."
      },
      {
        "title": "Save / Download Encryption",
        "text": "Enable encrypted saves/downloads and set the session encryption key."
      },
      {
        "title": "Recommended Saving Workflow",
        "text": "Shows save health, auto-save timing, and the focused Save Options panel for downloads or restore/upload actions."
      },
      {
        "title": "Google Analytics preference",
        "text": "Hosted HTTP/HTTPS deployments can send the standard page view to measurement ID G-NMRMNM7ZCD. The Google settings area contains a browser-local opt-out. The choice is not stored in classroom saves, and local file copies do not load the tag."
      },
      {
        "title": "Right-Click Room Objects",
        "text": "Add custom room objects such as sink, bookshelf, lab bench, counter, shelf, kidney table, or charging cart."
      },
      {
        "title": "Sample Data",
        "text": "Loads demo students, groups, zones, and layout details into the current class."
      },
      {
        "title": "About / Change Log",
        "text": "Shows version, feature list, storage notes, and revision history."
      }
    ],
    "tips": [
      "Use collapsed defaults for presentation/student-facing views; keep tools open while training users.",
      "Use Prismatic Flow for a highly visual workspace; use Default or High Contrast when animation or decoration would be distracting.",
      "Reset Closed Hints restores hint boxes that were individually dismissed."
    ],
    "examples": [
      "Collapse the Seating roster and Review status panels on load while leaving Class Setup fully available."
    ]
  },
  {
    "id": "guided-learning-help",
    "category": "Help",
    "title": "Quick Start, Guided Lessons, and Reference Help",
    "keywords": "help guide lessons quick start practice class explain guide me progress resume tutorial onboarding freeform random seating candidates",
    "intro": "Help is divided into a short Quick Start, focused guided lessons, saved progress, and a searchable reference guide. Users can learn without blocking ordinary work.",
    "items": [
      {
        "title": "Quick Start",
        "text": "An eight-step overview of the complete workflow from class setup through saving, printing, and sharing."
      },
      {
        "title": "Explain mode",
        "text": "Opens the correct workspace, highlights the relevant controls, and explains the task without requiring classroom-data changes."
      },
      {
        "title": "Practice mode",
        "text": "Creates a clearly labeled disposable practice class, waits for meaningful actions, and verifies each completed task."
      },
      {
        "title": "Focused lessons",
        "text": "Separate lessons teach rosters, Grid and Freeform rooms, manual and random seating, candidate generation, rules and zones, Today Mode, recovery, printing, and Google tools."
      },
      {
        "title": "Guide me buttons",
        "text": "Contextual buttons in difficult tools open the matching lesson without forcing users through unrelated material."
      },
      {
        "title": "Resume and progress",
        "text": "The browser remembers the current lesson, completed steps, and completed lessons. Progress can be reviewed or reset from Help."
      },
      {
        "title": "Reference guide",
        "text": "Search by feature, button, workflow, setting, or problem when a structured lesson is unnecessary."
      }
    ],
    "tips": [
      "Use Quick Start for orientation, Explain mode for a reminder, and Practice mode when learning a hands-on tool.",
      "Practice classes are isolated from real classes and can be kept, restarted, or deleted when a lesson finishes."
    ],
    "examples": [
      "Open Guide me beside Freeform tools to practice movement, resizing, click or drag rotation, grouping, locking, student placement, and Undo.",
      "Open the Best-Fit Seating lesson to create rules, generate candidates, compare explanations, generate unique alternatives, and apply a plan."
    ]
  },
  {
    "id": "students",
    "category": "Students",
    "title": "Students, Notes, CSV Import, and Student Lists",
    "keywords": "students roster first name last name nickname grade id notes private substitute public csv import mapping profile duplicate edit delete assigned unassigned",
    "intro": "The Roster area is where you add, import, edit, and organize student records. Seat placement belongs in the Seat Students stage, where the chart is visible.",
    "items": [
      {
        "title": "Add Student fields",
        "text": "First Name, Last Name, Nickname, Grade, and ID. Nickname is used for display when present. ID should be unique."
      },
      {
        "title": "Student Notes",
        "text": "Opens a reusable notes popup. Add any number of notes and choose Private, Substitute, or Public."
      },
      {
        "title": "Add Student",
        "text": "Creates the student and clears the entry form."
      },
      {
        "title": "Clear Students",
        "text": "Removes all students, group memberships, and student seat assignments."
      },
      {
        "title": "CSV Import",
        "text": "Choose a CSV, map columns, preview rows, and import fields plus categorized notes."
      },
      {
        "title": "CSV Mapping Profiles",
        "text": "Save a successful column mapping for recurring roster files, then apply it to later imports instead of remapping the same district export each time."
      },
      {
        "title": "Student List",
        "text": "The roster list manages student records, notes, rules, and attendance. Open the Seat Students stage to place students because that stage keeps the chart visible beside the placement controls."
      },
      {
        "title": "Assigned / Unassigned lists",
        "text": "Chart Status shows students who are currently placed and students who still need seats."
      }
    ],
    "tips": [
      "Use stable IDs when importing from a student information system.",
      "Keep Private notes short and print them only when explicitly needed."
    ],
    "examples": [
      "CSV headers might be First Name, Last Name, Nickname, Grade, Student ID, Substitute Notes, Public Notes."
    ],
    "warnings": [
      "Private/Substitute notes require encryption before save/export. Any active encryption key encrypts the full save payload, not just note fields."
    ]
  },
  {
    "id": "groups",
    "category": "Groups & Rules",
    "title": "Groups and Seating Rules",
    "keywords": "groups rules groups together avoid special front back board teacher door window spread apart zone importance color students anchor reserve",
    "intro": "Groups and seating rules tell the generator which student relationships or room locations matter. The workspace presents relationship collections as groups while retaining the internal group data model for current-release operation.",
    "items": [
      {
        "title": "Group or Rule Name",
        "text": "Use a clear name such as Front Support, Avoid Pair, Reading Partners, or Quiet Zone."
      },
      {
        "title": "What should happen?",
        "text": "Choose whether students should stay together, stay apart, spread out, prefer a location, or use reserved seats assigned later in Room Design."
      },
      {
        "title": "Importance",
        "text": "Higher importance weighs more during generation. Use Must Try only for needs that should outrank ordinary preferences."
      },
      {
        "title": "Preferred Room Zone",
        "text": "For zone rules, choose which named zone the group prefers."
      },
      {
        "title": "Label Color",
        "text": "Shows visual indicators on student cards and seats."
      },
      {
        "title": "Students in the Rule",
        "text": "Search and select the students this rule applies to. A student may belong to more than one group or rule."
      },
      {
        "title": "Existing Groups and Rules",
        "text": "Review, edit, search, or delete rules here. Use the drag-and-drop manager for faster membership changes. Reserve visible seats during Room Design or Seat Students."
      }
    ],
    "tips": [
      "Avoid making every preference priority 10; the generator needs room to resolve conflicts.",
      "Use Avoid for conflicts and Spread Apart when students simply need distance."
    ],
    "examples": [
      "Create a Front Support group with Prefer Front priority 8 for students who need board access."
    ]
  },
  {
    "id": "zones",
    "category": "Zones",
    "title": "Zones and Preferred Areas",
    "keywords": "zones seat zone front left quiet area create apply clear selection group zone student zone preferred area",
    "intro": "Zones name meaningful areas of seats. They work well for supports, room regions, or places students should prefer or avoid.",
    "items": [
      {
        "title": "Create a Zone",
        "text": "Name and color a zone during Class Setup. Assign visible seats to that zone later during Room Design."
      },
      {
        "title": "Apply Zone",
        "text": "Adds the selected existing zone to selected cells."
      },
      {
        "title": "Clear Zones from Seats",
        "text": "Removes zone labels from selected cells."
      },
      {
        "title": "Zone List",
        "text": "Shows zones, members, and actions such as rename and trash."
      },
      {
        "title": "Groups with zones",
        "text": "A group can prefer a seat zone or be attached to zones in the Manager popup."
      }
    ],
    "tips": [
      "Use names such as Front Left, Near Teacher, Back Table, Quiet Area, Door Side, or Window Side.",
      "Create zones after defining actual seat cells."
    ],
    "examples": [
      "Select the first two rows, save them as Front, then create a Prefer Seat Zone group for students who need front placement."
    ]
  },
  {
    "id": "manager",
    "category": "Manager",
    "title": "Student / Group / Zone Manager",
    "keywords": "manager popup drag drop students groups zones remove member attach detach manage relationships",
    "intro": "The Manager popup gives larger columns for student, group, and zone relationship work.",
    "items": [
      {
        "title": "Students column",
        "text": "Drag students into groups or zones."
      },
      {
        "title": "Remove zone",
        "text": "Drop a group member on the remove area to remove them from that group."
      },
      {
        "title": "Groups column",
        "text": "Review rule members, drag students into groups and rules, and connect rules to zones."
      },
      {
        "title": "Zones column",
        "text": "Drag students or groups into zones and review relationships."
      },
      {
        "title": "Close",
        "text": "Returns to the main app. Changes are applied as you make them."
      }
    ],
    "tips": [
      "Use Manager after importing students to quickly build groups and zones."
    ],
    "examples": [
      "Drag a Reading Support group into the Front zone to attach that rule to front seats."
    ]
  },
  {
    "id": "layout",
    "category": "Layout",
    "title": "Room Layout Tools and Cell Types",
    "keywords": "room layout rows columns click tool build resize all seats empty grid seat blocked teacher table door wall walkway window projector board carpet ada custom object",
    "intro": "Room Layout defines the physical space that the seating generator uses.",
    "items": [
      {
        "title": "Rows and Columns",
        "text": "Set the grid size, then click Build/Resize Grid."
      },
      {
        "title": "Click Tool",
        "text": "Choose what type of cell to place when clicking cells."
      },
      {
        "title": "All Seats",
        "text": "Turns every cell into a seat."
      },
      {
        "title": "Empty Grid",
        "text": "Clears the grid to empty cells."
      },
      {
        "title": "Right-click cell menu",
        "text": "Quickly changes a cell type, including custom room objects."
      },
      {
        "title": "Custom room objects",
        "text": "Configured in Settings and available in the Click Tool and right-click menu."
      }
    ],
    "tips": [
      "Mark non-seat areas before generating so the app does not place students there.",
      "Use custom objects for classroom-specific items such as sinks, counters, carts, shelves, or lab benches."
    ],
    "examples": [
      "Create a 6 by 8 grid, mark doors and walkways, then convert usable spaces to seats."
    ]
  },
  {
    "id": "freeform-editing",
    "category": "Layout",
    "title": "Freeform Room Editing, Keyboard Controls, and Snapping",
    "keywords": "freeform keyboard arrows shift alt option drag rotate clockwise counterclockwise free rotation snap magnetic guides align distribute marquee pan fit room fit selected presets inspector collision overlap group layer",
    "intro": "Freeform Room is a visual editor for irregular rooms, pods, tables, pathways, and precisely positioned seats. Primary tools share the Layout Mode row; More tools opens over the canvas without taking workspace away.",
    "items": [
      { "title": "Move and select", "text": "Drag objects, shift-click to extend a selection, drag across blank canvas, or turn on Box Select to sweep across several seats and room objects." },
      { "title": "Keyboard movement", "text": "Use Arrow keys to move selected objects by the grid step, Shift+Arrow for a larger step, and Alt/Option+Arrow for one-pixel movement." },
      { "title": "Drag modifiers", "text": "Hold Shift while dragging to lock movement to one axis. Hold Alt/Option while dragging to temporarily bypass grid snapping." },
      { "title": "Rotate objects", "text": "Use the top-left handle for counterclockwise rotation and the top-right handle for clockwise rotation. Click for a 15-degree step, drag either handle for free rotation, or hold Shift while dragging to snap the angle to 15-degree increments." },
      { "title": "Snap and guides", "text": "Grid snap keeps coordinates consistent. Magnetic guides align edges and centers. Use Group to make selected seats and room objects move as one unit; Lock Group freezes the entire group until it is unlocked." },
      { "title": "Fit, pan, and presets", "text": "Fit Room shows the whole canvas, Fit Selected centers the current selection, Pan moves the viewport, and Presets inserts reusable room groups." },
      { "title": "More tools", "text": "Canvas size, zoom, movement rules, view controls, alignment, distribution, object dimensions, conversion, Room tools, and Audit room are available in the More tools overlay." }
    ],
    "tips": [
      "Keep Snap to grid on for repeatable rows and columns; use Alt/Option only for an intentional fine adjustment.",
      "Use Audit room after large edits to find overlaps, invalid assignments, or objects outside the canvas."
    ],
    "examples": [
      "Insert a Four-seat pod preset, select the group, duplicate it, then align the duplicated pods into rows."
    ]
  },
  {
    "id": "selection-design",
    "category": "Layout",
    "title": "Multi-Cell Selection, Names Only, and Design Mode",
    "keywords": "select cells multi select shift drag selection clear design mode size names only layout tools collapse",
    "intro": "These tools make room editing faster and help you switch between detailed seating work and compact layout planning.",
    "items": [
      {
        "title": "Select Cells",
        "text": "Turns on multi-cell selection. Drag or shift-select cells, then apply changes to the selected group."
      },
      {
        "title": "Clear Selection",
        "text": "Clears selected cells."
      },
      {
        "title": "Design Mode",
        "text": "Shrinks the grid and shows simplified labels for faster room-design work."
      },
      {
        "title": "Design size slider",
        "text": "Changes design-mode cell size."
      },
      {
        "title": "Names Only",
        "text": "Simplifies seat display by hiding group decorations and extra visual markers."
      },
      {
        "title": "Collapse Layout Tools",
        "text": "Hides the layout toolbar to give the grid more space."
      }
    ],
    "tips": [
      "Use Select Cells to mark a whole walkway or zone at once.",
      "Use Design Mode when building large rooms on smaller screens."
    ],
    "examples": [
      "Select a block of seats, right-click one selected cell, then apply Window Side or a custom object to the group."
    ]
  },
  {
    "id": "seating",
    "category": "Seating",
    "title": "Seating, Locking, Anchors, and Generation",
    "keywords": "seat students drag drop lock unlock anchor group reserve generate randomize clear assignments clear anchors",
    "intro": "Seating controls place students, preserve must-stay positions, reserve seats for groups, and generate a best-effort chart.",
    "items": [
      {
        "title": "Place students while the chart is visible",
        "text": "Open the Seat Students stage, then select, tap, or drag a student using the placement controls beside the visible chart. Moving onto an occupied seat swaps or moves students based on the current context."
      },
      {
        "title": "Lock / Unlock",
        "text": "Keeps a student in a specific seat during generation."
      },
      {
        "title": "Group seat reservations",
        "text": "In the Seat Students or Room Design stage, select a group and assign one or more visible seats as reserved anchors. The roster-only screen no longer tells users to drag onto a chart they cannot see."
      },
      {
        "title": "Rule Conflict Inspector",
        "text": "Checks room capacity, required front or accessible seating, excluded zones, minimum-distance geometry, locks, anchors, and contradictory rules before generation. Blocking findings must be fixed before candidate generation continues."
      },
      {
        "title": "Generate Chart",
        "text": "Seats students using current rules while preserving locks. Candidate cards include the pre-generation feasibility context so differences are explained instead of reduced to an unexplained score."
      },
      {
        "title": "Randomize + Seat Everyone",
        "text": "Tries many randomized seating charts and keeps the best-scoring result."
      },
      {
        "title": "Clear Assignments",
        "text": "Clears student placements."
      },
      {
        "title": "Clear Anchors",
        "text": "Removes group seat reservations without deleting groups."
      }
    ],
    "tips": [
      "Lock students who must stay in a specific seat before generating.",
      "Run the Rule Conflict Inspector before generation when requirements overlap or the room has limited front, accessible, or zone-qualified seats.",
      "Clear Anchors if old group reservations are forcing unexpected placements."
    ],
    "examples": [
      "Manually seat and lock a student with a fixed accommodation, then generate the rest of the class."
    ]
  },
  {
    "id": "status-analysis",
    "category": "Status",
    "title": "Chart Status, Rule Report, Assigned and Unassigned Lists",
    "keywords": "chart status analyze rule report violations conflicts seats placed students assigned unassigned live updates",
    "intro": "The status panel summarizes seating progress, rule results, and students who still need attention.",
    "items": [
      {
        "title": "Stats",
        "text": "Shows total students, usable seats, and placed students."
      },
      {
        "title": "Live updates",
        "text": "Shows recent messages and results."
      },
      {
        "title": "Rule Report",
        "text": "Analyze explains conflicts, warnings, and successful checks."
      },
      {
        "title": "Unassigned Students",
        "text": "Students not currently placed in a seat. Use this list from the Seat Students or Review stage, where the chart and placement controls are available."
      },
      {
        "title": "Assigned Students",
        "text": "Students currently seated, usually with quick actions."
      },
      {
        "title": "Analyze button",
        "text": "Refreshes the report after generation, group edits, or manual moves."
      }
    ],
    "tips": [
      "Run Analyze after changing groups or moving several students manually.",
      "If unassigned students remain, check seat count and locked placements."
    ],
    "examples": [
      "If Analyze reports too few seats, convert more cells to seats or remove unneeded blocked/empty cells."
    ]
  },
  {
    "id": "print",
    "category": "Print",
    "title": "Print Options, Substitute Print, Notes, Groups, and Zones",
    "keywords": "print printer clean names only substitute print details first last nickname grade id notes private public substitute print page",
    "intro": "Print controls decide what appears on paper or PDF. Review these options carefully when notes are included.",
    "items": [
      {
        "title": "Print as seen",
        "text": "Prints the current styled layout."
      },
      {
        "title": "Clean names only",
        "text": "Removes most styling and shows only clean student names."
      },
      {
        "title": "Substitute print",
        "text": "Uses a clean layout and can include selected note categories."
      },
      {
        "title": "Student details",
        "text": "Choose first name, last name, nickname, grade, and ID."
      },
      {
        "title": "Notes to include",
        "text": "Choose Private, Substitute, and/or Public notes. Private notes stay hidden unless checked."
      },
      {
        "title": "Open Print Page",
        "text": "Applies options and opens print preview mode. Use the browser print command after that."
      },
      {
        "title": "Read-only classroom package",
        "text": "Creates a faithful Grid or Freeform HTML view for a selected audience without the editable application. Enable password protection to encrypt the selected classroom data before sending the file."
      },
      {
        "title": "Editable Drive sharing",
        "text": "For another teacher who must edit the master, share the active Google Drive save and give that person Editor access. Read-only packages do not participate in multi-user editing."
      }
    ],
    "tips": [
      "For substitutes, include Substitute notes and optionally Public notes. Do not include Private notes by default.",
      "For student-facing copies, use Clean names only and no notes."
    ],
    "warnings": [
      "Always review note categories before printing. Printed copies and PDFs are not encrypted."
    ],
    "examples": [
      "Substitute copy: Substitute print + first/last name + substitute notes + public notes."
    ]
  },
  {
    "id": "mobile",
    "category": "Mobile",
    "title": "Mobile and Touch Workflow",
    "keywords": "mobile phone tablet navigation class setup room design seat students seating review save share carry workflow tap seat touch",
    "intro": "On narrow screens, use the same five-stage workflow as desktop. Each stage exposes the panel needed for that task so controls are not stacked over the chart.",
    "items": [
      {
        "title": "Five-stage navigation",
        "text": "Move through Class Setup, Room Design, Seat Students, Review, and Save & Share. The visible panel changes with the selected stage."
      },
      {
        "title": "Touch placement",
        "text": "Open Seat Students, select a student or group, then tap a visible seat. Placement is kept beside the chart rather than on the roster-only screen."
      },
      {
        "title": "Grid and Freeform are always visible",
        "text": "In Room Design, use the persistent Grid and Freeform buttons above the canvas. The adjacent Grid options or Freeform options button opens the complete matching tool set in a full-height mobile sheet. Choose Canvas only to hide the surrounding interface and use the floating controls button to restore it."
      },
      {
        "title": "More room actions",
        "text": "Use More actions beside the room-type switch for templates, search, display options, and Freeform presets, audit, and advanced room tools."
      },
      {
        "title": "Mobile action drawer",
        "text": "Seat Students and Review provide compact action panels for placement, editing, rules, and chart actions without covering the room permanently."
      },
      {
        "title": "Seat zoom and text size",
        "text": "The room header keeps Seat zoom and Text size in two fitted rows. Seat zoom changes how large seats and room objects appear; Text size changes the labels inside them without altering saved room geometry."
      },
      {
        "title": "Move around a large room",
        "text": "Swipe the room in Seat Students and Review to reach content beyond the phone screen. In Room Design, turn on Pan room before dragging the viewport so the gesture moves the view instead of a seat or object. Turn Pan off again to edit."
      },
      {
        "title": "Presentation Mode on mobile",
        "text": "Pan room turns on automatically in mobile Presentation Mode. Zoom, Text size, and Pan remain available while editing and workflow controls stay locked."
      }
    ],
    "tips": [
      "Use the visible Grid or Freeform switch first, then open the matching options sheet. The red X returns directly to the canvas.",
      "Use landscape orientation for detailed room layout edits when possible.",
      "When a room is larger than the screen, use ordinary swipes in Seat Students or Review, or turn on Pan room while designing."
    ],
    "examples": [
      "Open Seat Students, select an unassigned student, then tap the desired visible seat."
    ]
  },
  {
    "id": "dialogs-reference",
    "category": "Help",
    "title": "Tools, Dialogs, Editors, and Confirmation Windows",
    "keywords": "dialog modal popup window editor confirmation about changelog license global search class tools student edit notes seat edit group manager snapshot revision template audit preset workspace conflict diagnostics information",
    "intro": "This reference groups the application's pop-up tools by purpose so users can identify what opened, what it changes, and whether closing it is safe.",
    "items": [
      {
        "title": "Information and navigation windows",
        "text": "About, Change Log, License, Help & Lessons, and Global Search are informational or navigational. Closing them does not change classroom data."
      },
      {
        "title": "Class and roster editors",
        "text": "Class Name, Class Tools, District Roster, Student Editor, Student Notes, and Student / Group / Zone Manager change the active class only after the relevant Save, Add, Apply, or Delete action."
      },
      {
        "title": "Room and object editors",
        "text": "Seat Editor, Room Templates, Freeform Workspace, Freeform Presets, and Freeform Audit control room geometry and objects. Preview and audit windows do not change the room; Apply, Restore, or object-edit actions do."
      },
      {
        "title": "Seating explanation and review windows",
        "text": "Why This Placement, Rule Conflicts, Seating Candidates, Today Mode, Seating Plans, and Undo History explain or stage changes. Candidate selection, plan activation, attendance changes, and history restore actions modify the active class."
      },
      {
        "title": "Save, backup, revision, and recovery windows",
        "text": "Save Setup, Selective Restore, Snapshots, Snapshot Preview, Backup Verification, Drive File, Drive Manager, Drive Revisions, Save Conflict, Drive Merge, Operation Recovery, Offline Recovery Kit, and Password Recovery each state whether they are previewing, exporting, restoring, or writing data. Review the summary before Apply, Restore, Merge, or Save."
      },
      {
        "title": "Sharing and Google windows",
        "text": "Share and Collaborate chooses Google Drive people and Viewer or Editor access. Shared Viewer and Safe Sharing create restricted copies rather than changing Drive permissions. Deployment Diagnostics reports whether hosted Google features are configured."
      },
      {
        "title": "Security and privacy windows",
        "text": "Welcome Security, Encryption Password, Security Guided Help, Settings Access, Page Lock setup, Lock Now, Presentation Mode setup, Presentation Mode exit, and privacy-key protection control access to sensitive data. Closing a setup window without saving leaves the previous policy in place."
      },
      {
        "title": "Confirmations",
        "text": "The general confirmation window is reused for destructive or consequential actions. Read its message rather than assuming every confirmation performs the same operation; Cancel leaves the pending action unapplied."
      }
    ],
    "tips": [
      "Use the window title and its primary button to distinguish a preview from an action that writes data.",
      "When a dialog contains a Guide me button, open it for a focused lesson tied to the controls currently on screen."
    ],
    "warnings": [
      "Drive permission changes, restores, merges, imports, deletions, and factory reset actions can affect other users or stored data. Review the final confirmation and create a snapshot or backup when offered."
    ]
  },
  {
    "id": "wizards-how-to",
    "category": "Help",
    "title": "Wizards, Guided Help, and Recovery Flows",
    "keywords": "wizard guided flow how-to how to onboarding welcome security csv mapping import safe sharing restore reconciliation merge recovery password drive conflict setup steps cancel rollback",
    "intro": "The application uses several guided flows. This index explains where each one starts, what it changes, and which safety step protects existing work.",
    "items": [
      {
        "title": "Welcome Security Setup",
        "text": "Appears on first use or during startup recovery. It creates or verifies the encryption password before normal classroom work begins. Starting fresh is destructive only after the explicit reset confirmation."
      },
      {
        "title": "Security Guided Help",
        "text": "Open Settings > Security & Data > Security Guided Help. It checks encryption, Settings access, Lock PIN, Presentation PIN, auto-lock, and storage encryption. Valid options auto-save to encrypted browser storage; unmatched PIN fields block completion."
      },
      {
        "title": "Guided Lessons",
        "text": "Open Help & Lessons from the header or Settings. Explain mode points to real controls without changing class data. Practice mode creates a clearly labeled practice class and validates completed actions."
      },
      {
        "title": "CSV Mapping Wizard",
        "text": "Open Class Setup > Import Roster > Mapped CSV. Map columns, preview rows, choose duplicate handling, optionally create a snapshot, and then apply the import. Canceling before Apply leaves the class unchanged."
      },
      {
        "title": "Roster Reconciliation",
        "text": "Google Classroom and SIS imports show matched, new, missing, and duplicate students before applying changes. Existing notes, requirements, groups, zones, and seat references are preserved for matched students."
      },
      {
        "title": "Save Setup and Selective Restore",
        "text": "Open the save status or More Save Options. Choose durable storage, download backups, upload a compatible file, and select exactly which classes, settings, snapshots, templates, or components to restore."
      },
      {
        "title": "Safe Sharing and read-only package flow",
        "text": "Open Save & Share > Read-only classroom package. Choose the audience, included fields, and optional viewer password. The preview states what is included before the HTML file is created."
      },
      {
        "title": "Google Drive Share and Collaborate",
        "text": "Open Save & Share > Share Drive Save. Choose a Google-account email, Viewer or Editor, notification settings, and then review the Current Drive permissions list."
      },
      {
        "title": "Class Compare and Merge",
        "text": "Open the class manager's compare/merge action. Choose the source and categories, review the summary, and optionally create a snapshot before applying. The destination class identity is preserved."
      },
      {
        "title": "Drive Merge Conflict Resolver",
        "text": "Appears only when both local and remote users changed the same Drive save. Non-conflicting values merge automatically; each overlapping value must be resolved before Merge and save. Cancel preserves the newer remote file."
      },
      {
        "title": "Operation Recovery Center",
        "text": "Records privacy-safe details after failed imports or Google operations, explains whether data changed, and offers retry, rejected-row download, or a sanitized support report when available."
      },
      {
        "title": "Offline and Password Recovery",
        "text": "The Offline Recovery Kit creates an encrypted backup plus a separate key. The Password Recovery Package wraps the active encryption password with a separate recovery code. Each pair must be stored in separate secure locations."
      }
    ],
    "tips": [
      "Read the first hint in a wizard before pressing Continue; it states whether the flow changes data immediately or waits for a final Apply action.",
      "Create a snapshot before imports, merges, bulk seating changes, or any restore that affects real classes.",
      "Use Explain mode when training staff with real classes and Practice mode when they should click through the workflow themselves."
    ],
    "warnings": [
      "A wizard cannot recover a forgotten encryption password unless a recovery package and its separate code were created beforehand.",
      "Closing a confirmation or preview is safe; applying a restore, merge, import, permission change, or Factory Reset changes data or access and should be reviewed deliberately."
    ]
  },
  {
    "id": "troubleshooting",
    "category": "Troubleshooting",
    "title": "Common Problems and Fixes",
    "keywords": "troubleshooting help problem issue print wrong placement unassigned encryption key lost hints tour highlight not visible popup wrong spot seats not enough",
    "intro": "When something looks wrong, start here with the most common causes and fixes.",
    "items": [
      {
        "title": "Tour highlight is off",
        "text": "Resize the window or click Next/Back. Collapsed panels and modal scrolling can affect small screens."
      },
      {
        "title": "Students remain unassigned",
        "text": "Check usable seat count, locked seats, blocked cells, and high-priority conflicting groups."
      },
      {
        "title": "Generated chart ignores a preference",
        "text": "Lower-priority rules may lose to higher-priority conflicts. Use Analyze to see why."
      },
      {
        "title": "Print notes are missing",
        "text": "Open Print Options and confirm the note category or configuration section is checked."
      },
      {
        "title": "Encrypted save will not open",
        "text": "Use the same encryption key. There is no recovery if the key is lost."
      },
      {
        "title": "Hints disappeared",
        "text": "Check Settings > Hide all text hints, or click Reset Closed Hints."
      },
      {
        "title": "Share Drive Save is unavailable",
        "text": "Connect Google Drive and save or load a Drive file first. The owner also needs Google permission to share that file. Browser-only and downloaded saves do not have Drive collaborator controls."
      },
      {
        "title": "A collaborator cannot find the shared file",
        "text": "Confirm the same Google account received access, then use Load from Drive or Manage Saves & Revisions. Under the narrow per-file scope, Choose Another Drive File through Google Picker may be required when the deployment provides it."
      },
      {
        "title": "The shared file is view only or reports a conflict",
        "text": "View-only means the owner granted Viewer access. Generated save timestamps, hashes, revisions, manifests, and update times are handled automatically. A conflict dialog now means the remote Drive copy contains a genuine overlapping classroom edit; use the merge resolver, save a new copy, or cancel instead of overwriting blindly."
      },
      {
        "title": "Layout feels cramped",
        "text": "Collapse side panels, collapse Layout Tools, use Names Only, or use Design Mode."
      }
    ],
    "tips": [
      "Download All Current Classes before major cleanup. Backups make it easier to recover from large changes."
    ],
    "examples": [
      "If one student keeps landing in a bad location, manually place and lock that student first, then generate the rest."
    ]
  }
];

