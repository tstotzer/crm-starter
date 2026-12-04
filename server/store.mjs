import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { AppError, applyAction, normalizeState } from "./domain.mjs";

export class WorkspaceStore {
  constructor(filename = ":memory:") {
    if (filename !== ":memory:")
      mkdirSync(dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    this.db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");
    if (filename !== ":memory:") this.db.exec("PRAGMA journal_mode=WAL;");
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, body TEXT NOT NULL)",
    );
  }
  exists() {
    return Boolean(this.db.prepare("SELECT 1 FROM workspace WHERE id=1").get());
  }
  read() {
    const row = this.db.prepare("SELECT body FROM workspace WHERE id=1").get();
    if (!row) throw new AppError(404, "No workspace exists yet.", "NOT_FOUND");
    return JSON.parse(row.body);
  }
  initialize(state) {
    state = normalizeState(state, { clearApprovals: true });
    const result = this.db
      .prepare(
        "INSERT OR IGNORE INTO workspace (id, revision, body) VALUES (1, ?, ?)",
      )
      .run(state.revision, JSON.stringify(state));
    if (!result.changes)
      throw new AppError(
        409,
        "A workspace already exists. Open it instead.",
        "CONFLICT",
      );
    return this.read();
  }
  act(type, payload, revision, now) {
    if (!Number.isSafeInteger(revision) || revision < 0)
      throw new AppError(400, "A valid workspace revision is required.");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const previous = this.read();
      if (previous.revision !== revision)
        throw new AppError(
          409,
          "The workspace changed in another tab. Refresh to load the latest changes, then try again.",
          "CONFLICT",
        );
      const state = applyAction(previous, type, payload, now);
      this.db
        .prepare("UPDATE workspace SET revision=?, body=? WHERE id=1")
        .run(state.revision, JSON.stringify(state));
      this.db.exec("COMMIT");
      return state;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  close() {
    this.db.close();
  }
}
