import React, { useEffect, useRef, useState } from "react";
import {
  Sun,
  Users,
  Columns3,
  Network as NetworkIcon,
  Settings,
  Plus,
  LogOut,
  CheckCircle2,
  Clock3,
  FileText,
  BriefcaseBusiness,
  Database,
  Download,
  Upload,
  ShieldCheck,
  PanelLeftClose,
  X,
} from "lucide-react";
import { Badge, Field, Modal, Empty, Money, dateLabel, today } from "./ui.jsx";
import People from "./People.jsx";
import Deals from "./Deals.jsx";
import Network from "./Network.jsx";
import "./features.css";
const tabs = [
  ["Today", Sun],
  ["People", Users],
  ["Deals", Columns3],
  ["My network", NetworkIcon],
  ["Settings", Settings],
];
export async function request(path, options = {}) {
  const r = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  let data;
  try {
    data = await r.json();
  } catch {
    throw new Error("The local server did not return a valid response.");
  }
  if (!r.ok) {
    const error = new Error(
      data.message || data.error || `Request failed (${r.status}).`,
    );
    error.status = r.status;
    throw error;
  }
  return data;
}
export default function App() {
  const [session, setSession] = useState(null),
    [state, setState] = useState(null),
    [tab, setTab] = useState("Today"),
    [personId, setPersonId] = useState(null),
    [dealId, setDealId] = useState(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [mobileNav, setMobileNav] = useState(false);
  const current = useRef(null),
    lock = useRef(false);
  function update(s) {
    current.current = s;
    setState(s);
  }
  useEffect(() => {
    request("/api/session")
      .then((s) => {
        setSession(s);
        if (s.state) update(s.state);
      })
      .catch((e) => {
        setError(e.message);
        setSession({ mode: "none", workspaceExists: false });
      });
  }, []);
  async function enter(mode, profile) {
    setBusy(true);
    setError("");
    try {
      const s = await request("/api/session", {
        method: "POST",
        body: JSON.stringify({ mode, ...(profile ? { profile } : {}) }),
      });
      setSession(s);
      update(s.state);
      setTab("Today");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function act(type, payload) {
    if (lock.current)
      throw new Error("A change is being saved. Try again in a moment.");
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const s = await request("/api/action", {
        method: "POST",
        body: JSON.stringify({
          type,
          payload,
          revision: current.current.revision,
        }),
      });
      update(s);
      return s;
    } catch (e) {
      if (e.status === 409) {
        try {
          update(await request("/api/state"));
        } catch {}
        setError(
          "Another tab changed this workspace. The latest data is loaded; review your edits and save again.",
        );
      } else setError(e.message);
      throw e;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function exit() {
    setBusy(true);
    try {
      await request("/api/session", { method: "DELETE" });
      const s = await request("/api/session");
      setSession(s);
      update(null);
      setPersonId(null);
      setDealId(null);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function navigate(next) {
    setTab(next);
    setMobileNav(false);
    setNotice("");
  }
  function openDeal(id) {
    setDealId(id);
    navigate("Deals");
  }
  const safeAct = (...args) => act(...args); // Feature dialogs keep their edits if a request fails.
  if (!session)
    return (
      <div className="loading">
        <div className="brand-mark">c</div>
        <p>Opening CRM Starter…</p>
      </div>
    );
  if (session.mode === "none" || !state)
    return <Welcome {...{ session, enter, busy, error }} />;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "visible" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("Today");
          }}
        >
          <span className="brand-mark">c</span>
          <span>
            CRM Starter<small>YOUR RELATIONSHIPS, IN VIEW</small>
          </span>
        </a>
        <div className="workspace-label">
          <div className="workspace-avatar">
            {state.profile.businessName.slice(0, 1)}
          </div>
          <div>
            <strong>{state.profile.businessName}</strong>
            <small>
              {session.mode === "guest"
                ? "Fictional sample business"
                : "Local workspace"}
            </small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {tabs.map(([label, Icon]) => (
            <button
              key={label}
              onClick={() => navigate(label)}
              className={tab === label ? "active" : ""}
            >
              <Icon size={20} />
              {label}
              {label === "People" && (
                <span className="nav-count">{state.contacts.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-tag">
            <ShieldCheck size={17} />
            <span>
              Manual outreach only<small>You review every message.</small>
            </span>
          </div>
          <button className="btn ghost" onClick={exit} disabled={busy}>
            <LogOut size={17} />
            {session.mode === "guest" ? "Exit guest demo" : "Close workspace"}
          </button>
          <span className="version">CRM Starter · v0.1</span>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            aria-label="Toggle navigation"
            onClick={() => setMobileNav(!mobileNav)}
          >
            <PanelLeftClose />
          </button>
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{tab}</strong>
          </div>
          <div className="topbar-right">
            {busy ? (
              <span className="saving" role="status">
                Saving…
              </span>
            ) : (
              <span className="saved">
                <CheckCircle2 size={15} />
                {session.mode === "guest"
                  ? "Temporary guest session"
                  : "Saved on this device"}
              </span>
            )}
            <span className="user-avatar" title={state.profile.senderName}>
              {(state.profile.senderName || "You").slice(0, 1)}
            </span>
          </div>
        </header>
        {session.mode === "guest" && (
          <div className="demo-banner">
            <span>
              <strong>You’re exploring a sample business.</strong> All people
              and activity are fictional. Guest changes disappear when you exit.
            </span>
            <button className="text-btn" onClick={exit} disabled={busy}>
              Set up my business
            </button>
          </div>
        )}
        {error && (
          <div className="alert error" role="alert">
            <span>{error}</span>
            <button
              className="icon-btn"
              aria-label="Dismiss error"
              onClick={() => setError("")}
            >
              <X size={18} />
            </button>
          </div>
        )}
        {notice && (
          <div className="alert success" role="status">
            {notice}
          </div>
        )}
        <main className="main-content" id="main-content">
          {tab === "Today" && (
            <Today
              state={state}
              act={safeAct}
              openPerson={setPersonId}
              openDeal={openDeal}
              navigate={navigate}
            />
          )}{" "}
          {tab === "People" && (
            <People state={state} act={safeAct} openPerson={setPersonId} />
          )}{" "}
          {tab === "Deals" && (
            <Deals
              state={state}
              act={safeAct}
              openPerson={setPersonId}
              focusId={dealId}
              onFocusHandled={() => setDealId(null)}
            />
          )}{" "}
          {tab === "My network" && (
            <Network state={state} act={safeAct} openPerson={setPersonId} />
          )}{" "}
          {tab === "Settings" && (
            <WorkspaceSettings
              state={state}
              act={safeAct}
              guest={session.mode === "guest"}
              notify={setNotice}
            />
          )}
        </main>
      </div>
      {personId && (
        <People.PersonPanel
          key={personId}
          state={state}
          act={safeAct}
          id={personId}
          onClose={() => setPersonId(null)}
          openDeal={(id) => {
            setPersonId(null);
            openDeal(id);
          }}
          guest={session.mode === "guest"}
          refresh={async () => {
            const latest = await request("/api/state");
            update(latest);
            return latest;
          }}
        />
      )}
    </div>
  );
}
function Welcome({ session, enter, busy, error }) {
  const [setup, setSetup] = useState(false);
  const [form, setForm] = useState({
    businessName: "",
    description: "",
    idealCustomer: "",
    senderName: "",
    senderEmail: "",
    currency: "USD",
  });
  function change(key, value) {
    setForm({ ...form, [key]: value });
  }
  return (
    <div className="welcome-page">
      <div className="welcome-top">
        <div className="brand">
          <span className="brand-mark">c</span>CRM Starter
        </div>
        <Badge>LOCAL FIRST · NO ACCOUNT NEEDED</Badge>
      </div>
      <div className="welcome-layout">
        <section className="welcome-intro">
          <div className="eyebrow">LESS ADMIN. MORE CONVERSATIONS.</div>
          <h1>
            Good relationships.
            <br />
            <span>A clear next step.</span>
          </h1>
          <p>
            A simple workspace for the people you know, the conversations that
            matter, and the deals you’re working toward.
          </p>
          <div className="welcome-points">
            {[
              [
                Users,
                "Keep your people together",
                "Contacts, notes, and conversations in one place.",
              ],
              [
                Columns3,
                "Move opportunities forward",
                "From the first discovery call to a closed deal.",
              ],
              [
                NetworkIcon,
                "Start with your network",
                "LinkedIn, school, company, and personal contacts.",
              ],
            ].map(([Icon, title, desc]) => (
              <div className="welcome-point" key={title}>
                <span>
                  <Icon size={22} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="privacy-note">
            <ShieldCheck size={19} />
            <p>
              Your messages stay in your control. This app never sends emails or
              LinkedIn messages.
            </p>
          </div>
        </section>
        <section className="setup-card">
          <Badge tone="blue">YOUR WORKSPACE, YOUR PACE</Badge>
          <h2>{setup ? "Make it yours." : "Take a look around."}</h2>
          <p className="muted">
            {setup
              ? "Start with a few details. You can change these later."
              : "Explore Harborlight Design, a fictional studio, before adding your own business."}
          </p>
          {error && (
            <p className="alert error" role="alert">
              {error}
            </p>
          )}
          {!setup ? (
            <>
              <button
                className="btn primary full large"
                disabled={busy}
                onClick={() => enter("guest")}
              >
                Continue as guest
              </button>
              <p className="setup-caption">
                Sample data. No signup. Nothing to connect.
              </p>
              <div className="or-divider">
                <span>READY FOR YOUR OWN CONTACTS?</span>
              </div>
              {session.workspaceExists ? (
                <button
                  className="btn full"
                  disabled={busy}
                  onClick={() => enter("workspace")}
                >
                  Open my saved workspace
                </button>
              ) : (
                <button className="btn full" onClick={() => setSetup(true)}>
                  Set up my business
                </button>
              )}
              {session.workspaceExists && error && (
                <button
                  className="btn ghost full"
                  onClick={() => setSetup(true)}
                >
                  Finish business setup
                </button>
              )}
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enter("workspace", form);
              }}
            >
              <div className="form-grid">
                <Field label="Business name *">
                  <input
                    autoFocus
                    required
                    maxLength={120}
                    value={form.businessName}
                    onChange={(e) => change("businessName", e.target.value)}
                    placeholder="Your business"
                  />
                </Field>
                <Field label="Your name *">
                  <input
                    required
                    maxLength={120}
                    value={form.senderName}
                    onChange={(e) => change("senderName", e.target.value)}
                    placeholder="First and last name"
                  />
                </Field>
                <Field label="Your email (optional)">
                  <input
                    type="email"
                    value={form.senderEmail}
                    onChange={(e) => change("senderEmail", e.target.value)}
                    placeholder="you@yourbusiness.com"
                  />
                </Field>
                <Field label="Currency">
                  <select
                    value={form.currency}
                    onChange={(e) => change("currency", e.target.value)}
                  >
                    {["USD", "EUR", "GBP", "CAD", "AUD", "INR"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <div className="span-2">
                  <Field label="What does your business do?">
                    <textarea
                      rows={2}
                      value={form.description}
                      onChange={(e) => change("description", e.target.value)}
                      placeholder="A short description for your outreach drafts"
                    />
                  </Field>
                </div>
                <div className="span-2">
                  <Field label="Who are your ideal customers?">
                    <input
                      value={form.idealCustomer}
                      onChange={(e) => change("idealCustomer", e.target.value)}
                      placeholder="The people or businesses you want to help"
                    />
                  </Field>
                </div>
              </div>
              <p className="setup-caption">
                Your workspace starts empty. It is stored on this computer,
                separate from the guest demo.
              </p>
              <button className="btn primary full" disabled={busy}>
                Create my workspace
              </button>
              <button
                type="button"
                className="btn ghost full"
                onClick={() => setSetup(false)}
              >
                Back to guest option
              </button>
            </form>
          )}
          <div className="setup-footer">
            <Database size={16} />
            Runs on your device. Hosting can come later.
          </div>
        </section>
      </div>
      <footer className="welcome-footer">
        A small CRM you can make your own. Built for independent businesses and
        teams learning together.
      </footer>
    </div>
  );
}
function Today({ state, act, openPerson, openDeal, navigate }) {
  const date = today();
  const open = state.deals.filter((d) => !["won", "lost"].includes(d.stage));
  const due = [
    ...state.contacts
      .filter((c) => c.nextFollowUp && c.nextFollowUp <= date)
      .map((c) => ({
        kind: "Person",
        name: c.name,
        detail: c.company,
        date: c.nextFollowUp,
        open: () => openPerson(c.id),
        done: () => act("saveContact", { id: c.id, nextFollowUp: "" }),
      })),
    ...open
      .filter((d) => d.nextFollowUp && d.nextFollowUp <= date)
      .map((d) => ({
        kind: "Deal",
        name: d.title,
        detail: d.nextStep || d.company,
        date: d.nextFollowUp,
        open: () => openDeal(d.id),
        done: () => act("saveDeal", { id: d.id, nextFollowUp: "" }),
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const drafts = state.drafts.filter((d) => d.status !== "approved");
  const stages = [
    "discovery",
    "contacted",
    "qualified",
    "proposal",
    "negotiation",
  ];
  const total = open.reduce((n, d) => n + d.value, 0);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </div>
          <h1>A little progress, every day.</h1>
          <p>
            Here’s what needs your attention at {state.profile.businessName}.
          </p>
        </div>
        <button className="btn" onClick={() => navigate("People")}>
          <Users size={18} />
          View people
        </button>
      </div>
      <div className="stats-grid">
        {[
          [Clock3, "Follow-ups due", due.length, "A clear next conversation"],
          [
            BriefcaseBusiness,
            "Open pipeline",
            <Money value={total} currency={state.profile.currency} />,
            `${open.length} active ${open.length === 1 ? "deal" : "deals"}`,
          ],
          [
            FileText,
            "Drafts to review",
            drafts.length,
            "Your approval comes first",
          ],
          [
            Users,
            "People in your CRM",
            state.contacts.length,
            "Relationships worth keeping",
          ],
        ].map(([Icon, label, value, note]) => (
          <div className="stat-card" key={label}>
            <div>
              <span className="stat-label">{label}</span>
              <span className="stat-icon">
                <Icon size={20} />
              </span>
            </div>
            <strong>{value}</strong>
            <span className="muted">{note}</span>
          </div>
        ))}
      </div>
      <div className="today-grid">
        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Your next conversations</h2>
              <p className="muted">Due today and anything still waiting.</p>
            </div>
            <Badge tone="blue">{due.length} due</Badge>
          </div>
          {!due.length ? (
            <Empty title="You’re caught up.">
              Add a follow-up date to a person or deal to see it here.
            </Empty>
          ) : (
            <div className="task-list">
              {due.map((task, i) => (
                <div className="task-row" key={`${task.kind}-${i}`}>
                  <button
                    className="task-check"
                    aria-label={`Clear follow-up for ${task.name}`}
                    title="Clear reminder (does not record a conversation)"
                    onClick={() => task.done().catch(() => {})}
                  >
                    <CheckCircle2 size={21} />
                  </button>
                  <button className="task-info" onClick={task.open}>
                    <strong>{task.name}</strong>
                    <span>
                      {task.kind} · {task.detail || "Follow up"}
                    </span>
                  </button>
                  <Badge tone={task.date < date ? "amber" : ""}>
                    {task.date < date ? "Overdue" : dateLabel(task.date)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
          <div className="card-foot muted">
            Clearing a reminder doesn’t record a conversation. Log the actual
            interaction on the person or deal.
          </div>
        </section>
        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Pipeline at a glance</h2>
              <p className="muted">
                Your open deals, from first hello to decision.
              </p>
            </div>
          </div>
          <div className="pipeline-summary">
            {stages.map((stage, i) => {
              const count = open.filter((d) => d.stage === stage).length;
              return (
                <button
                  key={stage}
                  onClick={() => navigate("Deals")}
                  className="pipeline-summary-row"
                >
                  <span className={`stage-dot stage-${stage}`} />
                  <span className="capitalize">{stage}</span>
                  <span className="mini-track">
                    <span
                      style={{
                        width: `${Math.max(count ? 9 : 0, open.length ? (count / open.length) * 100 : 0)}%`,
                        opacity: 1 - i * 0.1,
                      }}
                    />
                  </span>
                  <strong>{count}</strong>
                </button>
              );
            })}
          </div>
          <button className="btn full ghost" onClick={() => navigate("Deals")}>
            Open deals pipeline
          </button>
        </section>
      </div>
      <div className="today-grid lower">
        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Ready for your review</h2>
              <p className="muted">
                Draft, edit, approve. You decide what happens next.
              </p>
            </div>
          </div>
          {!drafts.length ? (
            <Empty title="No drafts waiting.">
              Open a person to start a message.
            </Empty>
          ) : (
            <div className="review-list">
              {drafts.slice(0, 4).map((d) => {
                const c = state.contacts.find((c) => c.id === d.contactId);
                return (
                  <button key={d.id} onClick={() => openPerson(d.contactId)}>
                    <span className="avatar">
                      {(c?.name || "?").slice(0, 1)}
                    </span>
                    <span>
                      <strong>{c?.name || "Contact"}</strong>
                      <small>{d.subject || "Untitled message"}</small>
                    </span>
                    <Badge>Review draft</Badge>
                  </button>
                );
              })}
            </div>
          )}
        </section>
        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Recent activity</h2>
              <p className="muted">
                Workspace changes and recorded interactions.
              </p>
            </div>
          </div>
          {!state.activity.length ? (
            <Empty title="A fresh start.">
              Add a person or deal to get moving.
            </Empty>
          ) : (
            <ol className="activity-list">
              {[...state.activity]
                .sort((a, b) => b.at.localeCompare(a.at))
                .slice(0, 5)
                .map((a) => (
                  <li key={a.id}>
                    <span className="activity-dot" />
                    <div>
                      <p>{a.summary}</p>
                      <small className="muted">{dateLabel(a.at)}</small>
                    </div>
                  </li>
                ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
function WorkspaceSettings({ state, act, guest, notify }) {
  const [form, setForm] = useState({ ...state.profile }),
    [saving, setSaving] = useState(false),
    [restore, setRestore] = useState(null),
    [fileError, setFileError] = useState("");
  const priorProfile = useRef(state.profile);
  useEffect(() => {
    const prior = priorProfile.current;
    setForm((current) =>
      JSON.stringify(current) === JSON.stringify(prior)
        ? { ...state.profile }
        : current,
    );
    priorProfile.current = state.profile;
  }, [state.profile]);
  async function load(e) {
    setFileError("");
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      if (f.size > 5 * 1024 * 1024)
        throw new Error("Choose a backup smaller than 5 MB.");
      const data = JSON.parse(await f.text());
      if (
        data.format !== "crm-starter-backup" ||
        data.version !== 1 ||
        !data.state ||
        typeof data.state.profile?.businessName !== "string" ||
        !data.state.profile.businessName.trim() ||
        ![
          "contacts",
          "deals",
          "network",
          "interactions",
          "drafts",
          "activity",
        ].every((key) => Array.isArray(data.state[key]))
      )
        throw new Error("Choose a CRM Starter v1 JSON backup.");
      setRestore(data);
    } catch (err) {
      setFileError(err.message);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MAKE IT YOURS</div>
          <h1>Workspace settings</h1>
          <p>A few useful details. No accounts or integrations to manage.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="card settings-card">
          <h2>Business profile</h2>
          <p className="muted">
            Used in your workspace and editable message templates.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await act("saveProfile", form);
                notify("Business profile saved.");
              } catch {
              } finally {
                setSaving(false);
              }
            }}
          >
            <div className="form-grid">
              {[
                ["businessName", "Business name *"],
                ["senderName", "Your name *"],
                ["senderEmail", "Your email"],
              ].map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    required={key !== "senderEmail"}
                    type={key === "senderEmail" ? "email" : "text"}
                    value={form[key]}
                    onChange={(e) =>
                      setForm({ ...form, [key]: e.target.value })
                    }
                  />
                </Field>
              ))}
              <Field label="Currency">
                <select
                  value={form.currency}
                  disabled={state.deals.some((deal) => deal.value > 0)}
                  onChange={(e) =>
                    setForm({ ...form, currency: e.target.value })
                  }
                >
                  {["USD", "EUR", "GBP", "CAD", "AUD", "INR"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <div className="span-2">
                <Field label="What your business does">
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </Field>
              </div>
              <div className="span-2">
                <Field label="Your ideal customer">
                  <textarea
                    rows={2}
                    value={form.idealCustomer}
                    onChange={(e) =>
                      setForm({ ...form, idealCustomer: e.target.value })
                    }
                  />
                </Field>
              </div>
            </div>
            <p className="muted help-text">
              Deal values use this currency. Currency is locked while valued
              deals exist, so amounts cannot be silently re-labeled. Profile
              edits clear message approvals.
            </p>
            <div className="form-actions">
              <button className="btn primary" disabled={saving}>
                {saving ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        </section>
        <div>
          <section className="card settings-card">
            <span className="setting-icon">
              <Database />
            </span>
            <h2>Your data stays local</h2>
            <p className="muted">
              {guest
                ? "This guest session uses an isolated in-memory database. It cannot access your saved business workspace."
                : "Your business workspace is saved in a SQLite database on this computer. It persists when the app restarts."}
            </p>
            <p className="muted">
              A code copy has its own data. This version doesn’t synchronize
              across teammates or devices.
            </p>
            <Badge tone="blue">
              {guest ? "Temporary guest session" : "Saved on this device"}
            </Badge>
          </section>
          <section className="card settings-card">
            <h2>Back up & restore</h2>
            <p className="muted">
              Download a JSON copy before switching devices or making large
              changes. Keep it private.
            </p>
            <div className="backup-actions">
              <a className="btn" href="/api/export" download>
                <Download size={18} />
                Download backup
              </a>
              <label className="btn file-btn">
                <Upload size={18} />
                Choose backup
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={load}
                />
              </label>
            </div>
            {fileError && (
              <p className="alert error" role="alert">
                {fileError}
              </p>
            )}
            <p className="muted help-text">
              Restore replaces the current{" "}
              {guest ? "demo session" : "workspace"} after validation. All
              message approvals are cleared.
            </p>
          </section>
          <section className="card settings-card">
            <ShieldCheck size={24} />
            <h2>Human review, always</h2>
            <p className="muted">
              There is no automatic sending. Approve the exact recipient and
              message before copying it for a manual handoff. Edits clear
              approval.
            </p>
          </section>
        </div>
      </div>
      {restore && (
        <Modal title="Restore this backup?" onClose={() => setRestore(null)}>
          <p>
            This will replace your current{" "}
            {guest ? "guest demo" : "local business workspace"} with{" "}
            <strong>
              {restore.state.profile?.businessName || "the backup workspace"}
            </strong>
            .
          </p>
          <p>
            {restore.state.contacts?.length || 0} people ·{" "}
            {restore.state.deals?.length || 0} deals. All approvals will reset.
            Download your current backup first if you need to keep it.
          </p>
          <div className="form-actions">
            <button className="btn" onClick={() => setRestore(null)}>
              Cancel
            </button>
            <button
              className="btn primary"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await act("restore", { state: restore.state });
                  setRestore(null);
                  notify(
                    "Backup restored. Message approvals have been cleared.",
                  );
                } catch {
                } finally {
                  setSaving(false);
                }
              }}
            >
              Replace current workspace
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
