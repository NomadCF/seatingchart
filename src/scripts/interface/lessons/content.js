  // Each step points to a real classroom action. The same text is searchable in Help.
  const pageLessons = {
    chart:'manual-seating', design:'freeform-room', students:'class-roster',
    groups:'groups-rules-zones', shuffle:'quick-shuffle', review:'best-fit-seating',
    tools:'teaching-tools', share:'print-share'
  };
  function step(page, action, title, body) {
    const selectors = action.split('|').map(key => '.#['.includes(key[0]) ? key : `[data-cp="${key}"]`);
    return {page,selectors,title,body};
  }
  const tools = (action,title,body) => step('tools',action,title,body);
  const names = step('students','add','Add students','Paste one name per line in First Last or Last, First order. Add only leaves them waiting. Add & seat places them in the current room.');
  const needs = step('students','[data-cp^="needs-"]|add','Set individual seating needs','Choose Needs beside a student, or add a name first. Reopening saved needs rechecks the room. Compare options shows possible moves. Review everyone affected, then choose Save & move.');
  const layout = step('design','templates','Start with a layout','Choose Layouts for individual desks, table groups, mixed seating, a circle or an empty room. Replacing a room clears placements. Save a plan first if you want to come back.');
  const furniture = step('design','kit-table','Place a table','Drag a table onto the floor, or tap the table and then its destination. Select it to set 1–16 places, height and access. Apply changes to update the chairs.');
  const seating = step('chart','[data-pupil]|add','Choose a student','If the roster is empty, start with Add students. Choose a name and then an open desk or a table. Dragging a student to the floor works too.');
  const review = step('review','nav-chart','Check the seating chart','Review lists students waiting and conflicting placements. Choose Assign seats to adjust the chart. Check access and walking space in the actual room.');
  const print = step('share','printOptions','Choose what to print','Open All print options. Choose the audience, fields, paper and scale. Check the preview, especially names and notes, before printing or saving a PDF.');
  const save = tools('save','Keep a backup','Save & backup lets you choose a file, download selected data or restore a copy. Keep the encryption key separately. Browser-only saves can disappear if the device is cleared.');
  const plans = tools('plans','Save a seating plan','Name a plan before making changes. Compare two plans to see moves. Restore assignments to keep the current room, or restore the room as well.');
  const lessons = [
    ['quick-start','Start here','Quick Start','Follow one class from roster to backup.',[names,needs,layout,furniture,seating,review,print,save]],
    ['class-roster','Students','Build and update a roster','Add names, reconcile a file and find one student.',[
      names,step('students','import','Import a roster','Use Import to map names, IDs and grades. Inspect the preview and check for duplicate IDs before applying a merge or replacement.'),
      step('students','#cpRoster','Find a student','Search by name, ID or grade. Enter grade:5 to see only grade 5. Use Edit for names, IDs and notes. Clear the search to see everyone.'),needs,
      step('students','section-students','Manage enrollment','Roster tools lets you edit records or archive students who have left. For a temporary absence use Attendance instead.')
    ]],
    ['student-needs','Students','Seating needs','Set access, height, location and distance preferences.',[
      needs,step('students','#cpRoster','Review preferences and requirements','Front, side, aisle and teacher preferences help rank seats. Requiring a front area, specific desk height or ADA-marked seat restricts which seats qualify. Select preferred or excluded zones when needed.'),
      step('design','kit-seat','Match the furniture','Select a desk or table to set its surface height. Mark it accessible only after checking it in the room. Apply changes, then check Review.'),review
    ]],
    ['freeform-room','Room designer','Design the room','Arrange furniture, desk sets and attached items.',[
      layout,step('design','deskSet','Place a desk set','Choose a pattern, count and spacing. Set the angle and tap an open spot on the floor. For individual furniture, drag a picture or tap it and tap the floor.'),furniture,
      step('design','multi','Move items together','Select multiple items to work with a set. Select one table and nearby furniture, then Attach. Chairs and attached items move and rotate with the table. Detach an item to move it separately.'),
      step('design','snap','Fine-tune the floor','Toggle Snap to grid for even spacing. Select furniture to change size or rotation. Arrow keys nudge a selection. Use Undo if you move the wrong piece.'),
      step('design','roomTools','Measure or try a draft','Use Room tools for dimensions, the front of the room, zones, saved rooms and spacing checks. Arrange a draft lets you try bulk changes. Apply room keeps them and Cancel discards the draft.'),
      step('design','advanced-room','Advanced room editing','Open the advanced room editor for detailed editing using the current room. Return to the simple designer without replacing the layout.'),
      step('design','nav-chart','Return to the chart','Choose Done. The chart uses the room you just edited. Switch between names and numbers or fit the room to the screen.')
    ]],
    ['manual-seating','Seating chart','Place, swap and lock students','Use the roster and the floor together.',[
      seating,step('chart','#cpFilter|add','Find a suitable place','Filter by name, ID or grade and choose Waiting only. Select a student to see Needs or use the destination list. Choose Seat waiting to fill eligible places.'),
      step('chart','#cpPaper|layout-rows','Move, swap or lock','Choose a layout if needed. Select a seated student, then an empty desk to move or an occupied place to swap. Choose Lock to keep a placement during shuffles, Unlock to move it or Unseat to return it to the list.'),
      step('chart','seatTools|add','Use seat options','Open Seat options → Seating priorities to rank preferences. Required needs and locks come first. In Needs, review group rules. Prefer to sit near and Keep apart from update both students’ lists.'),review
    ]],
    ['random-seating','Seating chart','Shuffle the class','Shuffle assignments or fill only empty seats.',[
      plans,step('chart','assign|add','Shuffle seats','Choose a Fill order and lock students who must stay put. Every other seat leaves gaps. Zigzag offsets every second row. Choose Shuffle seats, then review who would wait before using skipped desks.'),
      step('chart','fill|add','Fill remaining places','Use Seat waiting for students without a seat. Filter by grade or group and check the count before placing them. Existing placements stay put.'),review
    ]],
    ['quick-shuffle','Quick shuffle','Pick names and teams','Work with a temporary list without changing the roster.',[
      step('shuffle','#cpNames','Prepare a list','Use class copies the current names. Paste one name per line to use a different list. The results do not change saved placements.'),
      step('shuffle','one','Pick a name','Pick one chooses a person at random. Random seats gives the list a new order.'),
      step('shuffle','teams','Make groups','Choose the group size, then Make groups. Copy any results you want to keep before clearing the list or leaving Quick shuffle.')
    ]],
    ['best-fit-seating','Review','Compare seating options','Generate candidates and check conflicts.',[
      review,step('review','generate','Compare plans','Generate options for the current students and desks. Inspect each candidate for unseated students and unmet rules. Apply only the candidate you want to use.'),
      step('review','intelligence','Investigate a conflict','Open Planning tools to compare scenarios or investigate seating conflicts. Review proposed changes before applying them.'),
      step('review','advanced-review','Read the full report','Use Full report for details on assignments and rules. Return to the chart to move students or change their needs.')
    ]],
    ['groups-rules-zones','Groups & rules','Groups, rules and zones','Keep students together or apart and reserve areas.',[
      step('groups','section-rules','Edit group rules','Choose members and a rule, such as sitting together or apart. Give each group a recognizable name and check for conflicting rules.'),
      step('groups','section-manager','Groups & zones','Open the membership editor to move students into groups and connect groups to seating zones.'),
      step('groups','zones','Define seating zones','Create a named area and assign seats to it. Use zones to reserve places for groups or set individual preferences and exclusions.'),
      step('groups','split','Split into groups','Choose a class or subgroup, set the group size or number, and check the proposed teams before using them.'),needs,review
    ]],
    ['teaching-tools','Teaching tools','Find daily tools','Use search, categories and daily tasks.',[
      tools('#cpToolSearch','Search for an action','Type a task, such as attendance, grade or testing. Select a category to narrow results. Clear the search and choose Everything to see the full list.'),
      tools('filterTools-0','Prepare for today','Check the class name and attendance count at the top. Open Daily tasks for attendance, seating plans, lessons and stations. Choosing a filter only changes the list of tools.'),
      tools('filterTools-week','Plan this week','Save the current seating plan, prepare lesson setups and check group rules before generating new seats. Use Station rotations to organize rounds.'),
      tools('filterTools-month','Review this month','Take a snapshot, review roster changes and seating needs, then check the seating report. Open Periods & schedules for rotation and fairness. Save a separate backup.'),
      tools('filterTools-term','Start a quarter, trimester or semester','Back up the planner. Use Reuse a class to choose the roster and room to copy, or create a linked period for another class in the same room. Verify the destination before importing students.'),
      tools('filterTools-year','Start a new school year','Keep a backup of the previous year. Open Periods & schedules, enter the new class and year, check New school year options, then choose Start new year. Review the empty roster before importing.'),
      tools('today','Take attendance','Mark absences or add a guest for today. Review who is present before changing seats. End the session to return to the regular class.'),plans,
      tools('generate','Generate seating','Compare several seating candidates against your rules and apply the best fit. Save a plan before replacing assignments.'),
      tools('activities','Change activities','Save the current arrangement, create a layout for another activity and compare it before switching. Fixed room features are shared.'),
      tools('rotations','Rotate stations','Choose stations, teams and round length. Review where each group starts. Start the timer and use the round controls to advance.'),
      tools('test','Prepare for testing','Choose the required spacing and check which places remain usable. Review the preview and capacity before applying any changes.')
    ]],
    ['today-mode','Teaching tools','Attendance and guests','Keep temporary changes separate from enrollment.',[
      tools('today','Start the day','Open Attendance. Confirm the date, mark absences and add guests. Keep temporary notes with the session.'),
      step('students','today','Update attendance','Reopen Attendance from Students to change who is present. End the day when the regular roster should be active again.'),seating
    ]],
    ['save-recover','Save & backup','Save and recover','Protect changes and restore selected data.',[
      plans,tools('snapshot','Take a snapshot','Create a restore point before bulk edits. A snapshot stays with the planner data, so also keep a separate backup.'),save,
      tools('save','Restore or change reminders','Check the class and scope before restoring. If you turned off the safer-save prompt, select Remind me to save a copy outside this browser in Save & Backup Options to turn it back on.')
    ]],
    ['print-share','Print & share','Print and share safely','Select a suitable view for each audience.',[
      step('share','audience','Project or prepare a substitute copy','Choose the audience first. Preview the student view before projecting. For a substitute, review allowed fields and use a separate encrypted copy. Close the display when finished.'),
      step('share','drive-connect|drive-shared','Check your Google account','Connect here to browse without changing where you save. For automatic storage use Save & backup in the navigation menu. Connecting there saves all classes immediately and puts your email in new filenames.'),
      step('share','drive-shared','Open an invitation','Sign in with the invited account. Search by owner or paste the Drive link and choose Find file. If missing, choose Browse Google Drive → Shared with me. Check the file, save your current work, then choose Open classroom and use the password from the sender.'),
      step('share','drive-files','Find your own planner','Choose Switch file on the chart, then a Personal or Shared card. Returning reloads the latest Drive file. Your personal password still protects Settings. Locking clears quick access.'),
      step('share','drive-invite','Invite to this workspace','Check that the entire file can be shared, including notes and history. Choose Viewer or Editor and enter the address. Save and invite creates the first encrypted Drive file. Send the password separately.'),
      step('share','drive-copy','Share only what you intend','Choose a classroom or all active classrooms. Personal settings stay private. Review student counts, identifiers and notes. Enter a new password twice. Choose Invite to copy, then open the copy yourself to work together. Changes stay separate from your main file.'),
      step('share','team-log','Review class history','Search by author or activity. Check the time and affected fields. Use Undo this move only when still available. Use comments and reservations to coordinate edits. This device labels offline activity.'),
      step('share','drive-team','Follow edits','Open the same file on both devices with live checks enabled. Keep autosave on. In a visible tab, saved changes are checked every two seconds. Editors can see who else is working. Read-only accounts cannot announce their presence.'),
      ...(APP_CONFIG.district.rosterPrint?[step('share','rollCall','Emergency roster','Confirm the classroom and date. Review absences and temporary guests, then print the roster and keep the paper secure.')]:[]),
      step('share','advanced-share','Presentation and collaboration','Choose the dashboard tool for presenting, sharing or checking Drive activity. Review conflicts before accepting incoming edits. Use a restricted copy for anyone who should not see the full file.'),
      step('share','print','Print the room','Use Print the room for a floor plan. Review the names shown, print a copy or download an SVG.'),print,
      step('share','safe','Limit shared details','Choose Safe sharing and review the fields for the intended audience. Check that private information is excluded before exporting.'),
      step('share','export','Export data','Choose a list, report or image and check the selected class and fields. Keep files containing student information in an approved location.')
    ]],
    ['security-privacy','Settings','Security and privacy','Set a key, lock the planner and present safely.',[
      tools('settings','Protect your data','In Settings, open Security. Keep the encryption key in a safe place. A Settings password, Lock PIN and Presentation PIN serve different purposes.'),
      tools('settings','Plan for a shared device','Set the auto-lock interval. Use Lock planner before stepping away. Check that you can unlock the planner before relying on these settings.'),
      step('share','advanced-share','Present to the class','Use Presentation for a classroom display. Review visible names and notes before projecting. Exit presentation before editing the roster or seating.')
    ]],
    ['drive-collaboration','Save & backup','Share a Drive file','Choose access and handle updates from colleagues.',[
      save,step('share','drive-copy','Create a separate team file','Choose a class, omit private details and use a new password. Use Invite to copy and open that same copy to work together. Your original is independent.'),
      step('share','drive-shared','Accept an invitation','Connect the invited Google account. Paste the link or choose Browse Google Drive and select Shared with me. Verify the owner and save your current planner before opening. Ask the owner for the shared password separately.'),
      step('share','drive-invite','Share a whole workspace','Check the file and recipient, then choose Viewer or Editor. Save and invite handles the first save. Expand the additional options to limit available tools.'),
      step('share','drive-team','Check who is here','Leave live checks on in the same Drive file. Recent editors show their activity. Read-only viewers cannot post updates.'),
      step('share','advanced-share','Check for conflicts','If a colleague changed the same file, compare versions, review each conflict and confirm the merge. Keep a backup before reconciling multiple changes.')
    ]],
    ['google-connections','Save & backup','Google Drive and Classroom','Connect storage or import a class when enabled.',[
      tools('settings','Connect your account','Open Settings and select the Google connection. Use the correct school account and review requested access. Availability depends on the site configuration.'),
      tools('import','Bring in a roster','Choose the available Classroom or file source. Select the class, compare IDs and preview changes before updating the roster.'),save
    ]]
  ];
  // Use the same labels and actions as the directory, including its optional tools.
  const walkthroughs={
    lessons:'Save the current plan first. Pick a lesson, review its seating and jobs, then confirm the students and instructions before applying.',
    daily:'Check who is present. Choose partners or jobs, preview the result and remove private fields before printing desk labels or a substitute sheet.',
    directory:'Find a student by name or grade. Review linked enrollments before transferring or editing a profile so other classes keep the correct details.',
    periods:'Choose the source period and a destination. Review shared room geometry separately from student assignments before linking or rolling over.',
    import:'Select the source and map its columns. Resolve duplicate IDs in the preview and review additions and removals before accepting changes.',
    'section-students':'Search or filter by grade. Open a profile and verify the class before editing it. Archive a student to retain a recovery path.',
    'section-requirements':'Choose a student and set physical access requirements first. Add preferences, save and review any proposed seat changes or conflicts.',
    needOrder:'Move the most important preferences to the top. Save the order and review unmet needs after generating seats.',
    'section-rules':'Choose the students or group. Set who should sit together or apart, then check the chart for unresolved conflicts.',
    'section-manager':'Choose a group or zone. Review its membership and move students into the intended area. Check capacity before placing students.',
    split:'Choose the roster or subgroup, enter the target size and review the generated teams before using them.',
    'section-review':'Review waiting students, duplicate entries and available seats. Return to the affected roster or room control to correct each issue.',
    classes:'Check the active class before creating, copying or renaming a class. Back up the planner before removing a class.',
    connections:'Choose an approved source. Check the course and enrollment mapping in the preview before syncing the roster.',
    'nav-shuffle':'Use the current roster or type one name per line. Choose a random name, seats or teams and review the results before copying.',
    add:'Enter one name per line. Choose Add to leave students waiting or Add & seat to place them immediately.',
    studio:'Try a layout in the draft. Review moved objects, capacity and affected assignments before applying it to the room.',
    savedRooms:'Choose the room template and compare dimensions. Review which existing seats will move before replacing a layout.',
    presets:'Select a furniture arrangement and check capacity. After inserting it, move or rotate the set and check for overlap.',
    clearances:'Set the drawing scale first. Compare aisle widths in the desired unit and verify measurements in the physical room.',
    library:'Choose an item design and inspect artwork and labels for identifying details before exporting or importing a design file.',
    audit:'Review flagged items. Return to the designer to separate overlapping objects and check the room again.',
    zones:'Select a seating area, assign a group and compare available places with the number of students who need the zone.',
    twin:'Enter the physical room dimensions. Confirm units before interpreting furniture sizes and walking distances.',
    'advanced-review':'Review unmet needs and waiting students. Correct the roster, room or assignments, then check the report again.',
    intelligence:'Compare scenarios against current needs. Review which students would move and keep a backup before applying a repair.',
    'nav-design':'Add desks or tables. Attach chairs, set capacity and rotate the set. Select Done to return to the same classroom.',
    'nav-chart':'Choose a student and an available desk. Review conflicts before swapping assignments. Lock seats that should stay fixed.',
    'advanced-share':'Choose the display or collaboration tool for your audience. Check visible fields and file scope before sharing.',
    printOptions:'Select the audience and choose the fields to include. Check the preview for names, notes and page breaks before printing.',
    safe:'Choose an audience preset. Inspect each included field and remove any identifying details that the recipient does not need.',
    export:'Confirm the class, scope and format. Preview the selected fields, then store the downloaded file in an approved location.',
    save:'Download an encrypted backup or connect storage to save all classes now. Verify the save status. Keep the password separate.',
    snapshot:'Capture a named restore point before a large change. Also save an external backup in case this browser is cleared.',
    packs:'Select reusable items, inspect labels and artwork and preview the contents before importing a pack into your planner.',
    workspace:'Pin frequently used actions and adjust the display. Check the layout at your normal screen size before leaving.',
    recovery:'Check the class, date and pending changes. Download a backup before restoring a version or deleting old copies.',
    settings:'Unlock settings, choose the section and review the effect of storage, password and idle-lock changes before saving.',
    guides:'Choose a lesson or search the reference by task. Use practice mode for fictional students where available.'
  };
  const directorySteps=lessons.find(([id])=>id==='teaching-tools')[4];
  for(const [,actions] of Classroom.tools())for(const [action,title,note] of actions){
    if(!directorySteps.some(s=>s.selectors.includes('[data-cp="'+action+'"]')))
      directorySteps.push(tools(action,title,walkthroughs[action]||note));
  }
  const LESSONS = lessons.map(([id,category,title,summary,steps])=>({
    id,category,title,summary,
    practiceSupported:steps.some(s=>['students','groups','design','chart','review'].includes(s.page)),
    steps:steps.map((s,index)=>({...s,id:id+'-'+index}))
  }));
