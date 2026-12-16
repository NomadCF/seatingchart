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
  const save = step('share','save','Keep a backup','Save & backup lets you choose a file, download selected data or restore a copy. Keep the encryption key separately. Browser-only saves can disappear if the device is cleared.');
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
      step('share','save','Restore or change reminders','Check the class and scope before restoring. If you turned off the safer-save prompt, select Remind me to save a copy outside this browser in Save & Backup Options to turn it back on.')
    ]],
    ['print-share','Print & share','Print and share safely','Select a suitable view for each audience.',[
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
      save,step('share','advanced-share','Share with a colleague','Connect Drive first. Open collaboration, check the file and recipient, then choose viewer or editor access. Restrict available tools to what the recipient needs.'),
      step('share','advanced-share','Check for conflicts','If a colleague changed the same file, compare versions, review each conflict and confirm the merge. Keep a backup before reconciling multiple changes.')
    ]],
    ['google-connections','Save & backup','Google Drive and Classroom','Connect storage or import a class when enabled.',[
      tools('settings','Connect your account','Open Settings and select the Google connection. Use the correct school account and review requested access. Availability depends on the site configuration.'),
      tools('import','Bring in a roster','Choose the available Classroom or file source. Select the class, compare IDs and preview changes before updating the roster.'),save
    ]]
  ];
  const LESSONS = lessons.map(([id,category,title,summary,steps])=>({
    id,category,title,summary,
    practiceSupported:steps.some(s=>['students','groups','design','chart','review'].includes(s.page)),
    steps:steps.map((s,index)=>({...s,id:id+'-'+index}))
  }));
