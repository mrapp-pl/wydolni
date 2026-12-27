// Security ratchets in code (audit 2026-11-03): the service_role key never in apps or client packages,
// and content agents have no path to user data (Supabase, @wydolni/data, @wydolni/db).

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./pglite";

const SKIP_DIRS = new Set(["node_modules", ".next", ".expo", ".turbo", "ios", "android", "dist", "build"]);

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || name.startsWith(".env")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|tsx|js|mjs|cjs|json)$/.test(name)) out.push(path);
  }
  return out;
}

function offenders(dirs: string[], pattern: RegExp): string[] {
  return dirs
    .flatMap((dir) => sourceFiles(join(repoRoot, dir)))
    .filter((file) => pattern.test(readFileSync(file, "utf8")))
    .map((file) => relative(repoRoot, file).replaceAll("\\", "/"));
}

const ADMIN_CLIENT = "apps/web/src/lib/supabase/admin.ts";

describe("security ratchets in code", () => {
  it("apps and client packages do not read the service_role key", () => {
    const clientCode = ["apps/web", "apps/mobile", "packages/core", "packages/data", "packages/ui-tokens"];
    // One exception (owner decision 21.12.2026): the server-only admin client for creating an account from a coach invite.
    expect(offenders(clientCode, /SERVICE_ROLE|serviceRole/)).toEqual([ADMIN_CLIENT]);
  });

  it("the web admin client (service_role) is server-only and used only by the coach-invite sign-up action", () => {
    const source = readFileSync(join(repoRoot, ADMIN_CLIENT), "utf8");
    expect(source.startsWith('import "server-only";')).toBe(true);
    expect(source).not.toMatch(/NEXT_PUBLIC_[A-Z_]*SERVICE/);
    const importers = offenders(["apps/web/src"], /from\s+["']@\/lib\/supabase\/admin["']/);
    expect(importers).toEqual(["apps/web/src/app/app/zaproszenie/[token]/actions.ts"]);
    const action = readFileSync(join(repoRoot, importers[0]!), "utf8");
    expect(action.startsWith('"use server";')).toBe(true);
  });

  it("agents do not import the database client or user-data repositories", () => {
    expect(offenders(["packages/agents"], /from\s+["'](@supabase\/|@wydolni\/data|@wydolni\/db)/)).toEqual([]);
    const pkg = JSON.parse(readFileSync(join(repoRoot, "packages/agents/package.json"), "utf8")) as Record<string, Record<string, string>>;
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((name) => /^@supabase\/|^@wydolni\/(data|db)$/.test(name))).toEqual([]);
  });

  it("the AI provider is called only by web server code: SDK and API key outside the browser and mobile", () => {
    const sdk = /from\s+["']@anthropic-ai\//;
    expect(offenders(["apps/mobile", "packages/core", "packages/data", "packages/ui-tokens", "packages/assistant", "packages/agents"], sdk)).toEqual([]);
    // In web only lib/ai imports the SDK (the ratchet below ensures that it is server-only code).
    expect(offenders(["apps/web/src"], sdk).filter((file) => !file.startsWith("apps/web/src/lib/ai/"))).toEqual([]);
    // No app code reads the key directly (the SDK takes it from env on the server; the gate receives env as an argument).
    // (The variable name inside message text is fine — we look for reads from env.)
    const readsKey = /env(\.|\[["'])ANTHROPIC_API_KEY/;
    expect(offenders(["apps/web/src", "apps/mobile", "packages/core", "packages/data", "packages/ui-tokens"], readsKey)).toEqual([]);
  });

  it("every AI-conversation file on the web side is marked server-only", () => {
    const serverFiles = [...sourceFiles(join(repoRoot, "apps/web/src/lib/ai")), ...sourceFiles(join(repoRoot, "apps/web/src/app/api/ai"))];
    expect(serverFiles.length).toBeGreaterThanOrEqual(5);
    const unmarked = serverFiles
      .filter((file) => !/^import "server-only";/m.test(readFileSync(file, "utf8")))
      .map((file) => relative(repoRoot, file).replaceAll("\\", "/"));
    expect(unmarked).toEqual([]);
  });

  it("Strava rows never reach the AI: the conversation context is built only by loadOwnContext with a source filter", () => {
    const source = readFileSync(join(repoRoot, "packages/data/src/assistant-context.ts"), "utf8");
    expect(source).toMatch(/filter\(\(a\) => !isStravaRow\(a\)/);
    expect(source).toMatch(/filter\(\(row\) => !isStravaRow\(row\)\)/);
    // The assistant package has no path to user data — it receives ready-made text.
    expect(offenders(["packages/assistant"], /from\s+["'](@supabase\/|@wydolni\/data|@wydolni\/db)/)).toEqual([]);
  });
});

describe("mobile screen reader announcements", () => {
  it("error text in the mobile app is announced (ErrorText or a live region), never a plain tone=\"bad\" AppText", () => {
    const silentError = /<AppText(?![^>]*(accessibilityLiveRegion|accessibilityRole))[^>]*tone="bad"/;
    expect(offenders(["apps/mobile/src"], silentError)).toEqual([]);
  });
});

describe("mobile touch targets", () => {
  it("links in the mobile app use TextLink (44 px), not a bare Pressable with hitSlop", () => {
    const bareLink = /<Pressable[^>]*accessibilityRole="link"[^>]*hitSlop/;
    expect(offenders(["apps/mobile/src"], bareLink)).toEqual([]);
  });
});
