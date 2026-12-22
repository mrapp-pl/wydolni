import { beforeEach, describe, expect, it, vi } from "vitest";

const getClaims = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ auth: { getClaims: () => getClaims() } }),
}));

const request = (ip: string) =>
  new Request("http://localhost/api/activities/parse?name=x.gpx", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: "not a real file",
  });

describe("POST /api/activities/parse — limit", () => {
  beforeEach(() => {
    vi.resetModules();
    getClaims.mockReset();
  });

  it("bez sesji: 21. plik z jednego adresu w minucie dostaje 429 z Retry-After", async () => {
    getClaims.mockResolvedValue({ data: null });
    const { POST } = await import("./route");
    for (let i = 0; i < 20; i++) expect((await POST(request("10.0.0.1"))).status).not.toBe(429);
    const blocked = await POST(request("10.0.0.1"));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("zalogowany użytkownik ma limit na konto (200/min), nie na adres", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    const { POST } = await import("./route");
    for (let i = 0; i < 200; i++) expect((await POST(request("10.0.0.2"))).status).not.toBe(429);
    expect((await POST(request("10.0.0.2"))).status).toBe(429);
    // Inne konto z tego samego adresu ma własną pulę.
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-2" } } });
    expect((await POST(request("10.0.0.2"))).status).not.toBe(429);
  });

  it("błąd odczytu sesji traktuje jak brak sesji (limit na adres)", async () => {
    getClaims.mockRejectedValue(new Error("boom"));
    const { POST } = await import("./route");
    for (let i = 0; i < 20; i++) await POST(request("10.0.0.3"));
    expect((await POST(request("10.0.0.3"))).status).toBe(429);
  });
});
