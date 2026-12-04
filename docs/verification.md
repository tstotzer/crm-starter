# Version 0.1 verification

Checked December 4, 2026 with Node 24.14.1.

- `npm test`: 22 passing tests covering local persistence, revision conflicts, stage history,
  historical contact links, approval invalidation, suppression, import atomicity, restore validation,
  guest isolation, request guards, CSV parsing and fictional sample references.
- `npm run build`: production frontend builds successfully.
- Browser checks: guest entry; empty business setup; person creation and visible validation errors;
  close/reopen of a saved workspace; guest data separated from saved records; deal stage changes;
  interaction recorded on both deal and person; network promotion; exact message approval;
  edits clearing approval; guest handoff disabled.
- Responsive check at a 390px viewport: navigation works, dropdowns have usable height,
  and the People table scrolls inside its container without widening the page.
- No browser console errors observed during these flows.

CSV parsing and import APIs were checked with synthetic fixtures. The browser file-picker upload
check could not finish because the local browser extension did not have file URL access. No
extension permission was changed. Backup restore validation and approval clearing were checked
through automated tests rather than a browser file upload.

This is a local starter for one trusted operator. These checks do not establish production
readiness for remote hosting, shared accounts or automated delivery. No such services are included.
