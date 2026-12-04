import React, { useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  Upload,
  Mail,
  Linkedin,
  MessageSquare,
  CalendarDays,
  ShieldCheck,
  Pencil,
  Copy,
  CheckCircle2,
  ExternalLink,
  FileText,
} from "lucide-react";
import { Badge, Empty, Field, Modal, dateLabel, today, Money } from "./ui.jsx";
import { parseCsv } from "./csv.mjs";
const statuses = [
  "New",
  "Contacted",
  "In conversation",
  "Customer",
  "Not a fit",
];
const editable = [
  "name",
  "company",
  "title",
  "email",
  "linkedin",
  "status",
  "priority",
  "nextFollowUp",
  "notes",
  "doNotContact",
];
const blank = () => ({
  name: "",
  company: "",
  title: "",
  email: "",
  linkedin: "",
  status: "New",
  priority: "Medium",
  nextFollowUp: "",
  notes: "",
  doNotContact: false,
});
function pickContact(c) {
  return Object.fromEntries(editable.map((k) => [k, c[k] ?? blank()[k]]));
}
export default function People({ state, act, openPerson }) {
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("all"),
    [priority, setPriority] = useState("all"),
    [edit, setEdit] = useState(null),
    [importRows, setImportRows] = useState(null),
    [localError, setLocalError] = useState(""),
    [saving, setSaving] = useState(false);
  const filtered = state.contacts.filter(
    (c) =>
      (status === "all" || c.status === status) &&
      (priority === "all" || c.priority === priority) &&
      `${c.name} ${c.company} ${c.email} ${c.title}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function readCsv(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalError("");
    try {
      if (file.size > 1024 * 1024)
        throw new Error("Choose a CSV smaller than 1 MB.");
      const raw = parseCsv(await file.text());
      if (!raw.length) throw new Error("The CSV has no contact rows.");
      const unknown = Object.keys(raw[0]).filter((k) => !editable.includes(k));
      if (unknown.length)
        throw new Error(
          `Unsupported columns: ${unknown.join(", ")}. Use examples/contacts.csv as a starting point.`,
        );
      if (raw.some((r) => !r.name?.trim()))
        throw new Error("Every contact row needs a name.");
      if (
        raw.some(
          (r) =>
            r.doNotContact !== undefined &&
            !["", "true", "false"].includes(
              r.doNotContact.trim().toLowerCase(),
            ),
        )
      )
        throw new Error(
          "doNotContact must be true, false, or blank. No contacts were imported.",
        );
      setImportRows(raw);
    } catch (err) {
      setLocalError(err.message);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">BUILD RELATIONSHIPS</div>
          <h1>People</h1>
          <p>Every contact, conversation, and next step in one place.</p>
        </div>
        <div className="button-row">
          <label className="btn file-btn">
            <Upload size={18} />
            Import CSV
            <input type="file" accept=".csv,text/csv" onChange={readCsv} />
          </label>
          <button className="btn primary" onClick={() => setEdit({})}>
            <Plus size={18} />
            Add person
          </button>
        </div>
      </div>
      <section className="card people-card">
        <div className="toolbar">
          <label className="search-box">
            <Search size={19} />
            <input
              aria-label="Search people"
              placeholder="Search name, company, or email"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter people by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Filter people by priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="all">All priorities</option>
            {["High", "Medium", "Low"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <span className="result-count">{filtered.length} people</span>
        </div>
        {localError && (
          <p className="alert error" role="alert">
            {localError}
          </p>
        )}
        {!filtered.length ? (
          <Empty
            title={
              state.contacts.length
                ? "No people match these filters."
                : "Your next conversation starts here."
            }
          >
            {state.contacts.length
              ? "Try a different name or reset the filters."
              : "Add a person, import a CSV, or bring someone in from My network."}
          </Empty>
        ) : (
          <div className="table-scroll">
            <table className="people-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Company & role</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Follow-up</th>
                  <th>
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <button
                        className="person-cell"
                        onClick={() => openPerson(c.id)}
                      >
                        <span className="avatar">
                          {c.name
                            .split(" ")
                            .map((s) => s[0])
                            .slice(0, 2)
                            .join("")}
                        </span>
                        <span>
                          <strong>{c.name}</strong>
                          <small>{c.email || "No email added"}</small>
                          {c.doNotContact && (
                            <Badge tone="amber">Do not contact</Badge>
                          )}
                        </span>
                      </button>
                    </td>
                    <td>
                      <strong className="table-company">
                        {c.company || "—"}
                      </strong>
                      <small className="table-role">
                        {c.title || "No role added"}
                      </small>
                    </td>
                    <td>
                      <Badge
                        tone={
                          c.status === "Customer"
                            ? "green"
                            : c.status === "In conversation"
                              ? "blue"
                              : ""
                        }
                      >
                        {c.status}
                      </Badge>
                    </td>
                    <td>
                      <span
                        className={`priority priority-${c.priority.toLowerCase()}`}
                      >
                        <i />
                        {c.priority}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          c.nextFollowUp && c.nextFollowUp < today()
                            ? "overdue"
                            : ""
                        }
                      >
                        {c.nextFollowUp ? dateLabel(c.nextFollowUp) : "—"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-btn"
                        onClick={() => openPerson(c.id)}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {edit && (
        <ContactEditor
          contact={edit}
          act={act}
          onClose={() => setEdit(null)}
          onSaved={(c) => {
            setEdit(null);
            if (c) openPerson(c.id);
          }}
        />
      )}
      {importRows && (
        <Modal title="Import people" onClose={() => setImportRows(null)} wide>
          <p>
            <strong>{importRows.length} contacts</strong> will be imported.
            Existing records with a matching email or LinkedIn URL will be
            skipped; this won’t overwrite their notes.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {importRows.slice(0, 5).map((r, i) => (
                  <tr key={i}>
                    <td>{r.name}</td>
                    <td>{r.company}</td>
                    <td>{r.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">
            Previewing the first {Math.min(5, importRows.length)} rows. Import
            only data you’re permitted to use.
          </p>
          <div className="form-actions">
            <button className="btn" onClick={() => setImportRows(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await act("importContacts", { rows: importRows });
                  setImportRows(null);
                } catch {
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? "Importing…" : "Confirm import"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function ContactEditor({ contact, act, onClose, onSaved }) {
  const [form, setForm] = useState(pickContact({ ...blank(), ...contact })),
    [saving, setSaving] = useState(false);
  const change = (k, v) => setForm({ ...form, [k]: v });
  return (
    <Modal
      title={contact.id ? "Edit person" : "Add a person"}
      onClose={onClose}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            const next = await act("saveContact", {
              ...form,
              ...(contact.id ? { id: contact.id } : {}),
            });
            onSaved(
              contact.id
                ? next.contacts.find((c) => c.id === contact.id)
                : next.contacts.at(-1),
            );
          } catch {
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="Name *">
            <input
              autoFocus
              required
              value={form.name}
              onChange={(e) => change("name", e.target.value)}
            />
          </Field>
          <Field label="Company">
            <input
              value={form.company}
              onChange={(e) => change("company", e.target.value)}
            />
          </Field>
          <Field label="Role / title">
            <input
              value={form.title}
              onChange={(e) => change("title", e.target.value)}
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={form.email}
              onChange={(e) => change("email", e.target.value)}
            />
          </Field>
          <Field label="LinkedIn profile URL">
            <input
              type="url"
              placeholder="https://www.linkedin.com/in/..."
              value={form.linkedin}
              onChange={(e) => change("linkedin", e.target.value)}
            />
          </Field>
          <Field label="Next follow-up">
            <input
              type="date"
              value={form.nextFollowUp}
              onChange={(e) => change("nextFollowUp", e.target.value)}
            />
          </Field>
          <Field label="Status">
            <select
              value={form.status}
              onChange={(e) => change("status", e.target.value)}
            >
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select
              value={form.priority}
              onChange={(e) => change("priority", e.target.value)}
            >
              {["High", "Medium", "Low"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
          <div className="span-2">
            <Field label="Notes">
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => change("notes", e.target.value)}
              />
            </Field>
          </div>
          <label className="checkbox-label span-2">
            <input
              type="checkbox"
              checked={form.doNotContact}
              onChange={(e) => change("doNotContact", e.target.checked)}
            />
            <span>Do not contact — block message drafts and approval</span>
          </label>
        </div>
        <p className="muted help-text">
          Changing the recipient or contact permissions clears existing message
          approvals.
        </p>
        <div className="form-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={saving}>
            {saving ? "Saving…" : "Save person"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function PersonPanel({ id, state, act, onClose, openDeal, guest, refresh }) {
  const person = state.contacts.find((p) => p.id === id);
  const [edit, setEdit] = useState(false),
    [tab, setTab] = useState("Overview"),
    [logging, setLogging] = useState(false),
    [creating, setCreating] = useState(false);
  if (!person)
    return (
      <Modal title="Person unavailable" onClose={onClose}>
        <p>This person is no longer in the current workspace.</p>
      </Modal>
    );
  const deals = state.deals.filter((d) => d.contactId === id),
    interactions = state.interactions.filter(
      (i) => i.contactId === id || deals.some((d) => d.id === i.dealId),
    ),
    drafts = state.drafts.filter((d) => d.contactId === id);
  return (
    <Modal title={person.name} onClose={onClose} wide>
      <div className="person-summary">
        <span className="avatar large">
          {person.name
            .split(" ")
            .map((s) => s[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div>
          <p>
            <strong>{person.title || "Contact"}</strong>
            {person.company && ` at ${person.company}`}
          </p>
          <span className="muted">{person.email || "No email added"}</span>
          <div className="badge-row">
            <Badge>{person.status}</Badge>
            <Badge tone="blue">{person.priority} priority</Badge>
            {person.doNotContact && <Badge tone="amber">Do not contact</Badge>}
          </div>
        </div>
        <button className="btn" onClick={() => setEdit(true)}>
          <Pencil size={17} />
          Edit
        </button>
      </div>
      <div className="person-actions">
        <button className="btn" onClick={() => setLogging(true)}>
          <Plus size={17} />
          Log interaction
        </button>
        <button
          className="btn primary"
          disabled={person.doNotContact || creating}
          onClick={async () => {
            setCreating(true);
            try {
              await act("createDraft", { contactId: id });
              setTab("Messages");
            } catch {
            } finally {
              setCreating(false);
            }
          }}
        >
          <Mail size={17} />
          {creating ? "Creating…" : "Draft an email"}
        </button>
        {person.linkedin && (
          <a
            className="btn"
            href={person.linkedin}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Linkedin size={17} />
            LinkedIn profile
            <ExternalLink size={14} />
          </a>
        )}
      </div>
      <div className="tabs" role="tablist" aria-label="Person details">
        {["Overview", "Activity", "Messages"].map((t) => (
          <button
            role="tab"
            aria-selected={tab === t}
            key={t}
            onClick={() => setTab(t)}
            className={tab === t ? "active" : ""}
          >
            {t}
            {t === "Messages" && ` (${drafts.length})`}
          </button>
        ))}
      </div>
      {tab === "Overview" && (
        <div className="person-overview">
          <section>
            <h3>Next conversation</h3>
            <p
              className={
                person.nextFollowUp && person.nextFollowUp < today()
                  ? "overdue"
                  : "muted"
              }
            >
              <CalendarDays size={17} />
              {person.nextFollowUp
                ? `Follow up ${dateLabel(person.nextFollowUp)}`
                : "No follow-up date yet"}
            </p>
            <button className="text-btn" onClick={() => setEdit(true)}>
              Set a follow-up
            </button>
            <h3 className="section-space">Notes</h3>
            <p className="pre-wrap muted">
              {person.notes ||
                "Add context you want to remember about this person."}
            </p>
          </section>
          <section>
            <h3>Linked deals</h3>
            {deals.length ? (
              <div className="linked-deals">
                {deals.map((d) => (
                  <button key={d.id} onClick={() => openDeal(d.id)}>
                    <strong>{d.title}</strong>
                    <span className="capitalize">
                      {d.stage} ·{" "}
                      <Money
                        value={d.value}
                        currency={state.profile.currency}
                      />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted">
                No deals linked yet. Create one from the Deals pipeline and
                select this person.
              </p>
            )}
            <h3 className="section-space">Contact permissions</h3>
            <p className="muted">
              {person.doNotContact
                ? "Outreach is blocked for this person."
                : "Message drafts need your review and approval. No messages are sent by this app."}
            </p>
          </section>
        </div>
      )}
      {tab === "Activity" && (
        <>
          <div className="section-head">
            <h3>Conversation history</h3>
            <button className="text-btn" onClick={() => setLogging(true)}>
              Log an interaction
            </button>
          </div>
          <InteractionList interactions={interactions} state={state} />
        </>
      )}
      {tab === "Messages" && (
        <>
          <p className="inline-note">
            <ShieldCheck size={18} />
            Review the recipient and exact wording. Editing a draft clears its
            approval. Sending happens manually outside this app.
          </p>
          {!drafts.length ? (
            <Empty title="No messages drafted yet.">
              Use “Draft an email” to start from a simple, editable template.
            </Empty>
          ) : (
            <div className="draft-list">
              {drafts.map((d) => (
                <DraftEditor
                  key={d.id}
                  draft={d}
                  person={person}
                  act={act}
                  guest={guest}
                  refresh={refresh}
                />
              ))}
            </div>
          )}
        </>
      )}
      {edit && (
        <ContactEditor
          contact={person}
          act={act}
          onClose={() => setEdit(false)}
          onSaved={() => setEdit(false)}
        />
      )}{" "}
      {logging && (
        <InteractionEditor
          state={state}
          act={act}
          contactId={id}
          onClose={() => setLogging(false)}
        />
      )}
    </Modal>
  );
}
export function InteractionList({ interactions, state }) {
  if (!interactions.length)
    return (
      <Empty title="No conversations recorded.">
        Log a note, email, reply, call, or meeting when it actually happens.
      </Empty>
    );
  return (
    <ol className="interaction-list">
      {[...interactions]
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .map((i) => (
          <li key={i.id}>
            <span className="interaction-icon">
              <MessageSquare size={18} />
            </span>
            <div>
              <div className="section-head">
                <strong>{i.type}</strong>
                <time className="muted">{dateLabel(i.occurredAt)}</time>
              </div>
              <p className="pre-wrap">{i.summary}</p>
              {i.dealId && (
                <small className="muted">
                  Deal:{" "}
                  {state.deals.find((d) => d.id === i.dealId)?.title || "—"}
                </small>
              )}
            </div>
          </li>
        ))}
    </ol>
  );
}
export function InteractionEditor({
  state,
  act,
  contactId = "",
  dealId = "",
  onClose,
}) {
  const [form, setForm] = useState({
      type: "Note",
      summary: "",
      occurredAt: today(),
      contactId,
      dealId,
    }),
    [saving, setSaving] = useState(false);
  return (
    <Modal title="Log an interaction" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await act("addInteraction", {
              ...form,
              occurredAt: new Date(`${form.occurredAt}T12:00:00`).toISOString(),
            });
            onClose();
          } catch {
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="Interaction type">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              {["Note", "Email sent", "Reply received", "Call", "Meeting"].map(
                (t) => (
                  <option key={t}>{t}</option>
                ),
              )}
            </select>
          </Field>
          <Field label="Date">
            <input
              required
              type="date"
              max={today()}
              value={form.occurredAt}
              onChange={(e) => setForm({ ...form, occurredAt: e.target.value })}
            />
          </Field>
          <div className="span-2">
            <Field label="Linked deal (optional)">
              <select
                value={form.dealId}
                onChange={(e) => setForm({ ...form, dealId: e.target.value })}
              >
                <option value="">No deal</option>
                {state.deals
                  .filter((d) => !contactId || d.contactId === contactId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
          <div className="span-2">
            <Field label="What happened? *">
              <textarea
                autoFocus
                required
                rows={4}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Capture the useful context and next step."
              />
            </Field>
          </div>
        </div>
        <p className="muted help-text">
          This records an interaction. It doesn’t send a message or change a
          deal’s stage.
        </p>
        <div className="form-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={saving}>
            {saving ? "Saving…" : "Save interaction"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function DraftEditor({ draft, person, act, guest, refresh }) {
  const [subject, setSubject] = useState(draft.subject),
    [body, setBody] = useState(draft.body),
    [review, setReview] = useState(false),
    [saving, setSaving] = useState(false),
    [copied, setCopied] = useState(false),
    [copyError, setCopyError] = useState("");
  const previous = useRef({ subject: draft.subject, body: draft.body });
  useEffect(() => {
    const prior = previous.current;
    setSubject((value) => (value === prior.subject ? draft.subject : value));
    setBody((value) => (value === prior.body ? draft.body : value));
    previous.current = { subject: draft.subject, body: draft.body };
    setCopied(false);
    setReview(false);
  }, [draft.subject, draft.body, draft.version]);
  const dirty = subject !== draft.subject || body !== draft.body;
  const approved =
    draft.status === "approved" &&
    draft.approval?.version === draft.version &&
    draft.approval?.recipient === person.email;
  return (
    <section className="draft-card">
      <div className="section-head">
        <span className="muted">Email draft · version {draft.version}</span>
        <Badge tone={approved && !dirty ? "green" : ""}>
          {dirty ? "Unsaved edits" : approved ? "Approved" : "Needs review"}
        </Badge>
      </div>
      <p className="recipient-line">
        To: <strong>{person.name}</strong> ·{" "}
        {person.email || "Add an email before approval"}
      </p>
      <Field label="Subject">
        <input value={subject} onChange={(e) => setSubject(e.target.value)} />
      </Field>
      <Field label="Message">
        <textarea
          rows={8}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <div className="draft-actions">
        <button
          className="btn"
          disabled={!dirty || saving}
          onClick={async () => {
            setSaving(true);
            try {
              const next = await act("saveDraft", {
                id: draft.id,
                subject,
                body,
              });
              const saved = next.drafts.find((item) => item.id === draft.id);
              setSubject(saved.subject);
              setBody(saved.body);
              setCopied(false);
            } catch {
            } finally {
              setSaving(false);
            }
          }}
        >
          Save changes
        </button>
        {!approved || dirty ? (
          <button
            className="btn primary"
            disabled={dirty || saving || person.doNotContact || !person.email}
            onClick={() => setReview(true)}
          >
            <ShieldCheck size={17} />
            Review & approve
          </button>
        ) : (
          <button
            className="btn primary"
            disabled={guest || saving}
            onClick={async () => {
              setSaving(true);
              try {
                const latest = await refresh();
                const currentDraft = latest.drafts.find(
                  (item) => item.id === draft.id,
                );
                const currentPerson = latest.contacts.find(
                  (item) => item.id === person.id,
                );
                if (
                  !currentDraft ||
                  !currentPerson ||
                  currentPerson.doNotContact ||
                  currentPerson.email !== person.email ||
                  currentDraft.status !== "approved" ||
                  currentDraft.version !== draft.version ||
                  currentDraft.subject !== draft.subject ||
                  currentDraft.body !== draft.body ||
                  currentDraft.approval?.recipient !== currentPerson.email ||
                  currentDraft.approval?.version !== currentDraft.version
                )
                  throw new Error(
                    "This message or recipient changed. Review the latest version and approve it again before copying.",
                  );
                await navigator.clipboard.writeText(
                  `Subject: ${currentDraft.subject}\n\n${currentDraft.body}`,
                );
                setCopied(true);
                setCopyError("");
              } catch (error) {
                setCopyError(
                  error.name === "NotAllowedError"
                    ? "Clipboard access was blocked. Review the approved text above before copying it manually."
                    : error.message,
                );
              } finally {
                setSaving(false);
              }
            }}
          >
            <Copy size={17} />
            {copied ? "Copied for manual handoff" : "Copy approved message"}
          </button>
        )}
      </div>
      {dirty && (
        <p className="help-text muted">
          Save your edits before approving this version.
        </p>
      )}
      {guest && approved && (
        <p className="help-text muted">
          Sample message approved. Email handoff is disabled in the guest demo.
        </p>
      )}
      {!guest && approved && (
        <p className="help-text muted">
          Copying doesn’t mark this as sent. Log “Email sent” after you send it
          yourself.
        </p>
      )}
      {copyError && (
        <p role="alert" className="alert error">
          {copyError}
        </p>
      )}
      {review && (
        <Modal
          title="Approve this exact message?"
          onClose={() => setReview(false)}
        >
          <p>
            <strong>Recipient:</strong> {person.name} &lt;{person.email}&gt;
          </p>
          <p>
            <strong>Subject:</strong> {draft.subject}
          </p>
          <div className="review-body pre-wrap">{draft.body}</div>
          <p className="muted help-text">
            Approval applies to version {draft.version} and this recipient. It
            does not send anything.
          </p>
          <div className="form-actions">
            <button className="btn" onClick={() => setReview(false)}>
              Keep editing
            </button>
            <button
              className="btn primary"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await act("approveDraft", { id: draft.id });
                  setReview(false);
                } catch {
                } finally {
                  setSaving(false);
                }
              }}
            >
              <CheckCircle2 size={17} />
              Approve this version
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
People.PersonPanel = PersonPanel;
