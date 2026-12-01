import { afterEach, describe, expect, it, vi } from "vitest";

// account.ts importuje hooki Reacta i klienta Supabase — tu sprawdzamy tylko czystą funkcję siteOrigin.
vi.mock("react", () => ({ useEffect: vi.fn(), useState: vi.fn() }));
vi.mock("./supabase/client", () => ({ browserClient: () => null }));

import { siteOrigin } from "./account";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("siteOrigin", () => {
  it("bierze NEXT_PUBLIC_SITE_URL i obcina końcowy ukośnik oraz spacje", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "  https://www.wydolni.pl/ ");
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
    expect(siteOrigin()).toBe("https://www.wydolni.pl");
  });

  it("bez zmiennej używa origin bieżącej strony", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
    expect(siteOrigin()).toBe("http://localhost:3000");
  });

  it("zmienna z samych spacji też wraca do origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "   ");
    vi.stubGlobal("window", { location: { origin: "https://example.test" } });
    expect(siteOrigin()).toBe("https://example.test");
  });
});
