import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { once } from "node:events";
import { request as httpRequest } from "node:http";
import { WorkspaceStore } from "../server/store.mjs";
import { emptyState, normalizeState } from "../server/domain.mjs";
import { createApp } from "../server/app.mjs";

const profile = {
  businessName: "Fictional Test Studio",
  senderName: "Alex Sample",
  senderEmail: "alex@studio.example",
  description: "A fictional test business.",
  idealCustomer: "Test customers",
  currency: "USD",
};
const time = "2026-12-04T18:00:00.000Z";
function fixture() {
  const state = emptyState(profile);
  state.contacts.push({
    id: "person-a",
    name: "Jordan Sample",
    company: "Example Customer",
    email: "jordan@customer.example",
  });
  return normalizeState(state, { now: time });
}
function localStore(t, state = fixture()) {
  const store = new WorkspaceStore();
  store.initialize(state);
  t.after(() => store.close());
  return store;
}
function run(store, type, payload) {
  return store.act(type, payload, store.read().revision, time);
}
function removeTemp(directory) {
  const absolute = resolve(directory);
  assert.ok(
    absolute.startsWith(resolve(tmpdir()) + sep) &&
      absolute.includes("crm-starter-backend-"),
  );
  rmSync(absolute, { recursive: true, force: true });
}
function temp(t) {
  const directory = mkdtempSync(join(tmpdir(), "crm-starter-backend-"));
  t?.after(() => removeTemp(directory));
  return directory;
}
async function appHarness(t, opts = {}) {
  const dataDir = temp();
  const app = createApp({
    dataDir,
    sampleFactory: fixture,
    now: () => new Date(time),
    ...opts,
  });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  t.after(async () => {
    await app.close();
    removeTemp(dataDir);
  });
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  async function request(
    path,
    { method = "GET", body, cookie, headers = {} } = {},
  ) {
    const response = await fetch(origin + path, {
      method,
      headers: {
        origin,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const contentType = response.headers.get("content-type") || "";
    return {
      status: response.status,
      data: contentType.includes("json")
        ? await response.json()
        : await response.text(),
      cookie: response.headers.get("set-cookie")?.split(";")[0],
      headers: response.headers,
    };
  }
  return { app, request, dataDir, origin };
}

test("workspace starts empty, validates required profile fields, and persists across restarts", (t) => {
  const directory = temp(t),
    filename = join(directory, "test.sqlite");
  let store = new WorkspaceStore(filename);
  assert.throws(
    () => store.initialize(emptyState({ ...profile, businessName: "" })),
    /Business name is required/,
  );
  store.initialize(emptyState(profile));
  assert.equal(store.read().contacts.length, 0);
  run(store, "saveContact", {
    name: "Persistent Sample",
    email: "persistent@example.test",
  });
  store.close();
  store = new WorkspaceStore(filename);
  assert.equal(store.read().contacts[0].name, "Persistent Sample");
  assert.equal(store.read().revision, 1);
  store.close();
});

test("revision conflict prevents a stale tab from overwriting a contact", (t) => {
  const store = localStore(t);
  const oldRevision = store.read().revision;
  run(store, "saveContact", { id: "person-a", notes: "First tab saved this." });
  assert.throws(
    () =>
      store.act(
        "saveContact",
        { id: "person-a", notes: "Stale overwrite" },
        oldRevision,
        time,
      ),
    (error) => error.status === 409,
  );
  assert.equal(store.read().contacts[0].notes, "First tab saved this.");
  assert.equal(store.read().revision, 1);
});

test("deal stage changes record transitions without manufacturing customer interactions", (t) => {
  const store = localStore(t);
  let state = run(store, "saveDeal", {
    title: "Sample project",
    contactId: "person-a",
    value: 12000,
    stage: "discovery",
  });
  const dealId = state.deals[0].id;
  state = run(store, "saveDeal", { id: dealId, stage: "qualified" });
  assert.deepEqual(
    state.deals[0].history.map((item) => [item.from, item.to]),
    [
      ["", "discovery"],
      ["discovery", "qualified"],
    ],
  );
  state = run(store, "saveDeal", { id: dealId, notes: "Internal research" });
  assert.equal(state.deals[0].history.length, 2);
  assert.equal(state.interactions.length, 0);
  state = run(store, "addInteraction", {
    dealId,
    type: "Meeting",
    summary: "A manually recorded sample meeting.",
  });
  assert.equal(state.interactions[0].contactId, "person-a");
  assert.equal(state.interactions[0].dealId, dealId);
  assert.equal(state.deals[0].stage, "qualified");
  assert.throws(
    () => run(store, "saveProfile", { ...state.profile, currency: "EUR" }),
    /not automatically converted/,
  );
});

test("approvals bind exact draft version and recipient; edits, suppression and profile changes invalidate them", (t) => {
  const store = localStore(t);
  let state = run(store, "createDraft", { contactId: "person-a" });
  const draftId = state.drafts[0].id;
  state = run(store, "approveDraft", { id: draftId });
  assert.deepEqual(state.drafts[0].approval, {
    version: 1,
    recipient: "jordan@customer.example",
    approvedAt: time,
  });
  state = run(store, "saveDraft", {
    id: draftId,
    body: "This exact message needs review again.",
  });
  assert.equal(state.drafts[0].status, "draft");
  assert.equal(state.drafts[0].version, 2);
  assert.equal(state.drafts[0].approval, null);
  run(store, "approveDraft", { id: draftId });
  state = run(store, "saveContact", {
    id: "person-a",
    email: "new@customer.example",
  });
  assert.equal(state.drafts[0].approval, null);
  run(store, "approveDraft", { id: draftId });
  state = run(store, "saveProfile", {
    ...state.profile,
    senderName: "Different Sender",
  });
  assert.equal(state.drafts[0].approval, null);
  run(store, "approveDraft", { id: draftId });
  state = run(store, "saveContact", { id: "person-a", doNotContact: true });
  assert.equal(state.drafts[0].approval, null);
  assert.throws(
    () => run(store, "approveDraft", { id: draftId }),
    /do not contact/,
  );
  assert.throws(
    () => run(store, "createDraft", { contactId: "person-a" }),
    /do not contact/,
  );
  assert.throws(
    () => run(store, "saveDraft", { id: draftId, status: "approved" }),
    /unsupported field/,
  );
});

test("reassigning a deal preserves historical interaction people and stage history", (t) => {
  const store = localStore(t);
  let state = run(store, "saveContact", {
    name: "New Deal Owner",
    email: "owner@example.test",
  });
  const otherId = state.contacts.find((item) => item.id !== "person-a").id;
  state = run(store, "saveDeal", {
    title: "Reassigned project",
    contactId: "person-a",
  });
  const dealId = state.deals[0].id;
  state = run(store, "addInteraction", {
    dealId,
    type: "Meeting",
    summary: "Historical discussion with the original contact.",
  });
  const originalInteraction = structuredClone(state.interactions[0]);
  const originalHistory = structuredClone(state.deals[0].history);
  state = run(store, "saveDeal", { id: dealId, contactId: otherId });
  assert.equal(state.deals[0].contactId, otherId);
  assert.deepEqual(state.interactions[0], originalInteraction);
  assert.deepEqual(state.deals[0].history, originalHistory);
  state = run(store, "addInteraction", {
    dealId,
    type: "Call",
    summary: "New discussion with the current contact.",
  });
  assert.equal(state.interactions[1].contactId, otherId);
  const revision = state.revision;
  assert.throws(
    () =>
      run(store, "addInteraction", {
        dealId,
        contactId: "person-a",
        type: "Meeting",
        summary: "Accidental mismatched person",
      }),
    /current deal contact/,
  );
  assert.equal(store.read().revision, revision);
  state = run(store, "restore", { state });
  assert.equal(state.interactions[0].contactId, "person-a");
  assert.equal(state.interactions[1].contactId, otherId);
});

test("draft subjects reject CR and LF atomically instead of accepting extra header-like lines", (t) => {
  const store = localStore(t);
  let state = run(store, "createDraft", { contactId: "person-a" });
  const draftId = state.drafts[0].id;
  state = run(store, "approveDraft", { id: draftId });
  const baseline = structuredClone(state);
  for (const subject of [
    "Hello\nSecond line",
    "Hello\rBcc: someone@example.test",
    "Hello\r\nSecond line",
    "\nLeading line break",
  ]) {
    assert.throws(
      () => run(store, "saveDraft", { id: draftId, subject }),
      /single line/,
    );
    assert.deepEqual(store.read(), baseline);
  }
});

test("network promotion deduplicates by identity and is idempotent", (t) => {
  const store = localStore(t);
  let state = run(store, "saveNetwork", {
    name: "Jordan from school",
    category: "School",
    affiliation: "Fictional Academy",
    email: "JORDAN@customer.example",
  });
  const networkId = state.network[0].id;
  state = run(store, "promoteNetwork", { id: networkId });
  state = run(store, "promoteNetwork", { id: networkId });
  assert.equal(state.contacts.length, 1);
  assert.equal(state.network[0].contactId, "person-a");
  assert.equal(state.network[0].relationship, "");
  assert.equal(state.contacts[0].notes, "");
});

test("imports are atomic, preserve existing identities, and accept boolean CSV values", (t) => {
  const store = localStore(t);
  const revision = store.read().revision;
  assert.throws(
    () =>
      run(store, "importContacts", {
        rows: [
          { name: "Valid", email: "valid@example.test" },
          { name: "", email: "bad" },
        ],
      }),
    /Row 2/,
  );
  assert.equal(store.read().revision, revision);
  assert.equal(store.read().contacts.length, 1);
  const state = run(store, "importContacts", {
    rows: [
      { name: "Do not overwrite existing", email: "JORDAN@customer.example" },
      {
        name: "New import",
        email: "new@example.test",
        doNotContact: "true",
        priority: "",
        status: "",
      },
      { name: "Duplicate in file", email: "new@example.test" },
    ],
  });
  assert.equal(state.contacts.length, 2);
  assert.equal(state.contacts[0].name, "Jordan Sample");
  assert.equal(state.contacts[1].doNotContact, true);
  assert.equal(state.contacts[1].priority, "Medium");
});

test("restore validates references atomically and clears every imported approval", (t) => {
  const store = localStore(t);
  let state = run(store, "createDraft", { contactId: "person-a" });
  state = run(store, "approveDraft", { id: state.drafts[0].id });
  const backup = structuredClone(state);
  const revision = state.revision;
  backup.deals.push({
    id: "broken-deal",
    title: "Broken relationship",
    contactId: "missing",
  });
  assert.throws(() => run(store, "restore", { state: backup }), /not found/);
  assert.equal(store.read().revision, revision);
  assert.equal(store.read().drafts[0].status, "approved");
  state = run(store, "restore", { state });
  assert.equal(state.revision, revision + 1);
  assert.equal(state.drafts[0].status, "draft");
  assert.equal(state.drafts[0].approval, null);
});

test("invalid URLs, timestamps, numeric values, unsupported fields and unknown actions save nothing", (t) => {
  const store = localStore(t);
  const baseline = store.read();
  for (const [type, payload] of [
    ["saveContact", { id: "person-a", linkedin: "javascript:alert(1)" }],
    ["saveContact", { id: "person-a", nextFollowUp: "2026-02-30" }],
    ["saveDeal", { title: "Bad value", value: -1 }],
    ["saveDeal", { title: "Bad value", value: "100" }],
    ["addInteraction", { summary: "No linked record" }],
    ["saveContact", { id: "person-a", score: 100 }],
    ["send", { id: "person-a" }],
  ])
    assert.throws(() => run(store, type, payload));
  assert.deepEqual(store.read(), baseline);
});

test("guest sessions are isolated in memory and never create or open persistent workspace", async (t) => {
  const { app, request, dataDir } = await appHarness(t);
  const first = await request("/api/session", {
    method: "POST",
    body: { mode: "guest" },
  });
  const second = await request("/api/session", {
    method: "POST",
    body: { mode: "guest" },
  });
  assert.equal(first.status, 200);
  assert.equal(first.data.mode, "guest");
  assert.equal(app.store, null);
  assert.equal(existsSync(join(dataDir, "crm.sqlite")), false);
  assert.match(first.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
  await request("/api/action", {
    method: "POST",
    cookie: first.cookie,
    body: {
      type: "saveContact",
      payload: { id: "person-a", name: "Only first guest" },
      revision: 0,
    },
  });
  const other = await request("/api/state", { cookie: second.cookie });
  assert.equal(other.data.contacts[0].name, "Jordan Sample");
  const closed = await request("/api/session", {
    method: "DELETE",
    cookie: first.cookie,
  });
  assert.equal(closed.data.mode, "none");
  assert.equal(
    (await request("/api/state", { cookie: first.cookie })).status,
    401,
  );
});

test("guest and actual workspace stay separate; existing workspace reopens without replacing its data", async (t) => {
  const { request } = await appHarness(t);
  const workspace = await request("/api/session", {
    method: "POST",
    body: { mode: "workspace", profile },
  });
  assert.equal(workspace.data.state.contacts.length, 0);
  await request("/api/action", {
    method: "POST",
    cookie: workspace.cookie,
    body: {
      type: "saveContact",
      payload: { name: "Real local test record" },
      revision: 0,
    },
  });
  const guest = await request("/api/session", {
    method: "POST",
    body: { mode: "guest" },
  });
  assert.equal(guest.data.state.contacts[0].name, "Jordan Sample");
  assert.equal(
    (await request("/api/state", { cookie: workspace.cookie })).data.contacts[0]
      .name,
    "Real local test record",
  );
  const reopened = await request("/api/session", {
    method: "POST",
    body: { mode: "workspace" },
  });
  assert.equal(reopened.data.state.contacts[0].name, "Real local test record");
  assert.equal(
    (
      await request("/api/session", {
        method: "POST",
        body: { mode: "workspace", profile },
      })
    ).status,
    409,
  );
});

test("HTTP guards reject non-local hosts, cross-site origins, wrong content types and oversized bodies", async (t) => {
  const { request, origin } = await appHarness(t);
  const hostileHostStatus = await new Promise((resolveStatus, reject) => {
    const req = httpRequest(
      origin + "/api/session",
      { headers: { host: "attacker.example" } },
      (res) => {
        res.resume();
        res.on("end", () => resolveStatus(res.statusCode));
      },
    );
    req.on("error", reject);
    req.end();
  });
  assert.equal(hostileHostStatus, 403);
  assert.equal(
    (
      await request("/api/session", {
        headers: { origin: "https://attacker.example" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request("/api/session", {
        headers: { "sec-fetch-site": "cross-site" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request("/api/session", {
        headers: {
          "sec-fetch-site": "cross-site",
          "sec-fetch-mode": "navigate",
          "sec-fetch-dest": "document",
        },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request("/api/session", {
        method: "POST",
        body: { mode: "guest" },
        headers: { "content-type": "text/plain" },
      })
    ).status,
    415,
  );
  assert.equal(
    (
      await request("/api/session", {
        method: "POST",
        body: { mode: "guest" },
        headers: { "content-type": "application/jsonp" },
      })
    ).status,
    415,
  );
  assert.equal(
    (
      await request("/api/session", {
        method: "POST",
        body: { mode: "guest", padding: "x".repeat(6 * 1024 * 1024) },
      })
    ).status,
    413,
  );
  const ready = await request("/api/session");
  assert.equal(ready.data.mode, "none");
});

test("opening the local app from a link is allowed while API cross-site access remains blocked", async (t) => {
  const distDir = temp(t);
  writeFileSync(join(distDir, "index.html"), "<h1>Fictional CRM</h1>");
  const { origin } = await appHarness(t, { distDir });
  // Native fetch overwrites Sec-Fetch-Mode; emulate browser navigation with raw HTTP.
  const page = await new Promise((resolvePage, reject) => {
    const req = httpRequest(
      origin + "/",
      {
        headers: {
          "sec-fetch-site": "cross-site",
          "sec-fetch-mode": "navigate",
          "sec-fetch-dest": "document",
        },
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => resolvePage({ status: res.statusCode, data }));
      },
    );
    req.on("error", reject);
    req.end();
  });
  assert.equal(page.status, 200);
  assert.match(page.data, /Fictional CRM/);
});

test("invalid first setup creates no database and leaves setup available", async (t) => {
  const { request, dataDir } = await appHarness(t);
  assert.equal(
    (
      await request("/api/session", {
        method: "POST",
        body: { mode: "workspace", profile: { ...profile, businessName: "" } },
      })
    ).status,
    400,
  );
  assert.equal(existsSync(join(dataDir, "crm.sqlite")), false);
  assert.equal((await request("/api/session")).data.workspaceExists, false);
  assert.equal(
    (
      await request("/api/session", {
        method: "POST",
        body: { mode: "workspace", profile },
      })
    ).status,
    200,
  );
});

test("HTTP actions and backup export respect sessions; there is no delivery endpoint", async (t) => {
  const { request } = await appHarness(t);
  assert.equal((await request("/api/export")).status, 401);
  const guest = await request("/api/session", {
    method: "POST",
    body: { mode: "guest" },
  });
  const exported = await request("/api/export", { cookie: guest.cookie });
  assert.equal(exported.data.format, "crm-starter-backup");
  assert.equal(exported.data.version, 1);
  assert.match(exported.headers.get("content-disposition"), /attachment/);
  assert.equal(
    (
      await request("/api/send", {
        method: "POST",
        cookie: guest.cookie,
        body: { to: "someone@example.test" },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request("/api/action", {
        method: "POST",
        cookie: guest.cookie,
        body: { type: "saveContact", payload: { name: "New" }, revision: 99 },
      })
    ).status,
    409,
  );
});

test("static server serves build assets and blocks backslash traversal", async (t) => {
  const directory = temp(t);
  const distDir = join(directory, "dist");
  mkdirSync(distDir);
  writeFileSync(
    join(distDir, "index.html"),
    "<!doctype html><title>CRM test</title>",
  );
  const { request } = await appHarness(t, { distDir });
  assert.equal((await request("/")).status, 200);
  assert.equal((await request("/nested/path")).status, 200);
  assert.equal((await request("/missing.js")).status, 404);
  assert.equal((await request("/%5c..%5cprivate.txt")).status, 400);
  const page = await request("/");
  assert.match(
    page.headers.get("content-security-policy"),
    /frame-ancestors 'none'/,
  );
});

test("expired guest sessions require a fresh demo and leave persistent data alone", async (t) => {
  let milliseconds = Date.parse(time);
  const { request } = await appHarness(t, {
    now: () => new Date(milliseconds),
    sessionTtlMs: 1000,
  });
  const guest = await request("/api/session", {
    method: "POST",
    body: { mode: "guest" },
  });
  milliseconds += 1001;
  const result = await request("/api/session", { cookie: guest.cookie });
  assert.equal(result.data.mode, "none");
});
