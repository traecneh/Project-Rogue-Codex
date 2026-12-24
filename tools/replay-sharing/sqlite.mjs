// Local adapter for the subset of D1 used by the Worker and its tests.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function openDatabase(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  // Older local previews keep their filtered copies on disk. Keep those links
  // and their deletion queue intact.
  const columns = db.prepare("PRAGMA table_info(replays)").all().map(col => col.name);
  if (!columns.includes("payload"))
    db.exec("ALTER TABLE replays ADD COLUMN payload TEXT");
  if (!columns.includes("size_bytes"))
    db.exec(readFileSync(new URL("./add-replay-size.sql", import.meta.url), "utf8"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS removals (id TEXT PRIMARY KEY);
    CREATE TRIGGER IF NOT EXISTS remove_copy AFTER DELETE ON replays WHEN old.payload IS NULL BEGIN
      INSERT OR IGNORE INTO removals(id) VALUES (old.id);
    END;
  `);
  return {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return { bind(...values) {
        return {
          first: () => stmt.get(...values) ?? null,
          all: () => ({ results: stmt.all(...values) }),
          run: () => ({ meta: stmt.run(...values) }),
        };
      } };
    },
    close: () => db.close(),
  };
}
