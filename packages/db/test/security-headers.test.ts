// Ratchets for web security headers (next.config.ts), CORS on API routes and cookie flags.
// They check the configuration Next.js actually applies — not a copy of the values in the test.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./pglite";

type Header = { key: string; value: string };
type Rule = { source: string; headers: Header[] };
type Config = { poweredByHeader?: boolean; headers?: () => Promise<Rule[]> };

const webRoot = join(repoRoot, "apps/web");

async function loadConfig(): Promise<Config> {
  const mod = (await import(pathToFileURL(join(webRoot, "next.config.ts")).href)) as { default: Config };
  return mod.default;
}

async function rules(): Promise<Rule[]> {
  const config = await loadConfig();
  expect(typeof config.headers).toBe("function");
  return (await config.headers?.()) ?? [];
}

// Serwis ma jedną regułę ogólną (wszystko poza /embed/*) i jedyny, jawny wyjątek: widżety do osadzenia pod /embed/*.
const SITE_SOURCE = "/((?!embed(?:/|$)).*)";
const EMBED_SOURCE = "/embed/:path*";

const header = (rule: Rule | undefined, key: string) => rule?.headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(path);
  }
  return out;
}

const rel = (file: string) => relative(repoRoot, file).replaceAll("\\", "/");

describe("security headers in next.config.ts", () => {
  it("nie ujawnia X-Powered-By", async () => {
    expect((await loadConfig()).poweredByHeader).toBe(false);
  });

  it("rule /:path*: framing protection, MIME sniffing, referrer and browser permissions", async () => {
    const all = (await rules()).filter((r) => r.source === SITE_SOURCE);
    expect(all).toHaveLength(1);
    const rule = all[0];
    expect(header(rule, "X-Frame-Options")).toBe("DENY");
    expect(header(rule, "Content-Security-Policy")).toMatch(/frame-ancestors 'none'/);
    expect(header(rule, "X-Content-Type-Options")).toBe("nosniff");
    expect(header(rule, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    const permissions = header(rule, "Permissions-Policy") ?? "";
    for (const feature of ["camera", "microphone", "geolocation", "payment"]) expect(permissions).toContain(`${feature}=()`);
  });

  it("no rule opens CORS or weakens framing (except the explicit /embed/* exception)", async () => {
    for (const rule of await rules()) {
      expect(header(rule, "Access-Control-Allow-Origin"), rule.source).toBeUndefined();
      if (rule.source === EMBED_SOURCE) continue;
      expect(header(rule, "X-Frame-Options") ?? "DENY", rule.source).toBe("DENY");
    }
  });

  it("/embed/* exception: only framing is allowed, other protections stay", async () => {
    const all = (await rules()).filter((r) => r.source === EMBED_SOURCE);
    expect(all).toHaveLength(1);
    const rule = all[0];
    expect(header(rule, "X-Frame-Options")).toBeUndefined();
    expect(header(rule, "Content-Security-Policy")).toMatch(/frame-ancestors \*/);
    expect(header(rule, "Content-Security-Policy")).toMatch(/object-src 'none'/);
    expect(header(rule, "X-Content-Type-Options")).toBe("nosniff");
    expect(header(rule, "Strict-Transport-Security")).toBeDefined();
  });

  it("/sw.js has a CSP from its own origin only, no unsafe-*, and no cache", async () => {
    const rule = (await rules()).find((r) => r.source === "/sw.js");
    expect(rule).toBeDefined();
    const csp = header(rule, "Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/unsafe-|\*|https?:/);
    expect(header(rule, "Cache-Control")).toMatch(/no-store|no-cache/);
    expect(header(rule, "Content-Type")).toMatch(/^application\/javascript/);
  });

  it("fail-closed: without SITE_INDEXING=true responses carry noindex", async () => {
    const previous = process.env.SITE_INDEXING;
    try {
      delete process.env.SITE_INDEXING;
      for (const source of [SITE_SOURCE, EMBED_SOURCE]) {
        const rule = (await rules()).find((r) => r.source === source);
        expect(header(rule, "X-Robots-Tag"), source).toMatch(/noindex/);
      }
    } finally {
      if (previous !== undefined) process.env.SITE_INDEXING = previous;
    }
  });
});

describe("trasy API i CORS", () => {
  const apiFiles = sourceFiles(join(webRoot, "src/app/api"));

  it("there are routes to check", () => {
    expect(apiFiles.length).toBeGreaterThanOrEqual(5);
  });

  it("no web code sets Access-Control-Allow-Origin (let alone a wildcard)", () => {
    const files = [...sourceFiles(join(webRoot, "src")), join(webRoot, "next.config.ts")];
    const offenders = files.filter((f) => /access-control-allow-origin|access-control-allow-credentials/i.test(readFileSync(f, "utf8"))).map(rel);
    expect(offenders).toEqual([]);
  });

  it("API routes do not export an OPTIONS handler (no custom CORS preflight)", () => {
    const offenders = apiFiles.filter((f) => /export\s+(async\s+)?function\s+OPTIONS|export\s+const\s+OPTIONS/.test(readFileSync(f, "utf8"))).map(rel);
    expect(offenders).toEqual([]);
  });
});

describe("ciasteczka", () => {
  const files = sourceFiles(join(webRoot, "src"));

  it("code does not set cookies with weakened flags (httpOnly:false, secure:false, sameSite:none)", () => {
    const weak = /httpOnly\s*:\s*false|secure\s*:\s*false|sameSite\s*:\s*["']?(none|false)["']?/i;
    expect(files.filter((f) => weak.test(readFileSync(f, "utf8"))).map(rel)).toEqual([]);
  });

  it("only the Supabase session sets cookies (options from @supabase/ssr), nothing of our own", () => {
    const setters = files
      .filter((f) => /\b(?:cookieStore|cookies\(\)|response\.cookies|request\.cookies|res\.cookies)\.set\(|Set-Cookie|document\.cookie\s*=/i.test(readFileSync(f, "utf8")))
      .map(rel)
      .sort();
    // A new place that sets cookies needs a deliberate decision: the httpOnly/secure/sameSite flags and an entry here.
    // google-analytics.ts only DELETES `_ga*` cookies (Max-Age=0) when the visitor withdraws consent (owner decision 4.12.2026).
    expect(setters).toEqual(["apps/web/src/lib/google-analytics.ts", "apps/web/src/lib/supabase/server.ts", "apps/web/src/proxy.ts"]);
  });

  it("sesja Supabase przekazuje opcje z biblioteki dalej bez ich nadpisywania", () => {
    for (const file of ["apps/web/src/lib/supabase/server.ts", "apps/web/src/proxy.ts"]) {
      expect(readFileSync(join(repoRoot, file), "utf8"), file).toMatch(/\.set\(name, value, options\)/);
    }
  });
});
