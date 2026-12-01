// Testy RLS z supabase/tests/database uruchamiane w PGlite (te same pliki co `supabase test db`).

import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb, pgTapDir, runTapFile, sqlFiles } from "./pglite";

describe("pgTAP: supabase/tests/database", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createMigratedDb();
  }, 120_000);

  afterAll(async () => {
    await db?.close();
  });

  // File order matters: 00_helpers leaves the `tests` schema for the following files.
  for (const file of sqlFiles(pgTapDir)) {
    it(file, async () => {
      const result = await runTapFile(db, join(pgTapDir, file));
      expect(result.failed, [...result.failed, ...result.diagnostics].join("\n")).toEqual([]);
      expect(result.planned).toBeGreaterThan(0);
      expect(result.passed).toHaveLength(result.planned);
    }, 60_000);
  }
});
