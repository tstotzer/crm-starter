import React, { useRef, useState } from "react";
import {
  Plus,
  Search,
  Users,
  GraduationCap,
  Building2,
  Linkedin,
  ContactRound,
  ArrowUpRight,
  Pencil,
  Upload,
  Check,
  ExternalLink,
} from "lucide-react";
import { Modal, Field, Empty, Badge } from "./ui.jsx";
import "./features.css";
import { parseCsv } from "./csv.mjs";

const CATEGORIES = ["LinkedIn", "School", "Company", "My contacts"];
const ICONS = {
  LinkedIn: Linkedin,
  School: GraduationCap,
  Company: Building2,
  "My contacts": ContactRound,
};
const blank = () => ({
  name: "",
  company: "",
  title: "",
  email: "",
  linkedin: "",
  category: "My contacts",
  affiliation: "",
  relationship: "",
  notes: "",
});

export function parseNetworkCsv(source) {
  const rows = parseCsv(source);
  if (!rows.length)
    throw new Error("Include a header row and at least one connection.");
  const headers = Object.keys(rows[0]).map((h) => h.toLowerCase());
  const allowed = new Set(Object.keys(blank()));
  if (!headers.includes("name"))
    throw new Error(
      "A name column is required. Use the sample column names below.",
    );
  if (headers.some((h) => !allowed.has(h)))
    throw new Error(
      `Unrecognized column: ${headers.find((h) => !allowed.has(h))}. Use the sample column names below.`,
    );
  return rows.map((row, index) => {
    const result = {
      ...blank(),
      ...Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]),
      ),
    };
    result.category = result.category || "My contacts";
    if (!result.name) throw new Error(`Row ${index + 2} needs a name.`);
    if (!CATEGORIES.includes(result.category))
      throw new Error(
        `Row ${index + 2}: category must be LinkedIn, School, Company, or My contacts.`,
      );
    return result;
  });
}

export default function Network({ state, act, openPerson }) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [promoting, setPromoting] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importRows, setImportRows] = useState(null);
  const [importError, setImportError] = useState("");
  const fileInput = useRef(null);
  const shown = state.network.filter(
    (n) =>
      (category === "All" || n.category === category) &&
      `${n.name} ${n.company} ${n.title} ${n.affiliation} ${n.relationship}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await act("saveNetwork", editing);
      setEditing(null);
    } catch {
    } finally {
      setSaving(false);
    }
  }
  async function promote(n) {
    setPromoting(n.id);
    try {
      const next = await act("promoteNetwork", { id: n.id });
      const entry = next.network.find((item) => item.id === n.id);
      if (entry?.contactId) openPerson(entry.contactId);
    } catch {
    } finally {
      setPromoting(null);
    }
  }
  async function readFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError("");
    setImportRows(null);
    try {
      if (file.size > 1024 * 1024)
        throw new Error("Choose a CSV smaller than 1 MB.");
      setImportRows(parseNetworkCsv(await file.text()));
    } catch (error) {
      setImportError(error.message);
    } finally {
      e.target.value = "";
    }
  }
  async function runImport() {
    setSaving(true);
    try {
      await act("importNetwork", { rows: importRows });
      setImporting(false);
      setImportRows(null);
    } catch {
    } finally {
      setSaving(false);
    }
  }
  const safeLink = (value) => (/^https:\/\//i.test(value || "") ? value : null);
  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">START WITH THE PEOPLE YOU KNOW</div>
          <h1>My network</h1>
          <p className="muted">
            Bring your connections together and choose who to follow up with.
          </p>
        </div>
        <div className="heading-actions">
          <button
            className="btn"
            onClick={() => {
              setImporting(true);
              setImportError("");
              setImportRows(null);
            }}
          >
            <Upload size={17} />
            Import CSV
          </button>
          <button className="btn primary" onClick={() => setEditing(blank())}>
            <Plus size={18} />
            Add connection
          </button>
        </div>
      </div>
      <div className="network-overview card">
        <span className="network-overview-icon">
          <Users size={24} />
        </span>
        <div>
          <strong>
            {state.network.length}{" "}
            {state.network.length === 1 ? "connection" : "connections"} in your
            network
          </strong>
          <p className="muted">
            A shared school or company can make a conversation easier. Record
            how you know someone; an introduction still needs their agreement.
          </p>
        </div>
        <span className="network-linked-count">
          {state.network.filter((n) => n.contactId).length} added to People
        </span>
      </div>
      <div className="network-categories" aria-label="Network categories">
        {["All", ...CATEGORIES].map((c) => {
          const Icon = ICONS[c] || Users;
          const count = state.network.filter(
            (n) => c === "All" || n.category === c,
          ).length;
          return (
            <button
              key={c}
              className={`network-category ${category === c ? "active" : ""}`}
              onClick={() => setCategory(c)}
            >
              <Icon size={18} />
              <span>{c === "All" ? "All connections" : c}</span>
              <b>{count}</b>
            </button>
          );
        })}
      </div>
      <div className="feature-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input
            aria-label="Search network"
            placeholder="Search names, companies, schools…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <span className="muted">
          {shown.length} {shown.length === 1 ? "connection" : "connections"}
        </span>
      </div>
      <div className="network-grid">
        {shown.map((n) => {
          const Icon = ICONS[n.category] || Users;
          const linked = state.contacts.find((c) => c.id === n.contactId);
          return (
            <article className="card network-card" key={n.id}>
              <div className="network-card-top">
                <span className="network-avatar">
                  {n.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((v) => v[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <button
                  className="icon-btn"
                  title={`Edit ${n.name}`}
                  aria-label={`Edit ${n.name}`}
                  onClick={() =>
                    setEditing(
                      Object.fromEntries(
                        ["id", ...Object.keys(blank())].map((k) => [
                          k,
                          n[k] ?? "",
                        ]),
                      ),
                    )
                  }
                >
                  <Pencil size={17} />
                </button>
              </div>
              <h2>{n.name}</h2>
              <p className="network-role">
                {[n.title, n.company].filter(Boolean).join(" · ") ||
                  "No role added"}
              </p>
              <div className="network-affiliation">
                <Icon size={16} />
                <span>
                  {n.category}
                  {n.affiliation ? ` · ${n.affiliation}` : ""}
                </span>
              </div>
              {n.relationship && (
                <p className="network-relationship">{n.relationship}</p>
              )}
              {n.notes && (
                <p className="network-notes preserve-lines">{n.notes}</p>
              )}
              <div className="network-contact-details">
                {n.email && <span>{n.email}</span>}
                {safeLink(n.linkedin) && (
                  <a
                    href={safeLink(n.linkedin)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    LinkedIn profile
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
              <div className="network-card-footer">
                {linked ? (
                  <>
                    <Badge tone="success">
                      <Check size={14} />
                      In People
                    </Badge>
                    <button
                      className="text-link"
                      onClick={() => openPerson(linked.id)}
                    >
                      Open person
                      <ArrowUpRight size={15} />
                    </button>
                  </>
                ) : (
                  <button
                    className="btn"
                    disabled={promoting === n.id}
                    onClick={() => promote(n)}
                  >
                    <Plus size={16} />
                    {promoting === n.id ? "Adding…" : "Add to People"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!shown.length && (
        <Empty
          title={
            query
              ? "No connections match your search"
              : category === "All"
                ? "Your network starts here"
                : `No ${category.toLowerCase()} connections yet`
          }
        >
          <p>
            Add people you know, then bring relevant connections into People to
            track conversations and deals.
          </p>
          <button
            className="btn primary"
            onClick={() =>
              setEditing({
                ...blank(),
                category: category === "All" ? "My contacts" : category,
              })
            }
          >
            <Plus size={17} />
            Add connection
          </button>
        </Empty>
      )}

      {editing && (
        <Modal
          title={editing.id ? "Edit connection" : "Add connection"}
          onClose={() => !saving && setEditing(null)}
          wide
        >
          <form onSubmit={save}>
            <div className="form-grid">
              <Field label="Full name">
                <input
                  autoFocus
                  required
                  maxLength={240}
                  value={editing.name}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                />
              </Field>
              <Field label="Network category">
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value })
                  }
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Company">
                <input
                  maxLength={240}
                  value={editing.company}
                  onChange={(e) =>
                    setEditing({ ...editing, company: e.target.value })
                  }
                />
              </Field>
              <Field label="Role or title">
                <input
                  maxLength={240}
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  maxLength={320}
                  value={editing.email}
                  onChange={(e) =>
                    setEditing({ ...editing, email: e.target.value })
                  }
                />
              </Field>
              <Field label="LinkedIn profile URL">
                <input
                  type="url"
                  pattern="https://.*"
                  maxLength={2000}
                  placeholder="https://www.linkedin.com/in/…"
                  value={editing.linkedin}
                  onChange={(e) =>
                    setEditing({ ...editing, linkedin: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="School, company, or group">
              <input
                maxLength={240}
                value={editing.affiliation}
                onChange={(e) =>
                  setEditing({ ...editing, affiliation: e.target.value })
                }
                placeholder="e.g. Alumni group or previous employer"
              />
            </Field>
            <Field label="How do you know them?">
              <input
                maxLength={1000}
                value={editing.relationship}
                onChange={(e) =>
                  setEditing({ ...editing, relationship: e.target.value })
                }
                placeholder="e.g. Worked together, classmate, or met at an event"
              />
            </Field>
            <Field label="Notes">
              <textarea
                rows={3}
                maxLength={20000}
                value={editing.notes}
                onChange={(e) =>
                  setEditing({ ...editing, notes: e.target.value })
                }
              />
            </Field>
            <p className="muted">
              Adding a connection does not send a message or imply they have
              agreed to an introduction.
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setEditing(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button className="btn primary" disabled={saving}>
                {saving ? "Saving…" : "Save connection"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {importing && (
        <Modal
          title="Import network connections"
          onClose={() => !saving && setImporting(false)}
          wide
        >
          <p>
            Upload a CSV you are permitted to use. Nothing is imported until you
            review and confirm it.
          </p>
          <p className="muted">
            Use these column names. Only <strong>name</strong> is required.
            Categories are LinkedIn, School, Company, or My contacts.
          </p>
          <code className="csv-columns">
            name,company,title,email,linkedin,category,affiliation,relationship,notes
          </code>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={readFile}
            aria-label="Choose network CSV"
          />
          <button
            className="btn"
            onClick={() => fileInput.current?.click()}
            disabled={saving}
          >
            <Upload size={17} />
            Choose CSV
          </button>
          {importError && (
            <p className="feature-error" role="alert">
              {importError}
            </p>
          )}
          {importRows && (
            <div className="import-preview">
              <h3>
                Review {importRows.length}{" "}
                {importRows.length === 1 ? "connection" : "connections"}
              </h3>
              <p className="muted">
                Showing the first {Math.min(importRows.length, 5)}. Check these
                details before adding them to your network.
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Company</th>
                      <th>Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importRows.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        <td>{r.name}</td>
                        <td>{r.company || "—"}</td>
                        <td>{r.category}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="form-actions">
            <button
              className="btn ghost"
              onClick={() => setImporting(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={!importRows?.length || saving}
              onClick={runImport}
            >
              {saving
                ? "Importing…"
                : `Import${importRows ? ` ${importRows.length} connections` : ""}`}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
