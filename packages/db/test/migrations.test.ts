// Migration process ratchets (docs/baza-wiedzy/02 § 7): name format, a rollback for every migration.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createMigratedDb, migrationsDir, rollbackDir, sqlFiles } from "./pglite";

describe("supabase/migrations", () => {
  const migrations = sqlFiles(migrationsDir);

  it("has at least one migration", () => {
    expect(migrations.length).toBeGreaterThan(0);
  });

  it.each(migrations)("%s is named YYYYMMDDHHMMSS_description.sql", (file) => {
    expect(file).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
  });

  it.each(migrations)("%s ma skrypt rollbacku", (file) => {
    expect(existsSync(join(rollbackDir, file.replace(/\.sql$/, ".down.sql")))).toBe(true);
  });

  it("rollback in reverse order cleans the schema, and migrations can be applied again", async () => {
    const db = await createMigratedDb();
    try {
      for (const file of [...migrations].reverse()) {
        await db.exec(readFileSync(join(rollbackDir, file.replace(/\.sql$/, ".down.sql")), "utf8"));
      }
      const left = await db.query<{ name: string }>(`
        select relname::text as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
        union all select typname::text from pg_type t join pg_namespace n on n.oid = t.typnamespace
        where n.nspname = 'public' and t.typtype = 'e'
        union all select nspname::text from pg_namespace where nspname = 'private'`);
      expect(left.rows).toEqual([]);
      for (const file of migrations) {
        await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
      }
    } finally {
      await db.close();
    }
  }, 120_000);
});
