import { describe, expect, it } from "vitest";
import { sha256Hex } from "./sha256";
import {
  coachInvitePath,
  coachLinkRevocable,
  coachLinkState,
  coachTermsHash,
  coachTermsVersion,
  isCoachInviteToken,
  isStrengthOnly,
  normalizeCoachEmail,
  STRENGTH_COACH_ATHLETE_CONSENT,
  STRENGTH_COACH_TERMS,
} from "./strength-coach-invite";

describe("teksty zaproszenia trenera (§4a)", () => {
  it("zgoda sportowca jest dosłownie z planu i wymienia, czego trener nie zobaczy", () => {
    expect(STRENGTH_COACH_ATHLETE_CONSENT.text).toBe(
      "Trener zobaczy i będzie mógł edytować Twój plan siłowy. Zobaczy też Twój zapis serii, notatki do ćwiczeń i powody pominięcia (np. ból). Nie zobaczy biegów, tras, tętna, snu, wagi ani posiłków. Dostęp cofniesz w każdej chwili w Ustawieniach — trener traci go od razu.",
    );
    expect(STRENGTH_COACH_ATHLETE_CONSENT.checkbox).toBe("Rozumiem i zapraszam");
  });

  it("warunki trenera są dosłownie z planu (TRN-WARUNKI-002)", () => {
    expect(STRENGTH_COACH_TERMS.id).toBe("TRN-WARUNKI-002");
    expect(STRENGTH_COACH_TERMS.text).toBe(
      "Korzystam z danych zawodnika wyłącznie w Wydolni i wyłącznie po to, by z nim współpracować. Nie kopiuję, nie pobieram i nie udostępniam ich dalej. Zawodnik może cofnąć mój dostęp w każdej chwili.",
    );
    expect(STRENGTH_COACH_TERMS.checkbox).toBe("Potwierdzam");
  });

  it("wersja i hash spełniają warunki bazy (≤ 40 znaków, ^[0-9a-f]{64}$)", () => {
    expect(coachTermsVersion()).toBe("TRN-WARUNKI-002@0.1");
    expect(coachTermsVersion().length).toBeLessThanOrEqual(40);
    expect(coachTermsHash()).toMatch(/^[0-9a-f]{64}$/);
    expect(coachTermsHash()).toBe(sha256Hex(STRENGTH_COACH_TERMS.text));
  });

  it("zmiana jednego słowa zmienia hash", () => {
    const changed = { ...STRENGTH_COACH_TERMS, text: STRENGTH_COACH_TERMS.text.replace("Nie kopiuję", "Nie kopiuje") };
    expect(coachTermsHash(changed)).not.toBe(coachTermsHash());
  });
});

describe("uprawnienia i token", () => {
  it("tylko strength_read / strength_write to zaproszenie siłowe", () => {
    expect(isStrengthOnly(["strength_read", "strength_write"])).toBe(true);
    expect(isStrengthOnly(["strength_read"])).toBe(true);
    expect(isStrengthOnly(["strength_read", "wellness_read"])).toBe(false);
    expect(isStrengthOnly(["activities"])).toBe(false);
    expect(isStrengthOnly([])).toBe(false);
  });

  it("token to 64 znaki hex", () => {
    expect(isCoachInviteToken("a".repeat(64))).toBe(true);
    expect(isCoachInviteToken("0123456789abcdef".repeat(4))).toBe(true);
    expect(isCoachInviteToken("A".repeat(64))).toBe(false);
    expect(isCoachInviteToken("a".repeat(63))).toBe(false);
    expect(isCoachInviteToken("../" + "a".repeat(61))).toBe(false);
    expect(isCoachInviteToken("")).toBe(false);
  });

  it("ścieżka strony przyjęcia", () => {
    expect(coachInvitePath("f".repeat(64))).toBe(`/app/zaproszenie/${"f".repeat(64)}`);
  });

  it("e-mail bez spacji i wielkich liter", () => {
    expect(normalizeCoachEmail("  Trener@Example.PL ")).toBe("trener@example.pl");
  });
});

describe("stan linku", () => {
  const now = new Date("2026-12-16T10:00:00Z");

  it("oczekujące w terminie, po terminie i bez terminu", () => {
    expect(coachLinkState({ status: "pending", expires_at: "2026-12-20T10:00:00Z" }, now)).toBe("pending");
    expect(coachLinkState({ status: "pending", expires_at: "2026-12-16T10:00:00Z" }, now)).toBe("expired");
    expect(coachLinkState({ status: "pending", expires_at: "2026-12-01T10:00:00Z" }, now)).toBe("expired");
    expect(coachLinkState({ status: "pending", expires_at: null }, now)).toBe("pending");
  });

  it("aktywny i cofnięty nie zależą od terminu", () => {
    expect(coachLinkState({ status: "active", expires_at: "2026-12-01T10:00:00Z" }, now)).toBe("active");
    expect(coachLinkState({ status: "revoked", expires_at: "2026-12-20T10:00:00Z" }, now)).toBe("revoked");
  });

  it("cofnąć można tylko oczekujący i aktywny", () => {
    expect(coachLinkRevocable("pending")).toBe(true);
    expect(coachLinkRevocable("active")).toBe(true);
    expect(coachLinkRevocable("expired")).toBe(false);
    expect(coachLinkRevocable("revoked")).toBe(false);
  });
});
