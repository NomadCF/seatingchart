# Privacy

Classroom Seating Planner is designed to minimize unnecessary disclosure of student information.

## Default data handling

The application operates in the browser. Classroom data is stored locally unless the user deliberately saves, exports, prints, shares, or connects an external service such as Google Drive or Google Classroom.

## Analytics

The hosted application leaves Google Analytics off by default. To opt in, open **Settings → Google** and select **Allow anonymous usage analytics on this browser**. This preference stays in the current browser and is separate from your planner file. Analytics must not intentionally include student names, IDs, notes, seating assignments, encryption material, OAuth tokens, or planner file contents.

## Shared classroom activity

When you enable Work together on a Drive file, the visible planner checks for saved changes every 15 seconds. Editors publish a short display name, current tool and, if enabled separately, a position token for the selected roster entry or piece of furniture on the current revision, random tab identifier and timestamp in Drive app metadata about every 45 seconds. These fields are outside the encrypted classroom payload. The planner hides inactive entries after approximately 90 seconds. A subsequent editor update can remove expired entries. Activity can also appear in Drive history. Turn off Work together to stop publishing updates.

A shared planner file can contain multiple classes and private notes. Create a separate class copy with a different password before sharing a single class. A classroom-only file uses a separate password and excludes personal settings, the room template library and planner snapshots. An older whole-workspace share can already contain the owner’s settings and snapshots. Saving edits in that file preserves those owner fields.

While a shared classroom is open, the personal browser save remains encrypted under the personal password. A shared file has its own encrypted recovery record. The recent file menu keeps labels and unlocked file passwords in memory in the unlocked tab. Lock or log out before leaving a computer. Locking, logging out, reloading the page or disconnecting clears those quick returns. Saved browser recovery records remain available until removed.

## Google integrations

Google Drive and Google Classroom access is initiated by the user. The app should request only the scopes needed for the selected feature. Google Drive planner files remain under the user's Google account and permissions.

## Sensitive classroom information

Private and substitute notes, student identifiers, requirements, attendance details, and other sensitive classroom information must never be included in diagnostics or support exports unless the user explicitly chooses a data-bearing export intended for that purpose.

## Sharing and printing

Audience-specific sharing and printing controls are intended to let teachers disclose only the information needed for the recipient. Users remain responsible for selecting appropriate fields and note categories before sharing or printing.

## Local clearing

The application provides reset and local-data clearing tools. Users should also remove exported files, downloaded backups, shared Drive files, and browser downloads separately when those copies are no longer needed.

## Shared classroom recovery and notes

The browser retains encrypted recovery records for individual Drive file IDs, including an encrypted original revision when edits are pending and up to two earlier confirmed revisions by default. The recovery index includes the Drive file ID, the available account permission ID, revision checksums, pending state and times. Favorites and last-opened times are local browser preferences. Disconnecting Drive does not erase these records. Back up pending work before clearing site data on a shared computer.

The separate-class sharing workflow omits private notes, school IDs, imported account IDs, linked profile keys and accommodation history by default. The recipient gets new local student keys. School and imported IDs have separate opt-ins. Attendance and saved plans may include identifying text. Review these and any artwork before sending. Optionally seal notes with a separate password. Authorized editors who know that password can update them in Protected notes. Notes entered later in the ordinary editor, activity history, comments and suggestions are part of the classroom file. Anyone with the file and its classroom password can read those ordinary records regardless of their interface profile. Removing Drive access does not recall downloaded copies.

The retention interval is a local review reminder. It does not delete data automatically. Bulk removal requires confirmation, excludes the active file and pending uploads, and aborts if the selected revisions change. Downloaded copies, Drive originals and snapshots have separate lifecycles.
