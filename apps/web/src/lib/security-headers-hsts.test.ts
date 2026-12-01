import { describe, expect, it } from "vitest";
import { securityHeaders, STRICT_TRANSPORT_SECURITY } from "./security-headers";

describe("STRICT_TRANSPORT_SECURITY", () => {
  it("to rok bez includeSubDomains i preload (osobna decyzja właściciela)", () => {
    expect(STRICT_TRANSPORT_SECURITY).toBe("max-age=31536000");
    expect(STRICT_TRANSPORT_SECURITY).not.toMatch(/includeSubDomains|preload/i);
  });

  it("jest wysyłane w nagłówku Strict-Transport-Security", () => {
    const hsts = securityHeaders({ indexing: true }).find((h) => h.key === "Strict-Transport-Security");
    expect(hsts?.value).toBe(STRICT_TRANSPORT_SECURITY);
  });
});
