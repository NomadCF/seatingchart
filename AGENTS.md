# Permanent development requirements

Apply all five rules to every change, including legacy editors and migrations.

1. Use one authoritative classroom state. Read attendance and enrollment through ClassroomState. Keep room geometry separate from local assignments.
2. Account for all affected features. Check seating, groups, daily activities, sharing, projection, printing, undo, synchronization and recovery. Invalidate stale drafts before applying them.
3. Provide recovery for destructive changes. Validate first, then capture undo or an encrypted backup before committing. Make irreversible erasure explicit.
4. Define permitted export fields and recipients before adding any export. Use an allowlist for limited copies. Test excluded records, history, notes and identifiers with synthetic markers.
5. Add integration tests for every new feature. Exercise another feature and include a failure or round-trip case. Rebuild both HTML files and run npm test and npm run test:browser before releasing.

Edit src, never the generated HTML. Include the applicable test names and evidence for each rule in the pull request. Document any necessary exception.
