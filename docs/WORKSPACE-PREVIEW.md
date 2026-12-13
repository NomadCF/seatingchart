# Classroom Seating Planner · Studio preview 3

This development build starts from NomadCF/seatingchart revision 62ce2d593b29cb1995384362775e71e1979a1f88 (7.2.3). The hosted app is unchanged. This preview stores two additional optional Freeform settings for illustrated rooms and desks removed from the room. Older releases may discard them. The title and build-channel metadata identify the preview.

## Try the preview

Open `dist/Classroom-Seating-Planner.html` in Chrome or Edge. Start with a sample roster and a new passphrase. A downloaded file uses a different storage context from the hosted site. To try an existing class, download an encrypted backup from the original planner and open a copy using **Open save or backup**. Retain the original file. Use a separate browser profile for testing. Keep test copies disconnected from live shared files.

1. Select **Add student** or **Import roster**. Try entering a duplicate ID. The new form keeps the existing record intact.
2. Open **Overview**. The next step reflects the active roster and available seats. Click the miniature map to design the room. The map includes desk orientation and furniture, with names, notes and floor-plan photos omitted.
3. Use **Seat Students** to place students or generate options. Check **Review** before distributing the result.
4. Use **Save & Share** to back up the editable file, create audience-specific output, or manage Drive access.
5. Press Ctrl+K or Command+K to find tools. Try “packs planner” or “roster Microsoft”. Activity layouts, testing and rotations require a Freeform room.

## Try a classroom with five tables

1. Open **Overview → Room studio** with the default 30 desks. Choose six desks per set and **Arrange class in table pods**. This moves unlocked desks and keeps students in their seats. Locked desks remain fixed. Review red outlines for overlaps near existing fixtures.
2. Drag in a board, rug, bookshelves or a teaching station. On touchscreens, tap an item and then tap inside the room walls. Select a whole pod to move or rotate it. Double tap a single piece to edit dimensions, or use **Box select** for part of the room. Use **Undo** to reverse a change. **Cancel** discards the draft.
3. Under **Zones**, choose **Make a zone for each table**. You can also select desks, enter a zone name and choose **Create from selection**. Desks can belong to multiple zones. Use **Apply room** to commit to Freeform. A switch back to a smaller Grid asks before replacing its pattern.
4. In **Overview → Split into groups**, choose the roster or an existing group. Search for a name, ID, grade or a combination such as `grade: 5 Green`. Use seating needs and attendance to narrow the list. **Select matches** adds the filtered students to your selection. **Clear selection** resets it.
5. Set the group count and rule, then use the number next to each student to move them between teams. Assign an optional table zone to each team. Use **Match tables** to assign the proposed groups to numbered table zones by size. Capacity warnings account for overlapping zones. The count includes reserved and occupied desks, so check individual seating needs separately. **Rebalance** redistributes students in roster order. Adding a student to an existing selection preserves manual moves whenever the group count stays the same. **Create groups** keeps earlier groups and placements. Use **Seat Students** and **Review** to generate and check a seating plan.

## Seat students directly in the illustrated room

Open **Room studio → Seat**. Filter by group, name, grade or ID. **Waiting only** shows active students who still need a place. Archived students and today’s absences are excluded. Drag a student onto an open desk, select their name and tap the desk, or choose a desk from the list. Selecting two occupied desks swaps their students. The selected student can also return to the waiting list. A waiting student cannot replace a seated student. Unlock a desk in **Edit** before changing a protected assignment.

Check **Seating alerts** while you work. Seats remain editable for subsequent generation unless you lock them in **Edit**. The room and student moves share a single draft with undo and redo. Choose **Apply room** to save changes to the active class. The initial Grid conversion fits the room to the screen. Use the zoom slider for details or **Room art** to return to classic tiles. **Seat Students → Room studio** reopens the illustrated seating view for a Freeform class.

## Engineering scope

Room studio, the group builder, the overview and the sharing destination have new modules. The shell, onboarding, roster, search, filters, grid sizing and command navigation were revised in place. The existing seating engine, encryption, browser storage, Google adapters, printing, Freeform tools and other specialist modules remain in use. This is an incremental rewrite. It does not establish full feature parity or certify production readiness.

| Area | Verification | Remaining work before replacing the hosted version |
| --- | --- | --- |
| Setup and roster | Fresh start, validation, search/filter combinations, CSV navigation | District exports, multilingual names, large rosters and saved profiles |
| Room and seating | Grid and Freeform counts, linked seats, absences, physical pods, layout switching | Manual drag and drop on physical tablets, large rooms and full class generation |
| Advanced tools | Digital Twin, activities, testing, stations, Planner Packs, interoperability and Classroom Intelligence browser checks | Full teaching session with classroom hardware |
| Local data | A 7.2.3 sample retained its private note, seating requirement and placement. A new encrypted chart reopened in a fresh tab | Additional legacy versions, interrupted writes, reload across tabs and recovery packages |
| Sharing | Export and Drive check dialogs, audience controls retained | Signed-in Google Drive and Classroom, concurrent editing, permissions and printed output |
| Appearance | Chromium desktop and mobile emulation, narrow laptop sizing | Safari, Firefox, assistive technology, alternate themes and real phones |

In a separate offline check, the standalone HTML accepted 30 sample students, kept 30 distinct assignments after a Freeform to Grid round trip, and matched five groups of six to five numbered table zones.

The browser tests in `tests/browser/studio.spec.mjs` exercise draft changes, grade search, group subdivision, table capacity, zone links and grid conversion. The `views-v723` test compares visible named controls against a sample from 7.2.3 in Grid and Freeform, plus the menu and presentation. The new Setup navigation replaces duplicate controls. The comparison checks presence only. It does not exercise every command.

## Build and test

Use Node 24 or newer. Run these commands from the project root.

```sh
npm install
npx playwright install chromium
npm run build
cp dist/Classroom-Seating-Planner.html index.html
npm test
npm run test:browser
```

Edit the template and modules in `src`. The build generates the portable file. The parity check verifies that the hosted HTML matches it. Use a separate staging origin for PWA testing. OAuth requires the approved origin and client configuration. Read the deployment and data-handling documentation before any rollout.
