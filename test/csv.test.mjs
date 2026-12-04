import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "../src/csv.mjs";
test("CSV parser handles BOM, quotes, commas and multiline notes", () => {
  assert.deepEqual(
    parseCsv(
      '\uFEFFname,notes\r\n"Alex, Lee","Said ""hello""\nand goodbye"\r\n',
    ),
    [{ name: "Alex, Lee", notes: 'Said "hello"\nand goodbye' }],
  );
});
test("CSV parser rejects ambiguous or oversized imports before mutation", () => {
  for (const source of [
    "name,NAME\nA,B",
    "name,notes\nA",
    'name\n"unclosed',
    'name\n"A"junk',
  ])
    assert.throws(() => parseCsv(source));
  assert.throws(() => parseCsv("x".repeat(1024 * 1024 + 1)));
});
