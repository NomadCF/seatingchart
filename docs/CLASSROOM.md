# Classroom Seating Planner · Classroom edition

Open the [hosted planner](https://nomadcf.github.io/seatingchart/) or download the [portable HTML file](../dist/Classroom-Seating-Planner.html) and open it in a current desktop browser. The portable build works offline for local tasks. A downloaded copy has its own browser storage. Before moving a real class from the hosted site, make an encrypted backup there, then use **Open save or backup** on the welcome screen. Keep the original backup. Older versions do not know about the new furniture fields.

## Start with the task at hand

- **Quick shuffle** works before password setup. Paste one name per line and choose random seats, a single name, or groups. Group size is an upper limit. The picker balances the groups. A temporary list does not change a saved chart or check its rules. Choose **Clear list** or **Back** when finished.
- **Add students** accepts First Last or Last, First, one student per line. Use the grade field for a whole list, or import a file if you have mixed grades and existing student IDs. **Add & seat** shuffles all unlocked placements.
- **Try a sample class** creates a saved example with 24 fictional students in an empty class. Use the class menu to make a separate class for your own roster.
- **Table groups**, **Individual desks**, **Mixed seating**, **Discussion circle** and **Empty room** are editable starting points. For a simple chart, pick **Use 5 × 6 grid**.

## Passwords

Use at least **8 characters** for a new planner or viewer password. A longer passphrase is recommended. Uppercase letters, numbers and symbols are optional. Use the exact password, including spaces, when opening a saved file. Changing the planner password does not change older downloads. The separate screen lock and presentation controls also accept numeric PINs of at least six digits.

## Daily tasks

Select your class, then open **Teaching tools → Daily tasks**. The tiles show counts and the current arrangement. Use them to check that you have the right class before making changes.

| Task | What to do |
| --- | --- |
| Attendance | Mark absences and choose **Save attendance**. Find a student by name or enter a grade, such as **Grade 5**. Adding or removing a guest, generating seats or printing also saves your marks and notes. |
| Seating plans | Save the current chart with a name. After saving a second plan, choose two different plans and select **Compare** to see who moved. **Restore seats only** keeps your furniture in place. **Restore room and seats** also brings back the saved layout. |
| Generate seating | Compare the options, review conflicts and choose **Use option** to apply the selected chart. On a phone, swipe the options sideways. Close the window to keep your current seats. |
| Activity layouts | Choose a starter to make a separate arrangement, or duplicate one you already have. Review the room image and choose **Room designer** to adjust it. Switch between arrangements to reuse them. |
| Station rotations | Place at least two tables, lab benches or activity stations in the room. Select the stops, team source and timing. Choose **Create rotation**, then **Start round**. Select **Next** to advance. Rebuild teams after attendance changes. |
| Testing mode | Check who is seated, choose the minimum spacing and generate a preview. Review the map, warnings and move list. **Apply layout** saves a separate arrangement. Reopen Testing mode and choose **Restore original room** after the exam. |

**During the day**, uncheck an absence when a student arrives. The student gets their usual seat back if it is free. To pause attendance, clear **Use Today mode** and choose **Pause attendance**. **End day** restores the usual seats and clears temporary guests, marks and notes. If you reopen an earlier day, check the date before saving.

Activity layouts, station rotations and testing use a Freeform room. When starting with a grid, you can keep its seating as you move to Freeform or cancel to stay in the grid. If a Freeform room already exists, the planner offers to open it.

## Build the room

1. Open **Room designer**. Drag a piece from the palette or tap the piece and then its location. Use **Room settings** to choose the front wall, canvas dimensions and grid spacing. For a measured drawing and an optional floor-plan image, open **Room measurements**. Canvas units are relative until the room is calibrated.
2. Add walls, a door, windows and aisles. Mark teacher space, then place the teacher desk and whiteboard. Add bookcases, carpets, cushioned seats, plants and lighting. The overlap check is a visual planning aid. Check actual clearances on site.
3. Add desks individually or place a row, pairs, split rows, a horseshoe or a circle with **Add a set of desks**. Choose quantity, spacing and rotation before placing the set. Use Shift-click or the multiple-selection button to move, rotate, duplicate or remove a selection. Arrow keys move the selection by a grid step. Hold Shift for smaller adjustments.
4. Select a table and set its name, shape, capacity, height and accessibility. Press **Apply changes**. Each table has 1 to 16 places. Occupied, locked, reserved or annotated seats are protected when you lower capacity. A copied table starts empty.
5. Select desks or tables and choose **Create zone** to name an area. Use **Groups & rules** for preferences and reservations. **Done** returns to the chart. Changes apply as you work. Undo and redo are available in the header.

## Move a table and its chairs together

1. In **Room designer**, select a table or one of its chairs. Chairs already belong to their table.
2. To include a plant, light or another furnishing, place it in the room first. Choose **Attach an item**. The list puts nearby items first and the preview highlights the table and the chosen item. Choose **Attach item** to confirm. To attach several pieces, use multiple selection, select one table and the pieces, then choose **Attach to** followed by the table name.
3. Drag any attached piece to move the set. Use the rotate button for 15° steps or enter an angle and choose **Apply changes**. Chairs, occupants and furnishings stay in the same positions relative to the tabletop. You can rotate a selection of several tables together.
4. To move an accessory separately, select the table and choose **Detach** beside its name. To add or remove chairs, change **Capacity**. Copying a table gives you its furniture and empty places.
5. If the set cannot move, check for a locked piece and make sure the full set fits in the room. In Freeform, also check for other furniture in the way. Use **Undo** to reverse a move.

In the detailed Freeform view, drag a corner rotation handle, or hold Shift while turning for 15° steps. The square bracket keys also rotate a selection. **Room Studio** previews changes until you choose **Apply room**. Activity layouts preserve the arrangement of each table. Testing mode keeps attached chairs in their positions and checks the spacing.

![Table 3 rotated with four students and a plant selected together](classroom/Table-attachments.png)

## Seat the class

- Select a student, then a desk, a chair or a table with a free place. You can also use the destination list. On desktop, drag from the roster or move a seated student between places. Select two occupied seats to swap them. Select a student and **Lock** to keep that placement on future shuffles.
- In **Students**, choose **Edit** for grade, student ID, notes, access, required surface height, distance and location preferences. Search by name, ID or grade. For example, `grade:5` also finds grade 05. Combine a grade with a surname to narrow the results.
- **Groups & rules → Split into groups** starts from the class or an existing group. Filter by grade or seating need and select the matches. Adjust the resulting teams before creating them. The original group stays intact.
- **Seat waiting** uses the current roster filters. Pick the whole room, one table or a zone. Existing assignments stay in place. **Shuffle seats** uses the entire active roster. Check **Teaching tools → Attendance** for absences and guests.
- The main shuffle matches students to eligible places first, including required front placement, height, access, excluded zones and seat reservations. An accessible place can be a teacher-marked desk or table, a seat in an accessible zone, or one near a designated access area. An unmatched student stays on the waiting list. Aisle, side, distance, location and group preferences are best effort. A teacher can confirm a manual placement that conflicts with a requirement. Review the result before using it.
- **Print & share → Print the room** starts with numbers. Choose names or empty seats, then print or save an SVG. These copies omit private notes, photos used as floor backgrounds, access tags and locks. Check furniture labels for identifying information. Exported images and printed copies are unencrypted.

![The same room and students in the detailed seating view](classroom/Seat-options.png)

## Match groups to tables

For a class of 30 with five tables, you can start with 30 individual desks and make five pods of six. Try this in a draft before changing the class.

1. Open **Teaching tools → Room Studio**. Under **Build**, set **Desks per set** to 6 and choose **Arrange class in table pods**. Locked desks stay put. Move any pods that overlap the teacher desk or other furniture.
2. Under **Zones**, choose **Make a zone for each table**. To make a smaller area, select the desks, name the area and choose **Create from selection**. A desk can belong to more than one zone.
3. Under **Seat**, search by name, ID, grade or group. **Waiting only** shows active students who need a place. Drag a name onto an open desk, select a name and tap a desk, or use the destination list. Select two occupied desks to swap their students. To move a locked assignment, unlock it in **Edit** first.
4. Use **Undo** to reverse one change, **Cancel** to discard the draft or **Apply room** to keep the room and assignments together.
5. Open **Groups & rules → Split into groups**. Choose the whole roster or an existing group. To narrow the list, try `grade:5` and choose **Select matches**. Set the number of groups and adjust team membership using the numbers beside each name.
6. Choose **Match tables** to pair teams with table zones by size. Capacity includes reserved and occupied places. Check the warnings and individual needs, then choose **Create groups**. This keeps the current seating. Generate a new plan and check **Review** to see where each student will sit.

## Find the right tool

**Teaching tools** has a search field and four categories. Try “grade”, “testing”, “Drive” or “rotation”. **Find planner data** looks up actual students, classes, rules, plans and zones. **Commands** also opens with Ctrl+K or Command+K.

| What you want to do | Where to go |
| --- | --- |
| Switch between Grid and Freeform or adjust layout controls | **Room designer → Room views** |
| Position desks, arrange pods and preview changes | **Teaching tools → Room Studio** |
| Manage individual placements, locks and swaps | **Seating chart → Seat options** |
| Import a class or search an existing roster | **Students → Import** or **Roster tools** |
| Review needs, create subgroups or manage room areas | **Groups & rules** |
| Check attendance or switch the room for an activity | **Teaching tools → Daily tasks** |
| Check conflicts or compare seating scenarios | **Review → Full report** or **Planning tools** |
| Present the chart, save a backup, export or print | **Print & share** |

The sidebar stays available as you move between tasks. On a phone, tap the menu at the upper left. **Chart** takes you directly to the current seating chart. If a grid and a separate Freeform room are already saved, switch to the room you want in **Room views** before editing it. Restricted accounts continue to use the controls allowed by their access profile.

![Search and category filters in Teaching tools](classroom/Teaching-tools.png)

## Implementation and verification

The classroom shell and interaction code live in `src/scripts/classroom.js`, the seating and furniture model in `classroom-engine.js`, and the SVG renderer in `classroom-floor.js`. The editor shares the original class records, encrypted storage, undo system, rule review, advanced workflows and import/export code. Version 7.2.3 is the compatibility baseline. This edition intentionally has one interface palette.

The browser suite includes desktop Chromium and emulated mobile Chromium. It checks named controls from the original Grid, Freeform, review, sharing and presentation workflows. New cases cover capacity, drag and tap placement, height, accessibility, filtered placement, print privacy, undo, encrypted reopening and narrow layouts. Furniture checks compare positions, orientation and student assignments across keyboard moves, pointer rotation, duplication, accessory dragging, saved layouts and Room Studio. A separate migration check used an encrypted class created by revision `62ce2d5`. Names, IDs, grades, private notes, seating requirements, placements, lock state, zone, group and seat geometry were checked across the upgrade.

Test signed-in integrations, physical touch devices, other browsers and district-specific imports in your environment before a production rollout. Accessibility tags record a teacher's assessment. The program cannot certify the physical room.

## Build and test

See the [build instructions and release checks](../README.md#build-and-test) for the hosted and portable editions.
