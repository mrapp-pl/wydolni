import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS } from "@wydolni/core/legal-documents";
import { COOKIES_POLICY_HREF, formatLegalDate, legalNav, legalPath } from "./legal-links";

describe("formatLegalDate", () => {
  it("formatuje dzień YYYY-MM-DD po polsku bez przesunięcia strefy", () => {
    expect(formatLegalDate("2026-11-02")).toBe("2 listopada 2026");
    expect(formatLegalDate("2026-01-01")).toBe("1 stycznia 2026");
    expect(formatLegalDate("2026-12-31")).toBe("31 grudnia 2026");
  });

  it("chwilę ISO przelicza na dzień w Europe/Warsaw", () => {
    // 23:30 UTC 1 listopada to już 2 listopada w Polsce (CET, UTC+1)
    expect(formatLegalDate("2026-11-01T23:30:00Z")).toBe("2 listopada 2026");
    expect(formatLegalDate("2026-07-01T21:30:00Z")).toBe("1 lipca 2026");
  });
});

describe("legalNav i ścieżki", () => {
  it("zawiera każdy dokument rejestru w jego kolejności i z jego ścieżką", () => {
    expect(legalNav.map((item) => item.id)).toEqual(LEGAL_DOCUMENTS.map((doc) => doc.id));
    for (const item of legalNav) {
      expect(item.href).toBe(legalPath(item.id));
      expect(item.href.startsWith("/")).toBe(true);
      expect(item.label).toBe(`legal.documents.${item.id}.title`);
    }
  });

  it("kotwica cookies wskazuje na politykę prywatności", () => {
    expect(COOKIES_POLICY_HREF).toBe(`${legalPath("privacy_policy")}#18-pliki-cookies-i-pamiec-urzadzenia`);
  });
});
