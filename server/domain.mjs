import { randomUUID } from "node:crypto";

export class AppError extends Error {
  constructor(status, message, code = "VALIDATION") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (message) => {
  throw new AppError(400, message);
};
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
export const STAGES = [
  "discovery",
  "contacted",
  "qualified",
  "proposal",
  "negotiation",
  "won",
  "lost",
];
export const CATEGORIES = ["LinkedIn", "School", "Company", "My contacts"];
const STATUS = ["New", "Contacted", "In conversation", "Customer", "Not a fit"];
const PRIORITY = ["High", "Medium", "Low"];
const TYPES = ["Note", "Email sent", "Reply received", "Call", "Meeting"];
const COLLECTIONS = [
  "contacts",
  "deals",
  "network",
  "interactions",
  "drafts",
  "activity",
];
export function object(value, name = "Object") {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail(`${name} must be an object.`);
  return value;
}
export function keys(value, allowed, name = "Object") {
  object(value, name);
  const unknown = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknown) fail(`${name} contains an unsupported field: ${unknown}.`);
}
function string(value, name, { required = false, max = 20000 } = {}) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") fail(`${name} must be text.`);
  value = value.trim();
  if (required && !value) fail(`${name} is required.`);
  if (value.length > max)
    fail(`${name} is too long (maximum ${max} characters).`);
  return value;
}
function id(value, name = "ID", required = false) {
  const result = string(value, name, { required, max: 120 });
  if (result && !/^[\w-]+$/.test(result))
    fail(`${name} contains invalid characters.`);
  return result;
}
function choice(value, allowed, fallback, name) {
  value ??= fallback;
  if (!allowed.includes(value))
    fail(`${name} must be one of: ${allowed.join(", ")}.`);
  return value;
}
function email(value, name = "Email") {
  value = string(value, name, { max: 320 });
  if (
    value &&
    (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) || /[\r\n]/.test(value))
  )
    fail(`${name} is invalid.`);
  return value;
}
function link(value) {
  value = string(value, "LinkedIn URL", { max: 2000 });
  if (!value) return "";
  let url;
  try {
    url = new URL(value);
  } catch {
    fail("LinkedIn URL must be a complete https:// URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !/(^|\.)linkedin\.com$/i.test(url.hostname)
  )
    fail("Use an HTTPS LinkedIn profile URL.");
  return url.href;
}
function date(value, name) {
  value = string(value, name, { max: 10 });
  if (
    value &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value)
  )
    fail(`${name} must be a valid YYYY-MM-DD date.`);
  return value;
}
function timestamp(value, name, fallback) {
  value = string(value || fallback, name, { required: true, max: 40 });
  if (!Number.isFinite(Date.parse(value)))
    fail(`${name} must be a valid timestamp.`);
  return new Date(value).toISOString();
}
function boolean(value, fallback = false) {
  value ??= fallback;
  if (typeof value !== "boolean") fail("Do not contact must be true or false.");
  return value;
}
function amount(value) {
  value ??= 0;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1e12
  )
    fail("Deal value must be a non-negative number below 1 trillion.");
  return Math.round(value * 100) / 100;
}
export function normalizeProfile(value) {
  keys(
    value,
    [
      "businessName",
      "description",
      "idealCustomer",
      "senderName",
      "senderEmail",
      "currency",
    ],
    "Business profile",
  );
  const currency = string(value.currency || "USD", "Currency", {
    max: 3,
  }).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency))
    fail("Currency must be a three-letter currency code.");
  try {
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(1);
  } catch {
    fail("Currency is invalid.");
  }
  return {
    businessName: string(value.businessName, "Business name", {
      required: true,
      max: 160,
    }),
    description: string(value.description, "Business description"),
    idealCustomer: string(value.idealCustomer, "Ideal customer"),
    senderName: string(value.senderName, "Your name", {
      required: true,
      max: 160,
    }),
    senderEmail: email(value.senderEmail),
    currency,
  };
}
export function emptyState(profile) {
  return {
    schemaVersion: 1,
    revision: 0,
    profile: normalizeProfile(profile),
    ...Object.fromEntries(COLLECTIONS.map((name) => [name, []])),
  };
}
const contactFields = [
  "id",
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
  "createdAt",
  "updatedAt",
];
function normalizeContact(value, now) {
  keys(value, contactFields, "Contact");
  return {
    id: id(value.id) || randomUUID(),
    name: string(value.name, "Contact name", { required: true, max: 200 }),
    company: string(value.company, "Company", { max: 200 }),
    title: string(value.title, "Title", { max: 240 }),
    email: email(value.email),
    linkedin: link(value.linkedin),
    status: choice(value.status, STATUS, "New", "Contact status"),
    priority: choice(value.priority, PRIORITY, "Medium", "Priority"),
    nextFollowUp: date(value.nextFollowUp, "Follow-up"),
    notes: string(value.notes, "Notes"),
    doNotContact: boolean(value.doNotContact),
    createdAt: timestamp(value.createdAt, "Created at", now),
    updatedAt: timestamp(value.updatedAt, "Updated at", now),
  };
}
const dealFields = [
  "id",
  "title",
  "company",
  "contactId",
  "stage",
  "value",
  "expectedCloseDate",
  "nextStep",
  "nextFollowUp",
  "notes",
  "history",
  "createdAt",
  "updatedAt",
];
function normalizeDeal(value, now) {
  keys(value, dealFields, "Deal");
  if (
    value.history !== undefined &&
    (!Array.isArray(value.history) || value.history.length > 10000)
  )
    fail("Deal history must be an array.");
  return {
    id: id(value.id) || randomUUID(),
    title: string(value.title, "Deal title", { required: true, max: 240 }),
    company: string(value.company, "Company", { max: 200 }),
    contactId: id(value.contactId, "Contact ID"),
    stage: choice(value.stage, STAGES, "discovery", "Deal stage"),
    value: amount(value.value),
    expectedCloseDate: date(value.expectedCloseDate, "Expected close date"),
    nextStep: string(value.nextStep, "Next step", { max: 2000 }),
    nextFollowUp: date(value.nextFollowUp, "Follow-up"),
    notes: string(value.notes, "Notes"),
    history: (value.history || []).map((entry) => {
      keys(entry, ["id", "from", "to", "at"], "Stage history");
      return {
        id: id(entry.id) || randomUUID(),
        from: choice(entry.from || "", ["", ...STAGES], "", "Previous stage"),
        to: choice(entry.to, STAGES, "discovery", "New stage"),
        at: timestamp(entry.at, "Stage timestamp", now),
      };
    }),
    createdAt: timestamp(value.createdAt, "Created at", now),
    updatedAt: timestamp(value.updatedAt, "Updated at", now),
  };
}
const networkFields = [
  "id",
  "name",
  "company",
  "title",
  "email",
  "linkedin",
  "category",
  "affiliation",
  "relationship",
  "notes",
  "contactId",
];
function normalizeNetwork(value) {
  keys(value, networkFields, "Network contact");
  return {
    id: id(value.id) || randomUUID(),
    name: string(value.name, "Network contact name", {
      required: true,
      max: 200,
    }),
    company: string(value.company, "Company", { max: 200 }),
    title: string(value.title, "Title", { max: 240 }),
    email: email(value.email),
    linkedin: link(value.linkedin),
    category: choice(
      value.category,
      CATEGORIES,
      "My contacts",
      "Network category",
    ),
    affiliation: string(value.affiliation, "Affiliation", { max: 240 }),
    relationship: string(value.relationship, "Relationship", { max: 2000 }),
    notes: string(value.notes, "Notes"),
    contactId: id(value.contactId, "Contact ID"),
  };
}
function normalizeInteraction(value, now) {
  keys(
    value,
    ["id", "contactId", "dealId", "type", "summary", "occurredAt", "createdAt"],
    "Interaction",
  );
  const result = {
    id: id(value.id) || randomUUID(),
    contactId: id(value.contactId, "Contact ID"),
    dealId: id(value.dealId, "Deal ID"),
    type: choice(value.type, TYPES, "Note", "Interaction type"),
    summary: string(value.summary, "Interaction summary", { required: true }),
    occurredAt: timestamp(value.occurredAt, "Interaction time", now),
    createdAt: timestamp(value.createdAt, "Created at", now),
  };
  if (!result.contactId && !result.dealId)
    fail("Link the interaction to a person or deal.");
  return result;
}
function normalizeDraft(value, now) {
  keys(
    value,
    [
      "id",
      "contactId",
      "subject",
      "body",
      "version",
      "status",
      "approval",
      "createdAt",
      "updatedAt",
    ],
    "Draft",
  );
  if (typeof value.subject === "string" && /[\r\n]/.test(value.subject))
    fail("Subject must be a single line.");
  if (
    value.version !== undefined &&
    (!Number.isSafeInteger(value.version) || value.version < 1)
  )
    fail("Draft version is invalid.");
  let approval = null;
  if (value.approval) {
    keys(value.approval, ["version", "recipient", "approvedAt"], "Approval");
    approval = {
      version: value.approval.version,
      recipient: email(value.approval.recipient),
      approvedAt: timestamp(
        value.approval.approvedAt,
        "Approval timestamp",
        now,
      ),
    };
  }
  return {
    id: id(value.id) || randomUUID(),
    contactId: id(value.contactId, "Contact ID", true),
    subject: string(value.subject, "Subject", { required: true, max: 500 }),
    body: string(value.body, "Message", { required: true }),
    version: value.version || 1,
    status: choice(
      value.status,
      ["draft", "approved"],
      "draft",
      "Draft status",
    ),
    approval,
    createdAt: timestamp(value.createdAt, "Created at", now),
    updatedAt: timestamp(value.updatedAt, "Updated at", now),
  };
}
function normalizeActivity(value, now) {
  keys(value, ["id", "type", "summary", "at"], "Activity");
  return {
    id: id(value.id) || randomUUID(),
    type: string(value.type, "Activity type", { required: true, max: 100 }),
    summary: string(value.summary, "Activity summary", {
      required: true,
      max: 2000,
    }),
    at: timestamp(value.at, "Activity time", now),
  };
}
function lookup(state, name, key) {
  const item = state[name].find((item) => item.id === key);
  if (!item)
    throw new AppError(
      404,
      `${name === "contacts" ? "Contact" : name === "deals" ? "Deal" : "Record"} was not found.`,
      "NOT_FOUND",
    );
  return item;
}
function validateRefs(state) {
  for (const name of COLLECTIONS) {
    const ids = new Set();
    for (const item of state[name]) {
      if (ids.has(item.id)) fail(`Duplicate ID in ${name}.`);
      ids.add(item.id);
    }
  }
  for (const deal of state.deals)
    if (deal.contactId) lookup(state, "contacts", deal.contactId);
  for (const entry of state.network)
    if (entry.contactId) lookup(state, "contacts", entry.contactId);
  for (const interaction of state.interactions) {
    if (interaction.contactId) lookup(state, "contacts", interaction.contactId);
    if (interaction.dealId) {
      lookup(state, "deals", interaction.dealId);
    }
  }
  for (const draft of state.drafts) {
    const contact = lookup(state, "contacts", draft.contactId);
    if (
      draft.status === "approved" &&
      (!draft.approval ||
        draft.approval.version !== draft.version ||
        draft.approval.recipient !== contact.email ||
        !contact.email ||
        contact.doNotContact)
    ) {
      draft.status = "draft";
      draft.approval = null;
    }
    if (draft.status === "draft") draft.approval = null;
  }
}
export function normalizeState(
  value,
  { now = new Date().toISOString(), clearApprovals = false } = {},
) {
  keys(
    value,
    ["schemaVersion", "revision", "profile", ...COLLECTIONS],
    "Backup state",
  );
  if (value.schemaVersion !== 1)
    fail("This backup schema version is not supported.");
  if (!Number.isSafeInteger(value.revision) || value.revision < 0)
    fail("Workspace revision is invalid.");
  const state = {
    schemaVersion: 1,
    revision: value.revision,
    profile: normalizeProfile(value.profile),
  };
  const normalizers = {
    contacts: normalizeContact,
    deals: normalizeDeal,
    network: normalizeNetwork,
    interactions: normalizeInteraction,
    drafts: normalizeDraft,
    activity: normalizeActivity,
  };
  for (const name of COLLECTIONS) {
    if (!Array.isArray(value[name]) || value[name].length > 20000)
      fail(`${name} must be an array with at most 20,000 records.`);
    state[name] = value[name].map((item) => normalizers[name](item, now));
  }
  if (clearApprovals)
    for (const draft of state.drafts) {
      draft.status = "draft";
      draft.approval = null;
    }
  validateRefs(state);
  return state;
}
const editable = (fields, excluded = []) =>
  fields.filter(
    (field) => !["createdAt", "updatedAt", ...excluded].includes(field),
  );
function upsert(state, collection, payload, allowed, normalizer, now) {
  keys(payload, allowed, "Changes");
  const previous = payload.id
    ? lookup(state, collection, id(payload.id, "ID", true))
    : null;
  const item = normalizer(
    {
      ...previous,
      ...payload,
      ...(collection === "contacts" ||
      collection === "deals" ||
      collection === "drafts"
        ? { updatedAt: now }
        : {}),
    },
    now,
  );
  if (previous) state[collection][state[collection].indexOf(previous)] = item;
  else state[collection].push(item);
  return { item, previous };
}
function clearContactApprovals(state, contactId) {
  for (const draft of state.drafts.filter(
    (item) => item.contactId === contactId,
  )) {
    draft.status = "draft";
    draft.approval = null;
  }
}
function sameIdentity(left, right) {
  return Boolean(
    (left.email &&
      right.email &&
      left.email.toLowerCase() === right.email.toLowerCase()) ||
    (left.linkedin &&
      right.linkedin &&
      left.linkedin.replace(/\/$/, "").toLowerCase() ===
        right.linkedin.replace(/\/$/, "").toLowerCase()),
  );
}
export function applyAction(
  previousState,
  type,
  payload,
  now = new Date().toISOString(),
) {
  let state = structuredClone(previousState);
  object(payload, "Action payload");
  let summary;
  switch (type) {
    case "saveProfile": {
      const profile = normalizeProfile(payload);
      if (
        profile.currency !== state.profile.currency &&
        state.deals.some((deal) => deal.value > 0)
      )
        fail(
          "Currency cannot change while valued deals exist. Amounts are not automatically converted.",
        );
      if (JSON.stringify(profile) !== JSON.stringify(state.profile))
        for (const draft of state.drafts) {
          draft.status = "draft";
          draft.approval = null;
        }
      state.profile = profile;
      summary =
        "Updated business profile. Message approvals were cleared after changes.";
      break;
    }
    case "saveContact": {
      const { item, previous } = upsert(
        state,
        "contacts",
        payload,
        editable(contactFields),
        normalizeContact,
        now,
      );
      if (
        previous &&
        (previous.email !== item.email ||
          previous.doNotContact !== item.doNotContact)
      )
        clearContactApprovals(state, item.id);
      summary = `${previous ? "Updated" : "Added"} ${item.name}.`;
      break;
    }
    case "saveDeal": {
      const { item, previous } = upsert(
        state,
        "deals",
        payload,
        editable(dealFields, ["history"]),
        normalizeDeal,
        now,
      );
      if (!previous || previous.stage !== item.stage)
        item.history.push({
          id: randomUUID(),
          from: previous?.stage || "",
          to: item.stage,
          at: now,
        });
      summary =
        previous && previous.stage !== item.stage
          ? `Moved ${item.title} from ${previous.stage} to ${item.stage}.`
          : `${previous ? "Updated" : "Added"} deal: ${item.title}.`;
      break;
    }
    case "saveNetwork": {
      const { item, previous } = upsert(
        state,
        "network",
        payload,
        networkFields,
        normalizeNetwork,
        now,
      );
      summary = `${previous ? "Updated" : "Added"} network contact: ${item.name}.`;
      break;
    }
    case "promoteNetwork": {
      keys(payload, ["id"], "Network selection");
      const entry = lookup(
        state,
        "network",
        id(payload.id, "Network ID", true),
      );
      let contact = entry.contactId
        ? lookup(state, "contacts", entry.contactId)
        : state.contacts.find((contact) => sameIdentity(contact, entry));
      if (!contact) {
        contact = normalizeContact(
          {
            name: entry.name,
            company: entry.company,
            title: entry.title,
            email: entry.email,
            linkedin: entry.linkedin,
            notes: [entry.relationship, entry.notes].filter(Boolean).join("\n"),
          },
          now,
        );
        state.contacts.push(contact);
      }
      entry.contactId = contact.id;
      summary = `Linked ${entry.name} to People.`;
      break;
    }
    case "addInteraction": {
      keys(
        payload,
        ["contactId", "dealId", "type", "summary", "occurredAt"],
        "Interaction",
      );
      const fields = { ...payload };
      if (fields.dealId && !fields.contactId)
        fields.contactId = lookup(state, "deals", fields.dealId).contactId;
      const item = normalizeInteraction(fields, now);
      if (item.dealId && item.contactId) {
        const deal = lookup(state, "deals", item.dealId);
        if (deal.contactId && deal.contactId !== item.contactId)
          fail("Interaction person does not match the current deal contact.");
      }
      state.interactions.push(item);
      summary = `Recorded ${item.type.toLowerCase()}: ${item.summary.slice(0, 160)}`;
      break;
    }
    case "createDraft": {
      keys(payload, ["contactId"], "Draft request");
      const contact = lookup(
        state,
        "contacts",
        id(payload.contactId, "Contact ID", true),
      );
      if (contact.doNotContact) fail("This person is marked do not contact.");
      const firstName = contact.name.split(/\s+/)[0];
      const subject = `Quick conversation${contact.company ? ` about ${contact.company}` : ""}`;
      const body = `Hi ${firstName},\n\nHope your week is going well! I'm ${state.profile.senderName} from ${state.profile.businessName}.${state.profile.description ? ` ${state.profile.description}` : ""}\n\nI'd enjoy learning more about your work${contact.company ? ` at ${contact.company}` : ""}. Would you be open to a 15–30 minute conversation sometime?\n\nThanks,\n${state.profile.senderName}`;
      state.drafts.push(
        normalizeDraft({ contactId: contact.id, subject, body }, now),
      );
      summary = `Created an unapproved draft for ${contact.name}.`;
      break;
    }
    case "saveDraft": {
      keys(payload, ["id", "contactId", "subject", "body"], "Draft changes");
      const previous = payload.id
        ? lookup(state, "drafts", id(payload.id, "Draft ID", true))
        : null;
      const contact = lookup(
        state,
        "contacts",
        id(payload.contactId || previous?.contactId, "Contact ID", true),
      );
      if (contact.doNotContact) fail("This person is marked do not contact.");
      const changed =
        !previous ||
        ["contactId", "subject", "body"].some(
          (key) => own(payload, key) && payload[key] !== previous[key],
        );
      const draft = normalizeDraft(
        {
          ...previous,
          ...payload,
          version: previous ? previous.version + (changed ? 1 : 0) : 1,
          status: changed ? "draft" : previous.status,
          approval: changed ? null : previous.approval,
          updatedAt: now,
        },
        now,
      );
      if (previous) state.drafts[state.drafts.indexOf(previous)] = draft;
      else state.drafts.push(draft);
      summary = "Saved message draft.";
      break;
    }
    case "approveDraft": {
      keys(payload, ["id"], "Draft approval");
      const draft = lookup(state, "drafts", id(payload.id, "Draft ID", true));
      const contact = lookup(state, "contacts", draft.contactId);
      if (contact.doNotContact) fail("This person is marked do not contact.");
      if (!contact.email)
        fail("Add a valid recipient email before approving this draft.");
      draft.status = "approved";
      draft.approval = {
        version: draft.version,
        recipient: contact.email,
        approvedAt: now,
      };
      draft.updatedAt = now;
      summary = `Approved draft version ${draft.version} for ${contact.email}. Delivery remains manual.`;
      break;
    }
    case "importContacts":
    case "importNetwork": {
      keys(payload, ["rows"], "Import");
      if (
        !Array.isArray(payload.rows) ||
        !payload.rows.length ||
        payload.rows.length > 5000
      )
        fail("Import 1–5,000 rows at a time.");
      const collection = type === "importContacts" ? "contacts" : "network";
      const normalizer =
        collection === "contacts" ? normalizeContact : normalizeNetwork;
      const allowed =
        collection === "contacts"
          ? editable(contactFields, ["id"])
          : networkFields.filter(
              (field) => !["id", "contactId"].includes(field),
            );
      const rows = payload.rows.map((row, index) => {
        try {
          keys(row, allowed, `Row ${index + 1}`);
          const fields = { ...row };
          for (const key of ["status", "priority", "category"])
            if (fields[key] === "") delete fields[key];
          if (typeof fields.doNotContact === "string") {
            if (
              !["", "true", "false"].includes(
                fields.doNotContact.trim().toLowerCase(),
              )
            )
              fail("Do not contact must be true or false.");
            fields.doNotContact =
              fields.doNotContact.trim().toLowerCase() === "true";
          }
          return normalizer(fields, now);
        } catch (error) {
          throw new AppError(400, `Row ${index + 1}: ${error.message}`);
        }
      });
      let added = 0;
      for (const row of rows) {
        if (
          !state[collection].some((existing) => sameIdentity(existing, row))
        ) {
          state[collection].push(row);
          added++;
        }
      }
      summary = `Imported ${added} ${collection === "contacts" ? "people" : "network contacts"}; skipped ${rows.length - added} existing identities. Existing records were preserved.`;
      break;
    }
    case "restore": {
      keys(payload, ["state"], "Restore");
      state = normalizeState(payload.state, { now, clearApprovals: true });
      summary = "Restored backup. All message approvals were cleared.";
      break;
    }
    default:
      throw new AppError(400, "Unknown action. No changes were made.");
  }
  validateRefs(state);
  state.revision = previousState.revision + 1;
  state.activity.push({ id: randomUUID(), type, summary, at: now });
  if (state.activity.length > 10000)
    state.activity = state.activity.slice(-10000);
  return normalizeState(state, { now });
}
