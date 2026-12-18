const HELP_GUIDE_SECTIONS = [
  {
    id:'designer9',category:'Classroom',title:'Item designer and classroom review',
    keywords:'zigzag wave prefer to sit near nearby classmate group rules fill order every other seat skip random front to back keep apart distance separation seating priorities needs order preferences rank teacher left side swap assignment move resolution options furniture custom artwork layers library resize print roll call emergency recovery verify alternatives repairs',
    intro:'Select Room designer → Item designer. Choose a base item, set dimensions and add colored shapes. Use the numeric controls or drag layers.',
    items:[
      {title:'Find a tool',text:'Today opens Teaching tools. Students opens the roster and Directory. Classroom opens Room designer. Seating opens the chart. Share opens print and Drive tools. Settings opens preferences. Use Ctrl+K to search.'},
      {title:'Choose a fill order',text:'In Seating, set Fill order and choose Shuffle seats. Front to back and Back to front fill rows in order. Every other seat uses desks 1, 3, 5 and so on. Zigzag starts every second row at desk 2. Choose Keep spacing to preserve the gaps or Use skipped seats once to fit more students. Random is the default. Needs, separation and locks can leave gaps. Seat waiting and Add & seat can use a different order once.'},
      {title:'Prefer to sit near',text:'Open Needs and search Find a classmate by name, ID or grade. Check names under Prefer to sit near to request the same table or desks within 2.5 seat widths. Save updates both records. Remove the preference from either list. Separation rules take priority.'},
      {title:'Group rules in Needs',text:'A student can have group rules even without an individual need. Check the listed members and rules. Change them in Groups & rules. Front Support in the sample reserves seats. It does not require nearby seating.'},
      {title:'Keep students apart',text:'In Needs, select names under Keep apart from. Saving changes both lists in this class and removes conflicting nearby requests. Remove the pair from either list. The planner tries to keep the student with a suitable desk there and moves classmates at least three seat widths away, off the same table. If necessary, review locks or add a desk, then choose Recheck seat.'},
      {title:'Seating priorities',text:'Open Seating → Seat options → Seating priorities. Put Near the teacher above Left or right side to favor teacher proximity. Required accommodations and locks always come first. Saving sets the class order for future plans and needs edits.'},
      {title:'Change a need and move a student',text:'Choose Needs on the chart or in Students. Even if you make no changes, the planner rechecks the current chart. Choose Compare options when available to review everyone who would move. Save & move applies only the selected option. Undo restores both the needs and seating. A linked period keeps its own chart.'},
      {title:'Two students near the teacher',text:'The planner tries to seat both inside the nearby area, within 2.5 seat widths of a teacher desk. If only one place qualifies, the second student can take the next closest suitable place. This still appears as an unmet preference. Compare options can show an arrangement with a desk between them. Required separation, access and locks always apply.'},
      {title:'Resolve an unmet need',text:'Open Resolution options after saving. Choose Review seats for alternatives, Room designer to check furniture or Edit needs to correct an entry. A locked seat must be unlocked before a move. Place a teacher desk to measure proximity. Reopen Needs and choose Recheck seat after fixing the room.'},
      {title:'Compare seating proposals',text:'In Review choose Preview repairs & alternatives. Compare moves, waiting students, repeated partners and visibility. Simulate an unavailable seat and inspect the preview before applying.'},
      {title:'Transfers and duplicates',text:'Open Students → Directory. Review linked periods and school IDs. A transfer archives the original enrollment and puts the student on the new waiting list. Check seat locks first.'},
      {title:'Privacy & retention',text:'Under Data & recovery, choose an interval and select old local copies before confirming deletion. Pending uploads and the active file stay out of bulk cleanup. Use Recover individual items to restore an inactive plan.'},
      {title:'Drive copy and selections',text:'Review ID options separately from notes. Only turn on selection sharing if editors should see positions on the current saved revision. In Work together choose an editor to follow.'},
      {title:'Projected routes',text:'Set physical measurements and open Furniture clearances. Check paths, sightlines and door swings. Confirm distances in the room.'},
      {title:'Custom furniture',text:'Adjust chair positions and attachment points, group artwork and set a convex footprint. Preview every linked item before updating it.'},
      {title:'Create or edit',text:'Save & place adds a design to this class. Tap the floor. Select a placed item and choose Customize item to change just that copy. Pick a saved design and update it to change future placements.'},
      {title:'Preview repairs & alternatives',text:'Open Review, select a student or group, and compare the suggested changes. Apply preview commits the changes. Close to leave seats unchanged.'},
      {title:'Data & recovery',text:'Open My classrooms → Data & recovery to verify encrypted Drive copies offline. Download before deleting. Pending uploads may be your only copy.'},
      {title:'Project & substitute',text:'Print & share → Project & substitute. Check the preview, then open the second window. Press Escape from either window to hide. Switching classes or locking ends the display. Use a separate password for a substitute copy.'},
      {title:'Daily classroom',text:'Teaching tools → Daily classroom rotates partners and jobs among students present. Check pairs and unpaired students before starting. Job names are saved with this period. Print desk labels or a substitute list. Substitute notes are optional.'},
      {title:'Rooms & bell times',text:'Periods & schedules → Rooms & bell times. Enter weekly start times. Show a date to override it or cancel with a blank time. Select a period to open it. Save the room and create linked classes to share furniture.'},
      {title:'Student directory',text:'Open Other periods & temporary needs in a profile. Confirm the match before linking periods. Check dates for short-term access needs.'},
      {title:'Deleted items',text:'In Data & recovery expand Deleted items. Recover as copy adds an unlinked class including its roster. Delete old snapshots separately when appropriate.'},
      {title:'Room revisions',text:'A linked room shares furniture across periods. Review occupied seats and reservations before changing it. Restore an earlier layout in Periods & schedules.'},
      {title:'Item designer controls',text:'Add text, change opacity and flip artwork. Set a table capacity and choose accessible places. Check chair spacing in the room.'},
      {title:'Lesson setups',text:'Open Teaching tools → Lesson setups. Capture positions and jobs before taking attendance. Apply checks current rules. Use Undo to go back.'},
      {title:'Furniture clearances',text:'Set room dimensions in Room measurements, then open Furniture clearances to compare estimated gaps in feet, inches, centimeters or meters.'},
      {title:'Design library',text:'Review artwork, choose designs and create a separate library password. Preview another library before adding new names. For curved artwork edit the three points on a Curve layer.'},
      {title:'Commands',text:'Use Ctrl+K or Command+K to search for a tool. Choose compact navigation in My classrooms → Workspace options.'},
      {title:'Restore one record',text:'Open Data & recovery → Deleted items → Review items. Select a missing entry in its original period. Verify its needs and links afterward.'},
      {title:'Enrollment',text:'Save any edits first. From the student editor choose Profile & enrollment. Confirm withdrawal to archive a record. Restore through Periods & schedules → Withdrawn students.'},
      {title:'Room access & sightlines',text:'Expand Room access & sightlines in Review seating. Check flagged desks against physical doors, routes and furnishings.'},
      {title:'Team decisions',text:'Accept or decline suggestions in Team activity. Apply accepted changes manually. Compare an encrypted version in Data & recovery using its password.'},
      {title:'Drawing tools',text:'Use Edit original parts to paint or hide a part. Choose Add an image for PNG or JPEG artwork. Add a Freehand layer and trace its outline. Use Mirror, alignment, Undo and Redo to adjust. Copy a design from another class through Saved designs. Select Also update linked artwork to change matching items in the current room.'},
      {title:'Emergency roster',text:'Open Print & share → Emergency roster. Confirm the date and check today’s attendance and guests before printing.'}
    ],tips:[],warnings:[],examples:[]
  },
  {
    id:'periods',category:'Classroom',title:'My classrooms · Periods & schedules',
    keywords:'rollover year linked shared rooms school rotation temporary seating matching needs favorites archive team activity protected notes',
    intro:'Open My classrooms in the sidebar. Search by name, favorite a class or refresh authorized Drive files. Open Periods & schedules for the active class.',
    items:[
      {title:'Create linked period',text:'Give the next period a name. The new roster starts empty. Furniture changes made in Room designer follow linked periods within this file. Unlink before removing a desk that another period uses.'},
      {title:'Start new year',text:'Use a fresh roster and an independent copy of the room. The earlier class remains available. Archive it when ready.'},
      {title:'Temporary seating and rotations',text:'Start temporary seating before changes. The original seats return after the chosen date. Scheduled rotations protect locked places and discourage repeat seats. The class must be open, visible and idle, with attendance ended. For Drive, turn on Work together.'},
      {title:'Team activity',text:'In Print & share, choose Team activity to comment, suggest a change, reserve the room or reverse a seating move. A protected notes copy requires its own password. Regular new notes are still shared.'}
    ],tips:[],warnings:[],examples:[]
  },
  {
    "id": "classroom-guides",
    "title": "Guide me and keyboard shortcuts",
    "category": "Help",
    "keywords": "help tutorials progress practice resume keyboard mobile phone",
    "intro": "Choose Guide me at the top of a page to see its controls. Open Help & guides for all lessons, reference topics and saved progress.",
    "items": [
      {
        "title": "Follow along",
        "text": "Next and Back move between highlighted controls. Arrow keys also work. Escape exits and saves your place. Choose Resume lesson to continue. Finish marks a lesson complete on this browser."
      },
      {
        "title": "Use a practice class",
        "text": "Practice class opens a separate class with fictional students. You can try the highlighted controls. Exit or finish to return to your own class. Practice classes remain available in the class selector."
      },
      {
        "title": "Phones and tablets",
        "text": "Use Menu to switch pages. Scroll to the roster or furniture below the room. Tap a piece and then the floor to place it. Choose Expand room for a larger canvas and Restore panels to return."
      },
      {
        "title": "Keyboard and mouse",
        "text": "Use Tab and Enter to reach controls. In Room designer, hold Shift or use Select multiple items. Arrow keys move selected items, Ctrl or Command + D duplicates, Delete removes and Escape clears the selection."
      }
    ]
  },
  {
    "id": "classroom-flow",
    "title": "Room tools and older saved rooms",
    "category": "Room designer",
    "keywords": "Freeform layout grid room views legacy old files unlock height ADA art template furniture",
    "intro": "Your chart, designer, activity layouts and print preview use the same room. Older grids open as movable desks. Snap to grid is a positioning aid.",
    "items": [
      {
        "title": "Edit the current room",
        "text": "Choose Edit room from the chart. Select a piece to label, resize, rotate, duplicate or remove it. A locked or occupied item may need to be unlocked or unseated first. Done returns to the chart."
      },
      {
        "title": "Room tools",
        "text": "Set the front and dimensions in Room settings. The Advanced room editor icon in the Room designer opens detailed controls for the same room. Room measurements adds physical dimensions, rulers and a floor-plan image. Check spacing with Room audit. Saved rooms holds templates. Select a table and choose Duplicate to copy it with its chairs. Pan zooms in when needed. Drag to look around, then choose Fit room to resume editing. Box select lets you drag around furniture. Use More tools to align or distribute the selection. Use the layer controls to move objects in front of or behind other objects. Choose a set under Furniture to add it as a group, or drag it onto the floor. Undo removes the entire addition."
      },
      {
        "title": "Try changes before applying",
        "text": "Arrange a draft starts from the classroom. Choose a desk pattern, adjust spacing or arrange groups into pods. Use the draft undo and redo controls, then apply or cancel."
      },
      {
        "title": "Move a table as one item",
        "text": "Set capacity from 1 to 16 and choose a round or rectangular top. Use Attach an item to move a fixture with the table. Unseat students before reducing the number of occupied places."
      },
      {
        "title": "Recover an earlier plan",
        "text": "Undo an accidental edit promptly. To return to an earlier saved arrangement, open Teaching tools and Seating plans, select the plan and review the restore scope."
      }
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
        "text": "Safe Sharing can encrypt a classroom viewer with a separate password. The recipient can view the selected audience profile but cannot edit or overwrite the planner save."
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
        "text": "Print Preview, Download PDF, and Download SVG all use the same selected options. Room exports preserve canvas dimensions, object position, size, rotation, color, stacking, locks, and front-of-room orientation. PDF always shrinks the complete room onto one chart page, even when the canvas print mode is tiled or actual size. Enable Crop to occupied room content and fill the chart page to remove unused margins and enlarge the remaining seats and room objects in both PDF and SVG output. The room stays on one chart page; selected notes, group configuration, and zone configuration are added as separate supporting pages. Use JSON when you need an editable backup."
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
    "intro": "Open Print & share → Drive classrooms to choose My classrooms, Shared with me or Shared drives. Search by owner or file name. Use Switch file to return to recent Personal and Shared files. Shared changes and your own browser copy use separate recovery records.",
    "items": [
      {
        "title": "Share just one class",
        "text": "Choose Print & share → Share a classroom copy. Personal settings and planner snapshots stay out of the file. Select the class, then use Invite to copy after creation. Set a different password. The new file includes the roster and seating needs. Private notes are excluded by default. You can protect a copy of them with a separate password. Attendance and plans are optional. Other classes, snapshots, archived students and room templates stay behind. Open the new copy before you invite anyone."
      },
      {
        "title": "Where the owner chooses people",
        "text": "Choose Print & share → Share workspace to invite someone to every class in the file. Save and invite creates the file if needed. Give teachers Drive Editor access and permission to save. Send the classroom password separately."
      },
      {
        "title": "Follow saved changes",
        "text": "Use Switch file to return to your own classes or open another shared classroom. Each teacher should open the same file with live checks enabled. With the tab visible, the planner checks every 2 seconds and applies incoming changes when you finish editing. Keep autosave on or save manually. Editors share a short display name, activity and current tool in Drive metadata. View-only accounts cannot announce their presence. Select the sidebar status to see details or stop following."
      },
      {
        "title": "Prerequisite: an active Drive save",
        "text": "Gray Drive buttons mean you need to sign in or choose a file. In Share, choose Connect Google Drive, then save or open the editable planner file. Sharing permissions belong to that active Drive file; browser-only or downloaded JSON files do not have a Google collaborator list."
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
        "text": "Hidden removes workflow tabs, menu actions, settings entry points, and commands for that area. View only leaves the area available for inspection but blocks forms, buttons, dragging, context menus, and keyboard mutations. Review/Print and non-mutating exports remain usable when their area is view only."
      },
      {
        "title": "Notification and message",
        "text": "Leave Send Google notification enabled to have Google email the recipient. The optional message can explain which hosted planner site to open, which interface profile was assigned, and whether the recipient should edit the master or only review it."
      },
      {
        "title": "How the recipient opens the shared save",
        "text": "The recipient opens the hosted planner with the Google account that received access. In Share → Drive classrooms, choose Browse Google Drive if the file is not listed. Select it from My Drive, Shared with me, or Shared drives. If the browser fails to appear, use Stop opening and retry. Back in the planner, check the access label, enable Work together if desired, and choose Open classroom. Enter the classroom password."
      },
      {
        "title": "Reloading the planner",
        "text": "An unexpired Drive access token is retained only for the current browser tab, so reloading that tab normally restores Drive access without another connection step. After the token expires, the next user-initiated Drive command requests fresh access and reuses the existing Google grant when possible. Disconnect, Lock, Presentation Mode, Factory Reset, a closed tab, or browser storage restrictions clear this temporary access."
      },
      {
        "title": "Current permissions",
        "text": "The Current Drive permissions list shows the people Google returns for the file. The owner can change Viewer/Editor access, choose a planner preset, customize individual interface areas, save the interface profile, or remove a collaborator without creating a new save file."
      },
      {
        "title": "Concurrent edits and merge",
        "text": "The app checks Drive revision metadata before saving. Non-overlapping classroom changes can be merged automatically. Export timestamps, save hashes and revisions, backup manifests, record update times, and device-local settings are resolved automatically and never shown as classroom conflicts. Only genuine overlapping classroom edits open Resolve Drive merge conflicts. If the file changes during review, start a fresh review."
      },
      {
        "title": "Editable save versus encrypted viewer package",
        "text": "For collaborative editing, grant Google Drive Editor access and then give the person Can edit access only to the planner areas they need. Hidden and View only profiles control this application's workflows but do not remove data from the encrypted master save. Use an encrypted read-only HTML package or encrypted viewer file for substitutes, students, or anyone who must receive a purpose-limited copy. Send the viewer password through a separate channel."
      },
      {
        "title": "Copy link, change access, or revoke access",
        "text": "Click the file link or Copy Drive link below the invitation result, then paste it into your email. If copying is blocked, copy the selected link manually. Only people with Drive access can open it. Use the permission list to change a role or remove access. Removing Drive access does not recall copies the recipient already downloaded or printed."
      }
    ],
    "tips": [
      "Use a short message that names the hosted planner URL and tells the recipient to connect the Google account that received the permission.",
      "Ask editors to save and close before another editor begins a large room redesign when practical; the merge system is a safety net, not a substitute for coordination.",
      "Use the encrypted viewer package when the recipient needs a stable view rather than the editable master."
    ],
    "warnings": [
      "Saved changes arrive after the next check. Quick simultaneous saves can still race. Coordinate large changes and keep backups.",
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
      {
        "title": "Today mode",
        "text": "Records absences, temporary guests, a day-only note, and temporary seating while preserving a master assignment snapshot."
      },
      {
        "title": "Generate for present students",
        "text": "Excludes students marked absent and includes temporary guests when producing new seating options."
      },
      {
        "title": "Restore master seating",
        "text": "Returns assignments to the snapshot captured when Today mode began without ending Today mode."
      },
      {
        "title": "End Today mode",
        "text": "Removes temporary guests, clears the daily attendance layer, and restores the permanent master seating chart."
      },
      {
        "title": "Named seating plans",
        "text": "Saves a dated room and assignment version with a name, reason, and notes. Restore assignments only or restore the entire room."
      },
      {
        "title": "Compare plans",
        "text": "Shows how many students moved, were added, or were removed and whether the room layout changed."
      }
    ],
    "tips": [
      "Use Today mode for one-day changes. Use named plans for quarter changes, testing layouts, or arrangements you may need again."
    ],
    "examples": [
      "Mark two students absent, add a visiting student, generate a present-student chart, then end Today mode to return to the permanent plan."
    ]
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
        "title": "Keep unlocked and log out",
        "text": "In Security & Data, Keep unlocked skips repeated Settings and Share verification while the planner is open. Choose an idle timeout or use Lock planner when you step away. Log out saves an encrypted browser copy and clears this tab’s session. Save Drive or linked file changes first."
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
        "text": "Protects exit from the locked Presentation workspace and can wrap the session encryption key while Presentation Mode is active. Presentation Mode always switches to Review, removes both side panels and editing controls, and blocks room edits, keyboard changes and context menus."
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
      "Collapse the Seating roster and Review status panels on load. Roster tools stay available under Students."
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
        "text": "Choose whether members should stay together, stay apart, spread out, prefer a location or use reserved desks. Reservations alone do not require students to sit near one another."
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
        "text": "Name and color a zone under Students → Roster tools → Seating zones. Use Room designer to assign seats."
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
        "text": "Creates a classroom HTML view for a selected audience without the editable application. Enable password protection to encrypt the selected classroom data before sending the file."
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
        "text": "Room designer, Saved rooms, Furniture sets and Room audit control room geometry and objects. Preview and audit windows do not change the room; Apply, Restore, or object-edit actions do."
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
        "text": "Open Students → Import → Mapped CSV Import. Map columns, preview rows, choose duplicate handling, optionally create a snapshot, and then apply the import. Canceling before Apply leaves the class unchanged."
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
        "text": "Enter the Google account email, choose Viewer or Editor and select Add person to Drive file. Read the result below the button and check Current Drive permissions. With Send Google notification off, send the file link yourself. Always send the password separately. If an invitation was revoked, check Current Drive permissions. Back up unsaved edits and reopen the latest shared file if Drive reports a revision conflict."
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
        "text": "Confirm the same Google account received access. In Share → Drive classrooms, choose Browse Google Drive, select the shared JSON save, then choose Open classroom. A link alone cannot authorize a newly shared file. If the browser blocks the picker, open the hosted planner in a separate tab."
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
