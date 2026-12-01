import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(__dirname, "../../public/sw.js"), "utf8");
const ORIGIN = "https://example.test";

type Handler = (event: unknown) => void;

type Opts = { fetchImpl?: (input: unknown) => Promise<unknown>; cached?: unknown };

function load(opts: Opts = {}) {
  const timers: (() => void)[] = [];
  const entries = new Map<string, string>(); // url → treść; kolejność wstawiania = kolejność zapisu
  const cache = {
    keys: async () => [...entries.keys()].map((url) => ({ url })),
    delete: async (req: { url: string }) => entries.delete(req.url),
    put: async (req: { url: string } | string) => void entries.set(typeof req === "string" ? new URL(req, ORIGIN).href : req.url, "x"),
    match: async () => opts.cached,
    addAll: async () => undefined,
  };
  const handlers: Record<string, Handler> = {};
  const sandbox = {
    self: { location: { origin: ORIGIN }, addEventListener: (n: string, h: Handler) => (handlers[n] = h), skipWaiting: () => undefined },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    URL,
    setTimeout: (fn: () => void) => void timers.push(fn),
    fetch: opts.fetchImpl ?? (async () => ({ ok: true, type: "basic", clone() { return this; } })),
  };
  vm.runInNewContext(source, sandbox);
  return { entries, handlers, timers };
}

async function navigate(handlers: Record<string, Handler>, path: string) {
  const pending: Promise<unknown>[] = [];
  let response: Promise<unknown> | undefined;
  handlers.fetch({
    request: { method: "GET", url: ORIGIN + path, mode: "navigate", headers: new Headers() },
    respondWith: (p: Promise<unknown>) => (response = p),
    waitUntil: (p: Promise<unknown>) => pending.push(p),
  });
  await response;
  await Promise.all(pending);
}

describe("service worker — limit kopii stron", () => {
  it("trzyma najwyżej 50 wpisów, usuwając najstarsze", async () => {
    const { entries, handlers } = load();
    for (let i = 0; i < 60; i++) await navigate(handlers, `/strona-${i}`);
    expect(entries.size).toBe(50);
    expect(entries.has(`${ORIGIN}/strona-0`)).toBe(false);
    expect(entries.has(`${ORIGIN}/strona-59`)).toBe(true);
  });

  it("nie usuwa stron z PRECACHE (/offline, /app)", async () => {
    const { entries, handlers } = load();
    entries.set(`${ORIGIN}/offline`, "x");
    entries.set(`${ORIGIN}/app`, "x");
    for (let i = 0; i < 70; i++) await navigate(handlers, `/s-${i}`);
    expect(entries.has(`${ORIGIN}/offline`)).toBe(true);
    expect(entries.has(`${ORIGIN}/app`)).toBe(true);
    expect(entries.size).toBe(50);
  });
});

describe("service worker — limit plików statycznych", () => {
  it("trzyma najwyżej 150 plików /_next/static, usuwając najstarsze; ikony zostają", async () => {
    const { entries, handlers } = load();
    entries.set(`${ORIGIN}/icon-192.png`, "x");
    for (let i = 0; i < 170; i++) {
      const pending: Promise<unknown>[] = [];
      let response: Promise<unknown> | undefined;
      handlers.fetch({
        request: { method: "GET", url: `${ORIGIN}/_next/static/chunks/c-${i}.js`, mode: "no-cors", headers: new Headers() },
        respondWith: (p: Promise<unknown>) => (response = p),
        waitUntil: (p: Promise<unknown>) => pending.push(p),
      });
      await response;
      await Promise.all(pending);
    }
    expect(entries.size).toBe(151);
    expect(entries.has(`${ORIGIN}/_next/static/chunks/c-0.js`)).toBe(false);
    expect(entries.has(`${ORIGIN}/_next/static/chunks/c-169.js`)).toBe(true);
    expect(entries.has(`${ORIGIN}/icon-192.png`)).toBe(true);
  });
});

describe("service worker — słabe łącze", () => {
  async function run(handlers: Record<string, Handler>, path: string, fire?: () => void) {
    let response: Promise<unknown> | undefined;
    handlers.fetch({
      request: { method: "GET", url: ORIGIN + path, mode: "navigate", headers: new Headers() },
      respondWith: (p: Promise<unknown>) => (response = p),
      waitUntil: () => undefined,
    });
    await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    fire?.();
    return response;
  }

  it("gdy sieć milczy, a kopia jest w pamięci — po limicie czasu zwraca kopię", async () => {
    const cached = { copy: true };
    const { handlers, timers } = load({ cached, fetchImpl: () => new Promise(() => undefined) });
    const result = await run(handlers, "/app", () => timers.forEach((f) => f()));
    expect(result).toBe(cached);
  });

  it("gdy sieć odpowie przed limitem — zwraca odpowiedź z sieci", async () => {
    const fresh = { ok: true, type: "basic", clone() { return this; } };
    const { handlers } = load({ cached: { copy: true }, fetchImpl: async () => fresh });
    expect(await run(handlers, "/app")).toBe(fresh);
  });

  it("bez kopii czeka na sieć (nie ustawia limitu czasu)", async () => {
    const { handlers, timers } = load({ fetchImpl: async () => ({ ok: true, type: "basic", clone() { return this; } }) });
    await run(handlers, "/nowa");
    expect(timers.length).toBe(0);
  });

  it("błąd sieci przy istniejącej kopii — zwraca kopię", async () => {
    const cached = { copy: true };
    const { handlers } = load({ cached, fetchImpl: async () => Promise.reject(new Error("offline")) });
    expect(await run(handlers, "/app")).toBe(cached);
  });
});

describe("service worker — przekierowania", () => {
  async function install(handlers: Record<string, Handler>) {
    const pending: Promise<unknown>[] = [];
    handlers.install({ waitUntil: (p: Promise<unknown>) => pending.push(p) });
    await Promise.all(pending);
  }

  it("instalacja nie zapisuje odpowiedzi z przekierowaniem (/app → /logowanie), reszta PRECACHE tak", async () => {
    const { entries, handlers } = load({
      fetchImpl: async (input) => ({ ok: true, type: "basic", redirected: input === "/app", clone() { return this; } }),
    });
    await install(handlers);
    expect(entries.has(`${ORIGIN}/app`)).toBe(false);
    expect(entries.has(`${ORIGIN}/offline`)).toBe(true);
    expect(entries.has(`${ORIGIN}/icon-192.png`)).toBe(true);
  });

  it("brak sieci przy instalacji nie przerywa instalacji", async () => {
    const { entries, handlers } = load({ fetchImpl: async () => Promise.reject(new Error("offline")) });
    await expect(install(handlers)).resolves.toBeUndefined();
    expect(entries.size).toBe(0);
  });

  it("nawigacja z przekierowaniem nie trafia do pamięci", async () => {
    const { entries, handlers } = load({
      fetchImpl: async () => ({ ok: true, type: "basic", redirected: true, clone() { return this; } }),
    });
    await navigate(handlers, "/app/plan");
    expect(entries.size).toBe(0);
  });
});

describe("service worker — pierwsza wizyta (precache-visit)", () => {
  async function visit(handlers: Record<string, Handler>, data: unknown) {
    const pending: Promise<unknown>[] = [];
    handlers.message({ data, waitUntil: (p: Promise<unknown>) => pending.push(p) });
    await Promise.all(pending);
  }

  it("dopisuje własne pliki /_next/static i stronę; obce adresy i trasy /api pomija", async () => {
    const fetched: string[] = [];
    const { entries, handlers } = load({
      fetchImpl: async (input) => {
        fetched.push(String(input));
        return { ok: true, type: "basic", redirected: false, clone() { return this; } };
      },
    });
    await visit(handlers, {
      type: "precache-visit",
      urls: [`${ORIGIN}/_next/static/a.js`, "https://obce.test/_next/static/b.js", `${ORIGIN}/api/x`],
      page: `${ORIGIN}/kalkulatory/tempo`,
    });
    expect(fetched.sort()).toEqual([`${ORIGIN}/_next/static/a.js`, `${ORIGIN}/kalkulatory/tempo`].sort());
    expect(entries.has(`${ORIGIN}/_next/static/a.js`)).toBe(true);
    expect(entries.has(`${ORIGIN}/kalkulatory/tempo`)).toBe(true);
  });

  it("nie zapisuje stron /admin ani /auth", async () => {
    const { entries, handlers } = load();
    await visit(handlers, { type: "precache-visit", urls: [], page: `${ORIGIN}/admin/x` });
    expect(entries.size).toBe(0);
  });

  it("błędna wiadomość nie przerywa działania", async () => {
    const { handlers } = load();
    await expect(visit(handlers, { type: "precache-visit", urls: "x", page: "nie-adres" })).resolves.toBeUndefined();
  });
});
