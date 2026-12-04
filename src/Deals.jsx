import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  CalendarDays,
  ArrowUpRight,
  MessageSquare,
  BriefcaseBusiness,
  Check,
  Pencil,
} from "lucide-react";
import { Modal, Field, Empty, Badge, Money, dateLabel } from "./ui.jsx";
import "./features.css";

const STAGES = [
  ["discovery", "Discovery"],
  ["contacted", "Contacted"],
  ["qualified", "Qualified"],
  ["proposal", "Proposal"],
  ["negotiation", "Negotiation"],
  ["won", "Won"],
  ["lost", "Lost"],
];
const STAGE_NAME = Object.fromEntries(STAGES);
const CLOSED = new Set(["won", "lost"]);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const blankDeal = () => ({
  title: "",
  company: "",
  contactId: "",
  stage: "discovery",
  value: "",
  expectedCloseDate: "",
  nextStep: "",
  nextFollowUp: "",
  notes: "",
});

export default function Deals({
  state,
  act,
  openPerson,
  focusId,
  onFocusHandled,
}) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("pipeline");
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [addingInteraction, setAddingInteraction] = useState(false);
  const [interaction, setInteraction] = useState({
    type: "Note",
    summary: "",
    occurredAt: today(),
  });
  useEffect(() => {
    if (focusId) {
      setSelectedId(focusId);
      onFocusHandled?.();
    }
  }, [focusId, onFocusHandled]);
  const selected = state.deals.find((d) => d.id === selectedId);
  const contacts = new Map(state.contacts.map((c) => [c.id, c]));
  const filtered = useMemo(
    () =>
      state.deals.filter((d) =>
        `${d.title} ${d.company} ${state.contacts.find((c) => c.id === d.contactId)?.name || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [state.deals, state.contacts, query],
  );
  const active = state.deals.filter((d) => !CLOSED.has(d.stage));
  const won = state.deals.filter((d) => d.stage === "won");
  const lost = state.deals.filter((d) => d.stage === "lost");
  const overdue = active.filter(
    (d) => d.nextFollowUp && d.nextFollowUp < today(),
  );
  const selectedInteractions = selected
    ? state.interactions
        .filter((i) => i.dealId === selected.id)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    : [];
  async function saveDeal(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const next = await act("saveDeal", {
        ...editing,
        value: Number(editing.value || 0),
      });
      if (!editing.id) {
        const created = next.deals.find(
          (d) => !state.deals.some((old) => old.id === d.id),
        );
        if (created) setSelectedId(created.id);
      }
      setEditing(null);
    } catch {
    } finally {
      setSaving(false);
    }
  }
  async function saveInteraction(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await act("addInteraction", {
        ...interaction,
        occurredAt: new Date(
          `${interaction.occurredAt}T12:00:00`,
        ).toISOString(),
        dealId: selected.id,
        contactId: selected.contactId || "",
      });
      setAddingInteraction(false);
      setInteraction({ type: "Note", summary: "", occurredAt: today() });
    } catch {
    } finally {
      setSaving(false);
    }
  }
  function edit(d) {
    setEditing(
      d
        ? Object.fromEntries(
            ["id", ...Object.keys(blankDeal())].map((k) => [k, d[k] ?? ""]),
          )
        : blankDeal(),
    );
  }
  function card(d) {
    const person = contacts.get(d.contactId);
    return (
      <button
        className="deal-card"
        key={d.id}
        onClick={() => setSelectedId(d.id)}
        aria-label={`Open deal ${d.title}`}
      >
        <span className="deal-card-company">
          {d.company || person?.company || "No company"}
        </span>
        <strong>{d.title}</strong>
        <span className="deal-card-value">
          <Money value={d.value} currency={state.profile.currency} />
        </span>
        {person && <span className="deal-card-person">{person.name}</span>}
        {d.nextStep && <span className="deal-next-step">{d.nextStep}</span>}
        {d.nextFollowUp && !CLOSED.has(d.stage) && (
          <span
            className={`deal-card-date ${d.nextFollowUp < today() ? "overdue" : ""}`}
          >
            <CalendarDays size={15} />
            {dateLabel(d.nextFollowUp)}
            {d.nextFollowUp < today() ? " · overdue" : ""}
          </span>
        )}
      </button>
    );
  }
  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">FROM FIRST CONVERSATION TO CLOSE</div>
          <h1>Deals</h1>
          <p className="muted">
            Keep every opportunity moving with a clear next step.
          </p>
        </div>
        <button className="btn primary" onClick={() => edit()}>
          <Plus size={18} />
          Add deal
        </button>
      </div>
      <div className="deal-summary">
        <div className="card metric">
          <span>Open pipeline</span>
          <strong>
            <Money
              value={active.reduce((n, d) => n + d.value, 0)}
              currency={state.profile.currency}
            />
          </strong>
          <small>
            {active.length} active{" "}
            {active.length === 1 ? "opportunity" : "opportunities"} · unweighted
            value
          </small>
        </div>
        <div className="card metric">
          <span>Won business</span>
          <strong>
            <Money
              value={won.reduce((n, d) => n + d.value, 0)}
              currency={state.profile.currency}
            />
          </strong>
          <small>
            {won.length} {won.length === 1 ? "deal" : "deals"} marked won
          </small>
        </div>
        <div className="card metric">
          <span>Follow-ups overdue</span>
          <strong>{overdue.length}</strong>
          <small>
            {overdue.length
              ? "Choose an opportunity and plan the next step."
              : "Your open deals have no overdue follow-ups."}
          </small>
        </div>
      </div>
      <div className="feature-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input
            aria-label="Search deals"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search deals, companies, people…"
          />
        </label>
        <div className="segmented" aria-label="Deal view">
          <button
            className={view === "pipeline" ? "active" : ""}
            onClick={() => setView("pipeline")}
          >
            Pipeline
          </button>
          <button
            className={view === "won" ? "active" : ""}
            onClick={() => setView("won")}
          >
            Won ({won.length})
          </button>
          <button
            className={view === "lost" ? "active" : ""}
            onClick={() => setView("lost")}
          >
            Lost ({lost.length})
          </button>
        </div>
      </div>
      {view === "pipeline" ? (
        <>
          <p className="board-hint muted">
            Open a deal to update its stage, record a conversation, or set a
            follow-up. Scroll across to see every stage.
          </p>
          <div className="pipeline-board" aria-label="Deals pipeline">
            {STAGES.filter(([id]) => id !== "lost").map(([id, label]) => {
              const deals = filtered.filter((d) => d.stage === id);
              return (
                <section
                  className={`pipeline-column stage-${id}`}
                  key={id}
                  aria-label={`${label} deals`}
                >
                  <div className="pipeline-column-heading">
                    <span className="stage-dot" />
                    <h2>{label}</h2>
                    <span className="stage-count">{deals.length}</span>
                  </div>
                  <div className="pipeline-column-value">
                    <Money
                      value={deals.reduce((n, d) => n + d.value, 0)}
                      currency={state.profile.currency}
                    />
                  </div>
                  <div className="pipeline-cards">
                    {deals.map(card)}
                    {!deals.length && (
                      <div className="empty-lane">
                        {query ? "No matching deals" : "No deals yet"}
                      </div>
                    )}
                  </div>
                  <button
                    className="lane-add"
                    onClick={() => setEditing({ ...blankDeal(), stage: id })}
                  >
                    <Plus size={16} />
                    Add deal
                  </button>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <div className="closed-deals-grid">
          {filtered.filter((d) => d.stage === view).map(card)}
          {!filtered.some((d) => d.stage === view) && (
            <Empty
              title={`No ${view} deals${query ? " match this search" : ""}`}
            >
              <p>
                Closed opportunities will appear here when you update their
                stage.
              </p>
            </Empty>
          )}
        </div>
      )}

      {selected && !editing && (
        <Modal
          title={selected.title}
          onClose={() => {
            setSelectedId(null);
            setAddingInteraction(false);
          }}
          wide
        >
          <div className="deal-detail-top">
            <div>
              <Badge
                tone={
                  selected.stage === "won"
                    ? "success"
                    : selected.stage === "lost"
                      ? "neutral"
                      : "blue"
                }
              >
                {STAGE_NAME[selected.stage]}
              </Badge>
              <p className="muted">
                {selected.company ||
                  contacts.get(selected.contactId)?.company ||
                  "No company"}
              </p>
            </div>
            <div className="deal-detail-value">
              <Money value={selected.value} currency={state.profile.currency} />
            </div>
          </div>
          <div className="detail-facts">
            <div>
              <span>Primary contact</span>
              {contacts.get(selected.contactId) ? (
                <button
                  className="text-link"
                  onClick={() => {
                    setSelectedId(null);
                    openPerson(selected.contactId);
                  }}
                >
                  {contacts.get(selected.contactId).name}
                  <ArrowUpRight size={15} />
                </button>
              ) : (
                <strong>No contact linked</strong>
              )}
            </div>
            <div>
              <span>Expected close</span>
              <strong>
                {selected.expectedCloseDate
                  ? dateLabel(selected.expectedCloseDate)
                  : "Not set"}
              </strong>
            </div>
            <div>
              <span>Next follow-up</span>
              <strong
                className={
                  !CLOSED.has(selected.stage) &&
                  selected.nextFollowUp &&
                  selected.nextFollowUp < today()
                    ? "overdue"
                    : ""
                }
              >
                {selected.nextFollowUp
                  ? dateLabel(selected.nextFollowUp)
                  : "Not set"}
              </strong>
            </div>
          </div>
          <div className="next-step-box">
            <span className="eyebrow">NEXT STEP</span>
            <p>
              {selected.nextStep ||
                "Add a concrete next step to keep this deal moving."}
            </p>
            <button className="btn" onClick={() => edit(selected)}>
              <Pencil size={16} />
              Edit deal & stage
            </button>
          </div>
          {selected.notes && (
            <section className="detail-section">
              <h3>Notes</h3>
              <p className="preserve-lines">{selected.notes}</p>
            </section>
          )}
          <section className="detail-section">
            <div className="section-row">
              <h3>
                <MessageSquare size={18} />
                Interactions
              </h3>
              <button
                className="btn"
                onClick={() => setAddingInteraction((v) => !v)}
              >
                <Plus size={16} />
                Log interaction
              </button>
            </div>
            <p className="muted">
              Record what actually happened. Stage changes are kept separately
              below.
            </p>
            {addingInteraction && (
              <form onSubmit={saveInteraction} className="inline-form">
                <div className="form-grid">
                  <Field label="Interaction type">
                    <select
                      value={interaction.type}
                      onChange={(e) =>
                        setInteraction({ ...interaction, type: e.target.value })
                      }
                    >
                      {[
                        "Note",
                        "Email sent",
                        "Reply received",
                        "Call",
                        "Meeting",
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Date">
                    <input
                      type="date"
                      required
                      max={today()}
                      value={interaction.occurredAt}
                      onChange={(e) =>
                        setInteraction({
                          ...interaction,
                          occurredAt: e.target.value,
                        })
                      }
                    />
                  </Field>
                </div>
                <Field label="What happened?">
                  <textarea
                    required
                    rows={3}
                    value={interaction.summary}
                    onChange={(e) =>
                      setInteraction({
                        ...interaction,
                        summary: e.target.value,
                      })
                    }
                    placeholder="Capture the conversation, outcome, and agreed next step."
                  />
                </Field>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setAddingInteraction(false)}
                  >
                    Cancel
                  </button>
                  <button className="btn primary" disabled={saving}>
                    {saving ? "Saving…" : "Save interaction"}
                  </button>
                </div>
              </form>
            )}
            <div className="feature-timeline">
              {selectedInteractions.map((i) => (
                <div key={i.id} className="timeline-entry">
                  <span className="timeline-icon">
                    <MessageSquare size={16} />
                  </span>
                  <div>
                    <strong>{i.type}</strong>
                    <span className="timeline-date">
                      {dateLabel(i.occurredAt)}
                    </span>
                    <p className="preserve-lines">{i.summary}</p>
                  </div>
                </div>
              ))}
              {!selectedInteractions.length && (
                <p className="muted">
                  No interactions logged for this deal yet.
                </p>
              )}
            </div>
          </section>
          <section className="detail-section">
            <h3>
              <BriefcaseBusiness size={18} />
              Stage history
            </h3>
            <div className="feature-timeline">
              {[...(selected.history || [])].reverse().map((h) => (
                <div key={h.id} className="timeline-entry">
                  <span className="timeline-icon">
                    <Check size={16} />
                  </span>
                  <div>
                    <strong>
                      {h.from ? `${STAGE_NAME[h.from] || h.from} → ` : ""}
                      {STAGE_NAME[h.to] || h.to}
                    </strong>
                    <span className="timeline-date">{dateLabel(h.at)}</span>
                  </div>
                </div>
              ))}
              {!selected.history?.length && (
                <p className="muted">
                  Future stage changes will be recorded here.
                </p>
              )}
            </div>
          </section>
        </Modal>
      )}

      {editing && (
        <Modal
          title={editing.id ? "Edit deal" : "Add deal"}
          onClose={() => !saving && setEditing(null)}
          wide
        >
          <form onSubmit={saveDeal}>
            <Field label="Deal name">
              <input
                autoFocus
                required
                maxLength={240}
                value={editing.title}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value })
                }
                placeholder="e.g. Website redesign"
              />
            </Field>
            <div className="form-grid">
              <Field label="Company">
                <input
                  maxLength={240}
                  value={editing.company}
                  onChange={(e) =>
                    setEditing({ ...editing, company: e.target.value })
                  }
                />
              </Field>
              <Field label="Primary contact">
                <select
                  value={editing.contactId}
                  onChange={(e) => {
                    const c = contacts.get(e.target.value);
                    setEditing({
                      ...editing,
                      contactId: e.target.value,
                      company: editing.company || c?.company || "",
                    });
                  }}
                >
                  <option value="">No contact linked</option>
                  {state.contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` · ${c.company}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Stage">
                <select
                  value={editing.stage}
                  onChange={(e) =>
                    setEditing({ ...editing, stage: e.target.value })
                  }
                >
                  {STAGES.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={`Deal value (${state.profile.currency})`}>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  max="1000000000000"
                  value={editing.value}
                  onChange={(e) =>
                    setEditing({ ...editing, value: e.target.value })
                  }
                  placeholder="0"
                />
              </Field>
              <Field label="Expected close date">
                <input
                  type="date"
                  value={editing.expectedCloseDate}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      expectedCloseDate: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Next follow-up">
                <input
                  type="date"
                  value={editing.nextFollowUp}
                  onChange={(e) =>
                    setEditing({ ...editing, nextFollowUp: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Next step">
              <input
                maxLength={1000}
                value={editing.nextStep}
                onChange={(e) =>
                  setEditing({ ...editing, nextStep: e.target.value })
                }
                placeholder="e.g. Share the project scope on Friday"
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
              Choose a stage based on your conversation. Updating it records a
              stage change.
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
                {saving ? "Saving…" : "Save deal"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
