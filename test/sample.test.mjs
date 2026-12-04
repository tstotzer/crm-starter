import test from "node:test";
import assert from "node:assert/strict";
import { createSampleState } from "../shared/sample.mjs";

test("one fictional business covers the pipeline and all network categories with valid links", () => {
  const state = createSampleState(new Date("2026-12-04T15:00:00.000Z"));
  assert.equal(state.profile.businessName, "Harborlight Design");
  assert.equal(state.contacts.length, 12);
  assert.equal(state.deals.length, 8);
  assert.equal(state.network.length, 14);
  assert.equal(state.interactions.length, 16);
  assert.equal(state.drafts.length, 3);
  assert.deepEqual(
    new Set(state.deals.map((d) => d.stage)),
    new Set([
      "discovery",
      "contacted",
      "qualified",
      "proposal",
      "negotiation",
      "won",
      "lost",
    ]),
  );
  assert.deepEqual(
    new Set(state.network.map((n) => n.category)),
    new Set(["LinkedIn", "School", "Company", "My contacts"]),
  );
  const contacts = new Set(state.contacts.map((c) => c.id));
  const deals = new Set(state.deals.map((d) => d.id));
  for (const row of [...state.contacts, ...state.network])
    assert.match(row.email, /\.example$/);
  assert.match(state.profile.senderEmail, /\.example$/);
  for (const row of state.deals) assert.ok(contacts.has(row.contactId));
  for (const row of state.network)
    if (row.contactId) assert.ok(contacts.has(row.contactId));
  for (const row of state.interactions) {
    assert.ok(contacts.has(row.contactId));
    if (row.dealId) assert.ok(deals.has(row.dealId));
    assert.match(row.summary, /^Fictional example:/);
  }
  for (const row of state.drafts) {
    assert.ok(contacts.has(row.contactId));
    assert.equal(row.status, "draft");
    assert.equal(row.approval, null);
    assert.equal(
      state.contacts.find((c) => c.id === row.contactId).doNotContact,
      false,
    );
  }
});

test("relative follow-ups stay useful and sample instances do not share mutable objects", () => {
  const first = createSampleState(new Date("2026-12-04T15:00:00.000Z"));
  const second = createSampleState(new Date("2027-06-12T15:00:00.000Z"));
  assert.equal(first.contacts[0].nextFollowUp, "2026-12-03");
  assert.equal(first.contacts[1].nextFollowUp, "2026-12-04");
  assert.equal(first.contacts[2].nextFollowUp, "2026-12-05");
  assert.equal(second.contacts[1].nextFollowUp, "2027-06-12");
  first.contacts[0].name = "Edited guest record";
  assert.equal(second.contacts[0].name, "Mara Ellis");
  assert.throws(() => createSampleState("not a date"), /valid sample date/);
});
