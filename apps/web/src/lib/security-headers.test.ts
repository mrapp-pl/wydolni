import { describe, expect, it } from "vitest";
import { CONTENT_SECURITY_POLICY, securityHeaders } from "./security-headers";

const value = (headers: { key: string; value: string }[], key: string) => headers.find((h) => h.key === key)?.value;

describe("securityHeaders", () => {
  const headers = securityHeaders({ indexing: true });

  it("blokuje ramki, wtyczki i podmianę <base>", () => {
    expect(value(headers, "Content-Security-Policy")).toBe(CONTENT_SECURITY_POLICY);
    for (const directive of ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"]) {
      expect(CONTENT_SECURITY_POLICY).toContain(directive);
    }
    expect(value(headers, "X-Frame-Options")).toBe("DENY");
  });

  it("wymusza HTTPS co najmniej rok i nie obejmuje subdomen", () => {
    const hsts = value(headers, "Strict-Transport-Security") ?? "";
    const maxAge = Number(/max-age=(\d+)/.exec(hsts)?.[1]);
    expect(maxAge).toBeGreaterThanOrEqual(31536000);
    expect(hsts).not.toMatch(/includeSubDomains|preload/i);
  });

  it("ma nosniff, politykę odsyłacza i zamknięte uprawnienia", () => {
    expect(value(headers, "X-Content-Type-Options")).toBe("nosniff");
    expect(value(headers, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(value(headers, "Permissions-Policy")).toContain("camera=()");
  });

  it("zamyka czujniki i łączność sprzętową oraz polityki międzydomenowe", () => {
    const policy = value(headers, "Permissions-Policy") ?? "";
    for (const feature of ["camera", "microphone", "geolocation", "accelerometer", "gyroscope", "bluetooth", "usb", "serial", "hid"]) {
      expect(policy).toContain(`${feature}=()`);
    }
    expect(value(headers, "X-Permitted-Cross-Domain-Policies")).toBe("none");
  });

  it("izoluje okno od obcych domen (COOP)", () => {
    expect(value(headers, "Cross-Origin-Opener-Policy")).toBe("same-origin");
  });

  it("fail-closed: bez SITE_INDEXING strona jest noindex, z nim — nie", () => {
    expect(value(securityHeaders({ indexing: false }), "X-Robots-Tag")).toBe("noindex, nofollow");
    expect(value(headers, "X-Robots-Tag")).toBeUndefined();
  });
});
