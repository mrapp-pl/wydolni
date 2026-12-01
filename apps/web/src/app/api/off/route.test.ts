import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const searchOff = vi.fn();
vi.mock("@/lib/off-server", () => ({ searchOff: (...args: unknown[]) => searchOff(...args) }));

const request = (q: string, ip: string) =>
  new NextRequest(`http://localhost/api/off?q=${encodeURIComponent(q)}`, { headers: { "x-forwarded-for": ip } });

describe("GET /api/off", () => {
  beforeEach(() => {
    vi.resetModules();
    searchOff.mockReset();
    searchOff.mockResolvedValue({ ok: true, products: [] });
  });

  it("odrzuca zapytania krótsze niż 2 i dłuższe niż 100 znaków", async () => {
    const { GET } = await import("./route");
    expect((await GET(request("a", "10.0.0.1"))).status).toBe(400);
    expect((await GET(request("x".repeat(101), "10.0.0.1"))).status).toBe(400);
    expect(searchOff).not.toHaveBeenCalled();
  });

  it("21. zapytanie z jednego adresu w minucie dostaje 429, inny adres nie", async () => {
    const { GET } = await import("./route");
    for (let i = 0; i < 20; i++) expect((await GET(request("chleb", "10.0.0.2"))).status).toBe(200);
    const blocked = await GET(request("chleb", "10.0.0.2"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBe("60");
    expect((await GET(request("chleb", "10.0.0.3"))).status).toBe(200);
  });
});
