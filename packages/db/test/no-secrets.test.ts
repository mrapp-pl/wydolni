// Ratchet: the repository contains no secrets. It scans files tracked by git (git ls-files), so it does not cover
// node_modules or ignored files. When the test finds something, the message holds only the LOCATION (file:line)
// — never the value itself. A real secret: revoke the key, do not just delete it from the file.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./pglite";

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: repoRoot, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\0")
  .filter(Boolean);

const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|icns|woff2?|ttf|otf|eot|pdf|zip|gz|fit|mp[34]|mov|wasm|keystore|jks)$/i;
const SKIPPED = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock)$/;
// Fixtures with explicitly fake values: files named *.fixture.* and this file (it contains the patterns).
const SELF = "packages/db/test/no-secrets.test.ts";
const FIXTURE = /\.fixture\./;

const files: { path: string; text: string }[] = [];
for (const path of tracked) {
  if (BINARY.test(path) || SKIPPED.test(path) || FIXTURE.test(path) || path === SELF) continue;
  let buffer: Buffer;
  try {
    buffer = readFileSync(join(repoRoot, path));
  } catch {
    continue; // deleted in the working tree but still tracked
  }
  if (buffer.subarray(0, 8000).includes(0)) continue; // binarny
  files.push({ path, text: buffer.toString("utf8") });
}

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "klucz Anthropic (sk-ant-)", re: /sk-ant-[A-Za-z0-9_-]{10,}/ },
  { name: "klucz OpenAI (sk-)", re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/ },
  { name: "JWT (service_role Supabase)", re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: "klucz prywatny PEM", re: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/ },
  { name: "token GitHub (ghp_ itp.)", re: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: "token GitHub (github_pat_)", re: /github_pat_[A-Za-z0-9_]{20,}/ },
  { name: "klucz AWS (AKIA)", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "klucz Stripe live", re: /\b[sr]k_live_[A-Za-z0-9]{10,}/ },
  { name: "service_role assigned a literal value", re: /service_role["']?\s*[:=]\s*["'][^"'\s]{16,}["']/i },
  { name: "SUPABASE_SERVICE_ROLE_KEY with a value", re: /SUPABASE_SERVICE_ROLE_KEY\s*=\s*\S{8,}/ },
];

function locations(re: RegExp): string[] {
  const hits: string[] = [];
  for (const { path, text } of files) {
    text.split("\n").forEach((line, index) => {
      if (re.test(line)) hits.push(`${path}:${index + 1}`);
    });
  }
  return hits;
}

describe("no secrets in the repository", () => {
  it("scans a sensible number of files (the ratchet itself works)", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  for (const { name, re } of PATTERNS) {
    it(`no tracked file contains: ${name}`, () => {
      expect(locations(re)).toEqual([]);
    });
  }

  it("patterns catch secrets (a check of the patterns themselves, artificial values)", () => {
    const fake: Record<string, string> = {
      "klucz Anthropic (sk-ant-)": "sk-ant-" + "a".repeat(30),
      "klucz OpenAI (sk-)": "sk-" + "b".repeat(30),
      "JWT (service_role Supabase)": ["eyJ" + "a".repeat(20), "b".repeat(40), "c".repeat(40)].join("."),
      "klucz prywatny PEM": "-----BEGIN RSA PRIVATE KEY-----",
      "token GitHub (ghp_ itp.)": "ghp_" + "c".repeat(36),
      "token GitHub (github_pat_)": "github_pat_" + "d".repeat(30),
      "klucz AWS (AKIA)": "AKIA" + "E".repeat(16),
      "klucz Stripe live": "sk_live_" + "f".repeat(20),
      "service_role assigned a literal value": 'service_role: "' + "g".repeat(30) + '"',
      "SUPABASE_SERVICE_ROLE_KEY with a value": "SUPABASE_SERVICE_ROLE_KEY=" + "h".repeat(20),
    };
    for (const { name, re } of PATTERNS) expect(re.test(fake[name] ?? ""), name).toBe(true);
  });
});

describe("environment files", () => {
  const envFiles = tracked.filter((path) => /(^|\/)\.env/.test(path));

  it("only .env.example files are tracked", () => {
    expect(envFiles.filter((path) => !/(^|\/)\.env\.example$/.test(path))).toEqual([]);
    expect(envFiles).toContain(".env.example");
  });

  it(".gitignore ignores .env*, except .env.example", () => {
    const lines = readFileSync(join(repoRoot, ".gitignore"), "utf8").split("\n").map((l) => l.trim());
    expect(lines).toContain(".env*");
    expect(lines).toContain("!.env.example");
    for (const name of [".env", ".env.local", ".env.production", "apps/web/.env.local", "apps/mobile/.env"]) {
      let ignored = true;
      try {
        execFileSync("git", ["check-ignore", "-q", name], { cwd: repoRoot });
      } catch {
        ignored = false;
      }
      expect(ignored, `${name} should be ignored`).toBe(true);
    }
  });

  it(".env.example contains no values that look like secrets", () => {
    const offenders: string[] = [];
    for (const path of envFiles) {
      readFileSync(join(repoRoot, path), "utf8")
        .split("\n")
        .forEach((line, index) => {
          const match = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(line);
          if (!match) return;
          const name = match[1] ?? "";
          const value = (match[2] ?? "").replace(/\s+#.*$/, "").trim().replace(/^["']|["']$/g, "");
          if (value === "") return;
          const secretName = /KEY|SECRET|TOKEN|PASSWORD|SERVICE_ROLE/.test(name);
          const looksRandom = value.length >= 20 && /[A-Za-z]/.test(value) && /\d/.test(value) && !/^https?:\/\//.test(value);
          if (secretName || looksRandom) offenders.push(`${path}:${index + 1} (${name})`);
        });
    }
    expect(offenders).toEqual([]);
  });

  it("NEXT_PUBLIC_* / EXPO_PUBLIC_* variables carry no service_role names or secrets", () => {
    // The anon/publishable key is public by design (RLS protects it), so ANON_KEY is not on the list.
    const re = /\b(?:NEXT_PUBLIC|EXPO_PUBLIC)_[A-Z0-9_]*(?:SERVICE_ROLE|SECRET|PRIVATE|PASSWORD|API_KEY|TOKEN)[A-Z0-9_]*/;
    expect(locations(re)).toEqual([]);
  });
});
