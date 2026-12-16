# Permanent development requirements

Apply all ten rules to every change, including legacy editors and migrations.

1. Use one authoritative classroom state. Read attendance and enrollment through ClassroomState. Keep room geometry separate from local assignments.
2. Account for all affected features. Check seating, groups, daily activities, sharing, projection, printing, undo, synchronization and recovery. Invalidate stale drafts before applying them.
3. Provide recovery for destructive changes. Validate first, then capture undo or an encrypted backup before committing. Make irreversible erasure explicit.
4. Define permitted export fields and recipients before adding any export. Use an allowlist for limited copies. Test excluded records, history, notes and identifiers with synthetic markers.
5. Add integration tests for every new feature. Exercise another feature and include a failure or round-trip case. Rebuild both HTML files and run npm test and npm run test:browser before releasing.
6. Respect current student requirements and locks on every operation, including automatic changes, restores, imports and remote edits. Reject or resolve new conflicts before applying them.
7. Use shared validation and permission controls at the point of change. Check access again after asynchronous work.
8. Disclose consequences before every significant change. Show affected records, conflicts, linked classrooms and the recovery path before confirmation.
9. Preserve backward compatibility or provide a tested migration path. Check representative encrypted saves, including the previous release, offline.
10. Add a permanent automated regression test for every confirmed defect. Reproduce the failure and verify the fix through its public workflow whenever possible.

Edit src, never the generated HTML. Include the applicable test names and evidence for each rule in the pull request. Document any necessary exception.

## About and release metadata

Use date-only values in About, including Build and Last Updated. Keep the version and calendar date. Omit the time of day, UTC offset and time zone. Use the release date for build metadata in both hosted and portable copies. Preserve operational timestamps for saves, backups, activity and synchronization.
