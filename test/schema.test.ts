import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { SCHEMA_SQL } from "../worker/db/schema";

/** Tables the runtime bootstrap must create. */
const EXPECTED_TABLES = [
  "campaign_leads",
  "campaign_messages",
  "domains",
  "email_identities",
  "page_builds",
  "page_sections",
  "professional_campaigns",
  "professional_subscriptions",
  "professionals",
  "professionals_checkout",
  "professionals_receipts",
  "sessions",
];

/** The old site model is gone: page_builds is the only site record. */
const RETIRED_TABLES = ["professional_sites", "professional_site_sections"];

function applyAndList(sql: string): string[] {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(sql);
    const rows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[];
    return rows.map((row) => row.name);
  } finally {
    db.close();
  }
}

describe("professional brand schema", () => {
  it("creates every required table at runtime bootstrap", () => {
    const tables = applyAndList(SCHEMA_SQL);
    for (const table of EXPECTED_TABLES) {
      expect(tables).toContain(table);
    }
  });

  it("retires the old site model", () => {
    const tables = applyAndList(SCHEMA_SQL);
    for (const table of RETIRED_TABLES) {
      expect(tables).not.toContain(table);
    }
  });

  it("keeps one money unit: no REAL columns in checkout or receipts", () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(SCHEMA_SQL);
      const real = db
        .prepare(
          `SELECT name FROM pragma_table_info('professionals_checkout') WHERE type = 'REAL'
           UNION ALL
           SELECT name FROM pragma_table_info('professionals_receipts') WHERE type = 'REAL'`,
        )
        .all();
      expect(real).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  it("enforces status and owner constraints on professionals", () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec(SCHEMA_SQL);
      db.prepare("INSERT INTO sessions (sub, email, name) VALUES ('sub_1', 'a@b.co', 'A')").run();

      // Invalid status fails the CHECK.
      expect(() =>
        db
          .prepare(
            `INSERT INTO professionals
              (id, owner_sub, first_name, last_name, email, current_role, target_role, status)
             VALUES ('prof_1', 'sub_1', 'Jane', 'Doe', 'jane@x.com', 'Analyst', 'Engineer', 'nonsense')`,
          )
          .run(),
      ).toThrow();

      // Unknown owner fails the session foreign key.
      expect(() =>
        db
          .prepare(
            `INSERT INTO professionals
              (id, owner_sub, first_name, last_name, email, current_role, target_role, status)
             VALUES ('prof_2', 'missing_sub', 'Jane', 'Doe', 'jane@x.com', 'Analyst', 'Engineer', 'lead')`,
          )
          .run(),
      ).toThrow();

      // The valid case inserts.
      db.prepare(
        `INSERT INTO professionals
          (id, owner_sub, first_name, last_name, email, current_role, target_role, status)
         VALUES ('prof_3', 'sub_1', 'Jane', 'Doe', 'jane@x.com', 'Analyst', 'Engineer', 'lead')`,
      ).run();
      expect(db.prepare("SELECT COUNT(*) AS n FROM professionals").get()).toMatchObject({ n: 1 });
    } finally {
      db.close();
    }
  });
});
