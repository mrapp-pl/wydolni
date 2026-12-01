import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Strażnik sekretów: w śledzonych plikach nie może być kluczy ani tokenów (w repo tylko `.env.example`).
const ROOT = fileURLToPath(new URL("../../../..", import.meta.url));
const PATTERNS: [string, RegExp][] = [
  ["klucz prywatny", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ["token GitHub", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["klucz Anthropic", /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ["klucz OpenAI", /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/],
  ["klucz AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["token Slack", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["klucz Stripe", /\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ["JWT (np. service_role)", /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/],
];

function trackedFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return out.split("\0").filter((f) => f && !/(^|\/)pnpm-lock\.yaml$|\.(png|jpe?g|webp|gif|ico|woff2?|pdf|mp4)$/i.test(f));
}

describe("brak sekretów w repozytorium", () => {
  const files = trackedFiles();

  it("śledzi pliki (test nie jest pusty)", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("żaden plik nie pasuje do wzorców sekretów", () => {
    const hits: string[] = [];
    for (const f of files) {
      if (f.endsWith("no-secrets.test.ts")) continue;
      let text: string;
      try {
        text = readFileSync(`${ROOT}/${f}`, "utf8");
      } catch {
        continue;
      }
      for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${f}: ${name}`);
    }
    expect(hits).toEqual([]);
  });

  it("w repo nie ma plików .env poza przykładami", () => {
    const bad = files.filter((f) => /(^|\/)\.env(\.[^/]*)?$/.test(f) && !f.endsWith(".env.example"));
    expect(bad).toEqual([]);
  });
});
