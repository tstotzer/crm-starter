# Internal component contract

Local Node 24 + React/Vite CRM. Server 127.0.0.1:4717, dev frontend 127.0.0.1:4718.
No external services or automatic delivery. All dates are ISO strings (date fields YYYY-MM-DD).
All sample records fictional. UI uses 16px body, 14px minimum labels.

## State

`{schemaVersion:1,revision:number,profile,contacts:[],deals:[],network:[],interactions:[],drafts:[],activity:[]}`.
Every entity has a string id. Profile: businessName, description, idealCustomer, senderName,
senderEmail, currency (ISO code, default USD). Contacts: name, company, title, email, linkedin,
status (New / Contacted / In conversation / Customer / Not a fit), priority (High / Medium / Low),
nextFollowUp, notes, doNotContact:boolean, createdAt, updatedAt.
Deals: title, company, contactId, stage (discovery / contacted / qualified / proposal / negotiation / won / lost),
value:number, expectedCloseDate, nextStep, nextFollowUp, notes, history:[{id,from,to,at}], createdAt, updatedAt.
Network: name, company, title, email, linkedin, category (LinkedIn / School / Company / My contacts),
affiliation, relationship, notes, contactId (optional, linked contact).
Interactions: contactId, dealId (optional), type (Note / Email sent / Reply received / Call / Meeting),
summary, occurredAt, createdAt. An interaction must link to a contact or deal.
Drafts: contactId, subject, body, version:number, status (draft / approved), approval:null or
{version,recipient,approvedAt}, createdAt, updatedAt. Always editable; edits or recipient changes
clear approval. Block drafting/approval for doNotContact. No send endpoint.
Activity: id, type, summary, at (audit metadata; not actual customer evidence).

## API

GET /api/session -> {mode:'none'|'guest'|'workspace',state?:State,workspaceExists:boolean}.
POST /api/session {mode:'guest'} -> {mode:'guest',state,...}; new isolated in-memory sample per session.
POST /api/session {mode:'workspace',profile?:Profile} -> open persistent workspace, or create empty if profile supplied.
DELETE /api/session -> clear session. GET /api/state -> State. Cookie session, HttpOnly SameSite Strict.
POST /api/action {type,payload,revision} -> State; reject stale revision with409.
Actions: saveProfile (payload profile); saveContact (partial contact incl id for updates);
saveDeal (partial incl id); addInteraction (fields above); saveNetwork (partial incl id);
promoteNetwork ({id}); saveDraft (partial incl id); createDraft ({contactId});
approveDraft ({id}); importContacts ({rows:[contact objects]}); importNetwork ({rows:[network objects]});
restore ({state}) -> validate atomically, clear approvals. POST reject unknown/invalid fields.
GET /api/export -> {format:'crm-starter-backup',version:1,exportedAt,state} JSON attachment.
No delete is required for v0.1. Complete follow-up by saveContact/saveDeal nextFollowUp:''.
Validation errors400, missing404, no session401, unsupported415, too large413, conflict409.

## React

Root owns session/state/api and navigation. `act(type,payload)` returns Promise<State> and throws on errors,
sets latest state; root shows global errors (form should remain open on rejection).
Shared src/ui.jsx exports Modal({title,onClose,children,wide}), Field({label,children}),
Empty({title,children}), Badge({children,tone}), Money({value,currency}), dateLabel(value).
Deals.jsx default Deals({state,act,openPerson,focusId,onFocusHandled}); Network.jsx default
Network({state,act,openPerson}); each uses src/features.css. Components own edit dialogs.
Opening person/deal shouldn't fabricate interactions. Forms require useful labels.
