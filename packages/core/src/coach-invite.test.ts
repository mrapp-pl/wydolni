import { describe, expect, it } from "vitest";
import {
  coachInviteAuthRedirect,
  coachInvitePagePath,
  acceptingRole,
  afterAcceptPath,
  ALL_COACH_SCOPE_GROUPS,
  COACH_TERMS,
  coachSharingConsent,
  coachSharingConsentHash,
  coachSharingConsentVersion,
  groupsCoveredBy,
  groupsTouchedBy,
  isCoachInviteDirection,
  isValidCoachScope,
  permissionsForGroups,
  scopeWithin,
} from "./coach-invite";
import { sha256Hex } from "./sha256";
import { STRENGTH_COACH_TERMS } from "./strength-coach-invite";

describe("zakres zaproszenia: grupy ↔ uprawnienia", () => {
  it("pełny zakres = 9 uprawnień w kolejności enumu, bez zones_write", () => {
    expect(permissionsForGroups(ALL_COACH_SCOPE_GROUPS)).toEqual([
      "activities",
      "plan_read",
      "plan_write",
      "zones_read",
      "races_read",
      "wellness_read",
      "strength_read",
      "strength_write",
      "nutrition_read",
    ]);
  });

  it("kolejność wyboru i powtórzenia nie zmieniają wyniku", () => {
    expect(permissionsForGroups(["nutrition", "plan", "nutrition"])).toEqual(["plan_read", "plan_write", "nutrition_read"]);
    expect(permissionsForGroups([])).toEqual([]);
  });

  it("grupy objęte w całości i grupy dotknięte (stary link siłowy, link tylko z podglądem planu)", () => {
    expect(groupsCoveredBy(["strength_read", "strength_write"])).toEqual(["strength"]);
    expect(groupsCoveredBy(["plan_read"])).toEqual([]);
    expect(groupsTouchedBy(["plan_read"])).toEqual(["plan"]);
    expect(groupsTouchedBy(["activities", "plan_read", "plan_write", "zones_read", "races_read"])).toEqual(["activities", "plan", "zones", "races"]);
  });

  it("poprawny zakres: niepusty, dozwolony, edycja tylko z podglądem", () => {
    expect(isValidCoachScope(permissionsForGroups(ALL_COACH_SCOPE_GROUPS))).toBe(true);
    expect(isValidCoachScope([])).toBe(false);
    expect(isValidCoachScope(["zones_write"])).toBe(false);
    expect(isValidCoachScope(["plan_write"])).toBe(false);
    expect(isValidCoachScope(["strength_write"])).toBe(false);
  });

  it("wybór sportowca musi mieścić się w propozycji trenera", () => {
    const proposed = permissionsForGroups(["plan", "nutrition"]);
    expect(scopeWithin(["plan"], proposed)).toBe(true);
    expect(scopeWithin(["plan", "wellness"], proposed)).toBe(false);
    expect(scopeWithin([], proposed)).toBe(false);
  });
});

describe("kierunek zaproszenia", () => {
  it("kto przyjmuje i dokąd potem", () => {
    expect(acceptingRole("athlete_invites_coach")).toBe("coach");
    expect(acceptingRole("coach_invites_athlete")).toBe("athlete");
    expect(afterAcceptPath("athlete_invites_coach")).toBe("/app/trener/podopieczni");
    expect(afterAcceptPath("coach_invites_athlete")).toBe("/app");
    expect(isCoachInviteDirection("coach_invites_athlete")).toBe(true);
    expect(isCoachInviteDirection("x")).toBe(false);
  });
});

describe("zgoda sportowca (0.1-beta, przed opinią prawnika)", () => {
  it("pełny zakres: dosłowna treść z danymi o zdrowiu, Stravą i cofnięciem", () => {
    const consent = coachSharingConsent(ALL_COACH_SCOPE_GROUPS);
    expect(consent.id).toBe("ZGODA-TRENER-PELNA");
    expect(consent.version).toBe("0.1-beta");
    expect(consent.text).toBe(
      "Udostępniam trenerowi połączonemu ze mną tym zaproszeniem dane z mojego konta w Wydolni: treningi i ich analizy, w tym tętno, tempo i trasy GPS; plan biegowy — podgląd i edycja, z notatkami trenera; strefy tętna i tempa; kalendarz startów i wyniki; regeneracja: sen, HRV, tętno spoczynkowe, waga i kroki; plan siłowy — podgląd i edycja, z zapisem serii, notatkami do ćwiczeń i powodami pominięcia; dziennik żywienia: posiłki, woda i ustawienia diety (tylko podgląd). Część z nich to dane o zdrowiu. Wyrażam wyraźną zgodę na ich udostępnienie temu trenerowi wyłącznie po to, by prowadził mój trening. Trener nie zobaczy aktywności pobranych ze Stravy. Zgodę cofnę w każdej chwili w Ustawieniach („Cofnij dostęp”) — trener traci dostęp od razu.",
    );
  });

  it("bez grup zdrowotnych nie ma zdania o danych o zdrowiu; kolejność wyboru nie zmienia treści", () => {
    const a = coachSharingConsent(["races", "plan"]);
    expect(a.text).not.toContain("dane o zdrowiu");
    expect(a.text).toContain("plan biegowy — podgląd i edycja, z notatkami trenera; kalendarz startów i wyniki.");
    expect(coachSharingConsent(["plan", "races"]).text).toBe(a.text);
    expect(coachSharingConsent(["nutrition"]).text).toContain("dane o zdrowiu");
  });

  it("wersja ≤ 40 znaków i hash z treści (64 znaki hex)", () => {
    expect(coachSharingConsentVersion()).toBe("ZGODA-TRENER-PELNA@0.1-beta");
    expect(coachSharingConsentVersion().length).toBeLessThanOrEqual(40);
    const hash = coachSharingConsentHash(["plan"]);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(sha256Hex(coachSharingConsent(["plan"]).text));
    expect(coachSharingConsentHash(["plan", "nutrition"])).not.toBe(hash);
  });

  it("warunki trenera to TRN-WARUNKI-002 (te same co przy planie siłowym)", () => {
    expect(COACH_TERMS).toBe(STRENGTH_COACH_TERMS);
  });
});

describe("powrót z e-maila zaproszenia", () => {
  it("przez /auth/callback na stronę zaproszenia (ścieżka zakodowana w next)", () => {
    const token = "a".repeat(64);
    expect(coachInvitePagePath(token)).toBe(`/app/zaproszenie/${token}`);
    expect(coachInviteAuthRedirect("https://www.wydolni.pl", token)).toBe(
      `https://www.wydolni.pl/auth/callback?next=%2Fapp%2Fzaproszenie%2F${token}`,
    );
  });
});
