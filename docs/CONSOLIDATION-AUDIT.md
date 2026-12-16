# Source and interface consolidation audit

Baseline: 13.4.2, commit e84dd991cdd58e858804c9ddff0742229db4f20b.

## Code review

- Scanned all 303 JavaScript, CSS and markup source files using a token clone detector (minimum six lines and 45 tokens). Baseline: 48 blocks, 484 duplicated lines (0.89%); after consolidation: 39 blocks, 382 lines (0.70%). These figures measure detected clones, not semantic equivalence.
- Parsed all 227 JavaScript modules with Acorn; no parsing errors. Exact AST comparison of named functions identified three copies of the record-ID helper; these now use a single implementation. Three remaining identical pairs are short local callbacks bound to different operations. Global declarations and static control IDs are checked for uniqueness by the existing build regression.
- Combined IndexedDB write transactions into a single helper while retaining atomic previous-save backup, transaction abort/error handling, and operation-specific metadata. Read transactions remain separate.
- Object context menus, student/group context menus and the save/load context menu now share actual rendered-size viewport clamping. Cell and furniture type selection share ARIA and highlight logic.
- Student and privacy presentation modes copy the same default restrictive visibility settings rather than repeating a list.
- Removed unused About dialog and its handlers, including redundant PayPal initialization. The one Settings → About screen retains the feature list, author, version, build, schema, license, optional donation, getting started and help. The portable/offline explanation moved there.

## Interface findings

- Room designer: one Room settings button, one copy/remove command in the board toolbar; inspector still provides customization, locks, dimensions, table capacity, accessibility, attachments and zones.
- Add students: one action when the classroom is empty; a roster shortcut remains when the header switches to Shuffle seats.
- Today: Daily classroom is listed in the tool directory, rather than independently repeated in the page header.
- Added an Advanced room editor icon in the simple room designer, sharing the same room rather than changing its layout. The routing regression exercises the actual control, not merely the presence of a button. Help and the README describe it.
- Preserved meaningful context-dependent shortcuts between primary screens, searchable tool-directory entries and the mobile navigation. These point to the same commands; they are not separate versions of the action.
- Groups, rule editing, named zones, membership dragging, and room selection are distinct operations with shared records; destructive merging of their screens would remove useful workflows. The advanced room editor remains available for its unique capabilities.
- Main-page geometry smoke test: all eight primary pages at 1440, 1024, 393 and 360 CSS pixels. No horizontal page overflow or out-of-viewport main-page action buttons were measured.

## Remaining clones

The detector flags similar but distinct export and on-screen renderers, legacy grid and freeform seat rules, permission/password flows, snapshot types, tool-specific stores and responsive CSS overrides. These are not proof that the implementations are interchangeable. Retain them until migration, permission, output, and breakpoint behavior can be demonstrated equivalent. The workflow expansion export/destructure list is an intentional compatibility adapter. The remaining short scoped callbacks close over different actions.

## Regression

Run `npm run build`, `npm test`, and `npm run test:browser` before publication. The new [consolidation browser tests](../tests/browser/consolidation-audit.spec.mjs) cover control counts, advanced-editor navigation and preservation of geometry and roster data, lower-right menu placement, restrictive privacy profiles, viewport fitting and canonical About.

Release 13.4.3 also keeps expanded advanced room tools inside the workspace. The geometry regression explicitly opens those tools at desktop, tablet and mobile breakpoints. The previous-release migration suite includes the published 13.4.2 commit.
