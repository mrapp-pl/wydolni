import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdminEnabled, runCheck } from "./admin";

afterEach(() => vi.unstubAllEnvs());

describe("isAdminEnabled (fail-closed)", () => {
  it("w buildzie produkcyjnym jest wyłączony", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_LOCAL", undefined);
    expect(isAdminEnabled()).toBe(false);
  });

  it("włącza go tylko tryb deweloperski albo dokładnie ADMIN_LOCAL=true", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_LOCAL", "1");
    expect(isAdminEnabled()).toBe(false);
    vi.stubEnv("ADMIN_LOCAL", "true");
    expect(isAdminEnabled()).toBe(true);
    vi.stubEnv("ADMIN_LOCAL", undefined);
    vi.stubEnv("NODE_ENV", "development");
    expect(isAdminEnabled()).toBe(true);
  });
});

describe("runCheck", () => {
  it("śmieciowy tekst nie przechodzi kontroli i nie rzuca wyjątku", () => {
    const report = runCheck("to nie jest szkic wpisu");
    expect(report.ok).toBe(false);
  });
});
