import { afterEach, describe, expect, it, vi } from "vitest";

// account.ts importuje hooki Reacta i klienta Supabase — tu tylko siteOrigin i decyzja ze stanu konta (podstawiony useState).
vi.mock("react", () => ({ useEffect: vi.fn(), useState: vi.fn() }));
vi.mock("./supabase/client", () => ({ browserClient: () => null }));

import { useState } from "react";
import { siteOrigin, useWaterTargetEditable } from "./account";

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

describe("useWaterTargetEditable", () => {
  it.each([
    ["disabled", true],
    ["signedOut", true],
    ["signedIn", false],
    // A field that disappears a moment later would be worse than one that appears.
    ["loading", false],
  ])("%s → %s", (status, editable) => {
    vi.mocked(useState).mockReturnValue([{ status }, vi.fn()]);
    expect(useWaterTargetEditable()).toBe(editable);
  });
});
