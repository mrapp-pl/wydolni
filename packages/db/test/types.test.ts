// Ratchet: src/types.ts must match the migrations (as long as scripts/gen-types.ts generates it).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GENERATED_HEADER, renderTypes, typesPath } from "../scripts/gen-types";
import { createMigratedDb } from "./pglite";

describe("src/types.ts", () => {
  const current = readFileSync(typesPath, "utf8");

  it.runIf(current.startsWith(GENERATED_HEADER))("is up to date with supabase/migrations (pnpm gen:types)", async () => {
    const db = await createMigratedDb();
    try {
      expect(current).toBe(await renderTypes(db));
    } finally {
      await db.close();
    }
  }, 120_000);
});
