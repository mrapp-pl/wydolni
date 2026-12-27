import { describe, expect, it } from "vitest";
import { clientKey, createRateLimiter, retryAfterSeconds } from "./rate-limit";

describe("createRateLimiter", () => {
  it("przepuszcza do limitu, potem blokuje, a po oknie znowu przepuszcza", () => {
    const rl = createRateLimiter({ limit: 3, windowMs: 1000 });
    expect([0, 100, 200].map((t) => rl.allow("a", t))).toEqual([true, true, true]);
    expect(rl.allow("a", 300)).toBe(false);
    expect(rl.allow("a", 1001)).toBe(true); // pierwsze trafienie (t=0) wypadło z okna
    expect(rl.allow("a", 1002)).toBe(false); // t=100 i 200 wciąż w oknie + t=1001
  });

  it("liczy każdy klucz osobno", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(rl.allow("a", 0)).toBe(true);
    expect(rl.allow("b", 0)).toBe(true);
    expect(rl.allow("a", 1)).toBe(false);
  });

  it("zablokowane zapytania nie wydłużają blokady", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(rl.allow("a", 0)).toBe(true);
    for (let t = 100; t < 900; t += 100) expect(rl.allow("a", t)).toBe(false);
    expect(rl.allow("a", 1000)).toBe(true);
  });

  it("nie rośnie bez końca: przy maxKeys odpada najstarszy klucz", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 10_000, maxKeys: 3 });
    for (const k of ["a", "b", "c", "d"]) expect(rl.allow(k, 0)).toBe(true);
    expect(rl.allow("a", 1)).toBe(true); // „a” został wyparty, więc liczy od nowa
    expect(rl.allow("d", 1)).toBe(false); // świeży klucz wciąż pamiętany
  });
});

describe("clientKey", () => {
  const h = (value: string | null) => ({ get: () => value });
  it("bierze pierwszy adres z x-forwarded-for", () => {
    expect(clientKey(h("203.0.113.5, 10.0.0.1"))).toBe("203.0.113.5");
  });
  it("bez nagłówka lub z absurdalnie długim używa wspólnego kosza", () => {
    expect(clientKey(h(null))).toBe("unknown");
    expect(clientKey(h("x".repeat(200)))).toBe("unknown");
  });
});

describe("retryAfterMs / retryAfterSeconds", () => {
  it("says how long until the window has room again", () => {
    const rl = createRateLimiter({ limit: 2, windowMs: 60_000 });
    expect(rl.retryAfterMs("a", 0)).toBe(0);
    rl.allow("a", 0);
    rl.allow("a", 10_000);
    expect(rl.retryAfterMs("a", 20_000)).toBe(40_000);
    expect(rl.allow("a", 59_999)).toBe(false);
    expect(rl.retryAfterMs("a", 59_999)).toBe(1);
    expect(rl.allow("a", 60_000)).toBe(true);
    expect(rl.retryAfterMs("b", 0)).toBe(0);
  });

  it("reads seconds or an HTTP date, clamps it and falls back to 60 s", () => {
    const now = Date.parse("2026-12-21T10:00:00Z");
    expect(retryAfterSeconds("17", now)).toBe(17);
    expect(retryAfterSeconds("0", now)).toBe(1);
    expect(retryAfterSeconds("99999", now)).toBe(600);
    expect(retryAfterSeconds("Mon, 21 Dec 2026 10:00:30 GMT", now)).toBe(30);
    expect(retryAfterSeconds(null, now)).toBe(60);
    expect(retryAfterSeconds("soon", now)).toBe(60);
    expect(retryAfterSeconds("-5", now, 30)).toBe(30);
  });
});
