// In-process Postgres (PGlite, WASM) with a Supabase stub and our migrations.
// Lets us run the pgTAP tests from supabase/tests without Docker (`pnpm test`).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgtap } from "@electric-sql/pglite-pgtap";

export const repoRoot = join(import.meta.dirname, "..", "..", "..");
export const migrationsDir = join(repoRoot, "supabase", "migrations");
export const rollbackDir = join(repoRoot, "supabase", "rollback");
export const pgTapDir = join(repoRoot, "supabase", "tests", "database");

export function sqlFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

/** A database with the Supabase stub and all migrations (without tests). */
export async function createMigratedDb(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { pgtap } });
  await db.exec(readFileSync(join(import.meta.dirname, "supabase-stub.sql"), "utf8"));
  // Jak w Supabase: rozszerzenia w schemacie extensions, widoczne w search_path.
  await db.exec("alter database postgres set search_path = public, extensions; set search_path = public, extensions;");
  for (const file of sqlFiles(migrationsDir)) {
    await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  }
  return db;
}

export type TapResult = { planned: number; passed: string[]; failed: string[]; diagnostics: string[] };

/**
 * Runs a pgTAP file and collects TAP lines from all results. PGlite has one connection, while pg_prove gives
 * every file a new one — so after each file we clean up session state (transaction, role, pgTAP temp tables).
 */
export async function runTapFile(db: PGlite, path: string): Promise<TapResult> {
  let results;
  try {
    results = await db.exec(readFileSync(path, "utf8"));
  } finally {
    await db.exec("rollback; reset role; discard temp; set search_path = public, extensions;");
  }
  const lines: string[] = [];
  for (const result of results) {
    for (const row of result.rows) {
      for (const value of Object.values(row)) {
        if (typeof value === "string") lines.push(...value.split("\n"));
      }
    }
  }
  const plan = lines.find((line) => /^1\.\.\d+$/.test(line));
  return {
    planned: plan ? Number(plan.slice(3)) : 0,
    passed: lines.filter((line) => line.startsWith("ok ")),
    failed: lines.filter((line) => line.startsWith("not ok ")),
    diagnostics: lines.filter((line) => line.startsWith("#")),
  };
}
