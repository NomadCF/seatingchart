# Editing the seating planner

## Release evidence

For 13.4, [sample rules](../tests/browser/sample-rules.spec.mjs) checks the original Mia and Ethan move in an existing room, valid group restrictions, recovery and generation. [Preference matching](../tests/browser/preference-matching.spec.mjs) checks single and coordinated moves, locks, separation and one count per pair. The fill tests below check spacing in all room orientations and compare capacity with generator and review results. Exercise a rejected stale plan and undo an accepted plan with protected notes enabled. The previous-release test now includes 13.3.0.

For changes to seating and peer rules, run the following checks on both desktop and mobile. The numbers refer to [the permanent requirements](../AGENTS.md).

| Checks | Evidence to verify |
| --- | --- |
| 1, 2, 6 | [Fill order](../tests/browser/fill-order.spec.mjs) exercises all four room orientations, absent students, holds, full-room cycles, the generator and stale options. [Separation](../tests/browser/priority-separation.spec.mjs) checks required desks, priority changes and immovable students in both the editor and repairs. |
| 3, 7, 8 | [Reciprocal needs](../tests/browser/reciprocal-needs.spec.mjs) checks preview, cancel, save, undo, archive restoration and stale edits. [Fill settings](../tests/browser/fill-settings.spec.mjs) verifies read-only and stale controls. |
| 4, 9 | Fill settings checks a reduced copy with synthetic markers. [Priority settings](../tests/browser/priority-settings.spec.mjs) simulates Drive conflict resolution. Reciprocal needs migrates one-sided rules. The encrypted release cases include 13.2.0. |
| 5, 10 | Rebuild both outputs and run the commands below. Keep the cases for the crowded accessible desk, a locked endpoint, two movable classmates and a full room requiring a chain of moves. |

The [change review tests](../tests/browser/change-review.spec.mjs) and [Drive tests](../tests/browser/drive-thirteen.spec.mjs) cover the five defects found after 12.0. Run the [release scenarios](../tests/browser/release-thirteen.spec.mjs) against both layouts. They check keyboard focus, visual stability after changing pages, randomized swaps and undo, recovery transaction races, a ten-copy merge simulation and offline migration of a synthetic encrypted 12.0.0 classroom. Run from a Git checkout with full history. The migration test opens the pinned public 12.0.0 portable release offline to create a fictional encrypted save in memory. No classroom file is checked in.

Use `npx playwright install --with-deps firefox webkit msedge` and `npx playwright test -c playwright.compat.mjs` for the additional compatibility checks. These run on pushes and pull requests to main. Tablet emulation does not certify a physical iPad. Record tests with real accounts and hardware separately, including a full-day session, dropped connectivity, session expiry and screen reader navigation.

## Every change

Follow the [ten permanent requirements](../AGENTS.md) and include evidence in the [pull request](../.github/pull_request_template.md). Use synthetic data. Exercise both an allowed edit and a refused edit, then check the resulting classroom after undo or reload. See [cross-feature cases](../tests/browser/release-twelve.spec.mjs).

For a district build, review [deployment defaults](../src/scripts/core/district.js) before assembling. These values ship in a public file. Never include passwords, keys or personal data. Exercise print, attendance and recovery with limited roles. Rebuild both outputs, run `npm test` and `npm run test:browser`, then verify the portable file offline. With two test Google accounts, confirm that a stale writer cannot replace a newer shared revision and that loss of edit access stops saving.

Make changes in [src](../src). From the repository root, run `npm run build` with Node.js 24 or newer. The build uses Node's built-in modules. It checks the source, release versions, schemas, install assets and documentation before writing either file.

| Generated file | Where it runs |
| --- | --- |
| [index.html](../index.html) | GitHub Pages. Keep the web manifest, app icons and service worker alongside it. |
| [Classroom-Seating-Planner.html](../dist/Classroom-Seating-Planner.html) | A single downloadable file for offline classroom tasks. Google services still need a connection. |

Both files contain the same HTML, CSS and JavaScript. Keep them in Git with the source. The browser loads the finished page without fetching anything from `src`.

## Keep shared features together

- Use the furniture definitions in [studio-model.js](../src/scripts/room/studio-model.js) and the SVG symbols in [classroom-floor.js](../src/scripts/room/classroom-floor.js) for both editing surfaces.
- Maintain classroom routes in [navigation.js](../src/scripts/interface/classroom/navigation.js) and tool descriptions in [tools.js](../src/scripts/interface/classroom/tools.js). The help directory reads those descriptions.
- Edit [lesson steps](../src/scripts/interface/lessons/content.js) to change a walkthrough and its searchable instructions together. Each target must be visible on desktop and mobile. Provide an alternative for a class with no roster.
- The current editor always writes a room with movable objects. Cells are retained for old files and seat calculations. Keep schema versions independent of the app version.

## Where to edit

For changes to the classroom, start with the [floor renderer](../src/scripts/room/classroom-floor.js).

| Area | Starting points |
| --- | --- |
| Startup and shared state | [Configuration](../src/scripts/core/config.js), [state](../src/scripts/core/state.js), [initialization](../src/scripts/core/initialize.js), [startup](../src/scripts/core/start.js) |
| Classroom interface | [Shell](../src/scripts/interface/classroom.js), [navigation, rendering and actions](../src/scripts/interface/classroom), [screen styles](../src/styles/classroom) |
| Students and groups | [Roster and groups](../src/scripts/students/roster-and-groups.js), [CSV import](../src/scripts/students/csv-import.js), [student editor](../src/scripts/students/editor.js), [dialogs](../src/html/students) |
| Seating | [Classroom engine](../src/scripts/seating/classroom-engine.js), [rules](../src/scripts/seating/rules.js), [seat actions](../src/scripts/seating/seat-actions.js), [candidate generation](../src/scripts/seating/generate-candidates.js) |
| Room designer | [Furniture and attachments](../src/scripts/room/furniture-and-attachments.js), [drawing](../src/scripts/room/classroom-floor.js), [drafts](../src/scripts/room/room-studio.js), [catalog](../src/scripts/room/studio-model.js), [older room conversion](../src/scripts/room/layout-switching.js) |
| Daily tasks | [Attendance, plans and activities](../src/scripts/teaching), [dialogs](../src/html/teaching), [styles](../src/styles/classroom/daily-tasks.css) |
| Security | [Encryption](../src/scripts/security/encryption.js), [credentials](../src/scripts/security/credentials.js), [locking](../src/scripts/security/page-lock.js), [dialogs](../src/html/security) |
| Saving and restoring | [Autosave](../src/scripts/storage/autosave.js), [backups](../src/scripts/storage/backup-integrity.js), [restore](../src/scripts/storage/selective-restore.js), [undo](../src/scripts/storage/undo-redo.js) |
| Integrations | [Drive](../src/scripts/integrations), [Google Classroom and district connections](../src/scripts/integrations/district.js), [roster formats](../src/scripts/integrations/roster-adapters.js) |
| Printing | [Options dialog](../src/html/printing/options.html), [room map](../src/scripts/printing/room-map.js), [PDF](../src/scripts/printing/pdf.js), [SVG](../src/scripts/printing/svg.js) |
| Detailed workspace | [Panels and menus](../src/html/workspace), [events](../src/scripts/interface/events.js), [base rules](../src/styles/base), [priority rules](../src/styles/priority) |
| Help | [Topics](../src/scripts/interface/help-topics.js), [guided lessons](../src/scripts/interface/lessons), [teacher guide](CLASSROOM.md) |

## Adding or moving a file

The [HTML template](../src/index.template.html) controls page structure. The [manifest](../src/manifest.json) sets script and stylesheet order. Each file belongs in one place in the build. Editing an existing file needs no manifest change.

- **HTML** goes in `src/html`. Put a line such as `<!-- @include:students/edit.html -->` in the template where the markup belongs. Keep the indentation in the fragment.
- **Shared JavaScript** goes in `src/scripts`. Add its path relative to that folder to `scriptFiles`. Keep configuration first, dependencies before their callers and `core/start.js` last. The scripts share a single classic browser script. Use complete statements and end each file with a newline.
- **Private JavaScript** belongs inside its parent function. Use a line such as `// @include:printing/room-map.js` inside the parent script. The build inserts the referenced code at that line, keeping access to private variables. Only the parent goes in `scriptFiles`. To find a fragment's parent, search `src/scripts` for its include line. Includes are one level deep.
- **CSS** goes in `src/styles`. Add the relative path to the appropriate `styleBundles` list. Keep rules complete and preserve cascade order. The template supplies the two existing layer wrappers. The workspace, Room Studio and Classroom sheets follow them.

The [assembler](../tools/assemble.mjs) rejects duplicate, missing and unused inputs. It parses each JavaScript file and the combined script to catch syntax errors and conflicting declarations. The [release checks](../tools/release.mjs) verify version and feature requirements.

## Before publishing

1. Run `npm run build` to generate both copies, then `npm test` to compare them with a fresh assembly and exercise the [build tests](../tests/build.test.mjs). The comparison leaves both files untouched, so a stale copy fails CI.
2. Run the [browser tests](#browser-tests) for classroom behavior. Use fictional rosters for manual checks. Verify both the hosted page and a downloaded file when changing storage or startup.
3. Review the source changes with `git diff -- src` and check for new files with `git status --short`. Commit the source, tests, documentation and any changed HTML outputs together. A source reorganization that preserves every byte leaves the generated files unchanged.

## Browser tests

Install Python 3 for the local HTTP server. Install the development dependencies and Chromium once, then run the [Playwright suite](../tests/browser).

```sh
npm install
npx playwright install chromium
npm run test:browser
```

The suite covers desktop and emulated mobile Chromium. The [offline check](../tests/browser/portable.spec.mjs) opens a separate copy of the downloaded file without network access, runs Quick shuffle and seats a sample class. Check signed-in Google services, district-specific imports and physical touch devices separately when those features change.

## District deployments

For a district-hosted build, edit `DISTRICT_DEFAULTS` in [district.js](../src/scripts/core/district.js), rebuild both HTML files, and deploy the same revision to all editors. Keep the configuration free of passwords, student data and private credentials. These are build settings. They do not change Drive permissions.

| Field | Default | Purpose |
| --- | --- | --- |
| `name` | Empty | Optional district heading on the emergency roster |
| `allowAnalytics` | true | Set to false to disable analytics for this build |
| `rosterPrint` | true | Set to false to remove emergency roster printing |
| `rotationDays` | 7 | Default scheduling interval in calendar days, 1 through 365 |
| `reviewAfterDays` | 90 | Age at which the recovery center recommends a retention review |
| `recoveryVersions` | 2 | Number of earlier confirmed local versions per Drive file. Set to 0 for only the latest copy. Older copies are trimmed at the next write. |

Before a pilot, use two test accounts and fictional data to check invitations, view-only access, loss of access, Google Picker, simultaneous saves, offline edits, ownership handoff and revocation. Keep a separate encrypted backup before upgrading. Validate physical touch devices, assistive technology and your supported browsers.

## Maintaining item designs

[Item designer](../src/scripts/room/item-designer.js) stores bounded numeric shape data and allowlisted artwork. The class library uses customObjects. Each placed object has its own art data and native furniture type. A layer cannot create a seat. Use the existing table engine to make chairs. Keep the on-screen chart, draft, room map and palette on the same symbol renderer. Update [the release tests](../tests/browser/release-nine.spec.mjs) when adding item properties.
