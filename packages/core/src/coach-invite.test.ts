import { describe, expect, it } from "vitest";
import {
  coachInviteAuthRedirect,
  coachInvitePagePath,
  acceptingRole,
  afterAcceptPath,
  ALL_COACH_SCOPE_GROUPS,
  COACH_TERMS,
  COACH_ZONES_WRITE_CONSENT,
  DEFAULT_COACH_SCOPE_GROUPS,
  coachSharingConsent,
  coachSharingConsentHash,
  coachSharingConsentVersion,
  groupsCoveredBy,
  groupsTouchedBy,
  isCoachInviteDirection,
  isOptInGroup,
  isValidCoachScope,
  permissionsForGroups,
  scopeGroupSelectable,
  scopeWithin,
  toggleScopeGroup,
} from "./coach-invite";
import { sha256Hex } from "./sha256";
import { coachTermsVersion, STRENGTH_COACH_TERMS } from "./strength-coach-invite";

describe("zakres zaproszenia: grupy ↔ uprawnienia", () => {
  it("pełny zakres proponowany z góry = 9 uprawnień w kolejności enumu, nigdy zones_write", () => {
    expect(permissionsForGroups(DEFAULT_COACH_SCOPE_GROUPS)).toEqual([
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

  it("wpisywanie stref to osobna pozycja: poza pełnym zakresem i tylko razem z podglądem stref", () => {
    expect(ALL_COACH_SCOPE_GROUPS.filter(isOptInGroup)).toEqual(["zonesWrite"]);
    expect(DEFAULT_COACH_SCOPE_GROUPS).not.toContain("zonesWrite");
    expect(permissionsForGroups(["zones", "zonesWrite"])).toEqual(["zones_read", "zones_write"]);
    expect(scopeGroupSelectable("zonesWrite", ["plan"])).toBe(false);
    expect(scopeGroupSelectable("zonesWrite", ["zones"])).toBe(true);
    expect(toggleScopeGroup(["plan"], "zonesWrite", true)).toEqual(["plan"]);
    expect(toggleScopeGroup(["zones"], "zonesWrite", true)).toEqual(["zones", "zonesWrite"]);
    expect(toggleScopeGroup(["zones", "zonesWrite", "plan"], "zones", false)).toEqual(["plan"]);
    expect(toggleScopeGroup(["zones", "zonesWrite"], "zonesWrite", false)).toEqual(["zones"]);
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
    expect(isValidCoachScope(permissionsForGroups(DEFAULT_COACH_SCOPE_GROUPS))).toBe(true);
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

describe("zgoda sportowca (0.2-beta, przed opinią prawnika)", () => {
  it("pełny zakres: dosłowna treść z danymi o zdrowiu, Stravą i cofnięciem", () => {
    const consent = coachSharingConsent(DEFAULT_COACH_SCOPE_GROUPS);
    expect(consent.id).toBe("ZGODA-TRENER-PELNA");
    expect(consent.version).toBe("0.2-beta");
    expect(consent.text).toBe(
      "Udostępniam trenerowi połączonemu ze mną tym zaproszeniem dane z mojego konta w Wydolni: treningi i ich analizy, w tym tętno, tempo i trasy GPS; plan biegowy — podgląd i edycja, z notatkami trenera; strefy tętna i tempa oraz wyniki badań, z których powstały (podgląd); kalendarz startów i wyniki; regeneracja: sen, HRV, tętno spoczynkowe, waga i kroki; plan siłowy — podgląd i edycja, z zapisem serii, notatkami do ćwiczeń i powodami pominięcia; dziennik żywienia: posiłki, woda i ustawienia diety (tylko podgląd). Część z nich to dane o zdrowiu. Wyrażam wyraźną zgodę na ich udostępnienie temu trenerowi wyłącznie po to, by prowadził mój trening. Trener nie zobaczy aktywności pobranych ze Stravy. Zgodę cofnę w każdej chwili w Ustawieniach („Cofnij dostęp”) — trener traci dostęp od razu.",
    );
  });

  it("wpisywanie stref: osobny akapit w zgodzie tylko po wybraniu tej pozycji", () => {
    const without = coachSharingConsent(["zones"]).text;
    expect(without).not.toContain("Osobno pozwalam");
    expect(without).not.toContain("wpisywanie");
    expect(coachSharingConsent(["zones", "zonesWrite"]).text).toBe(
      "Udostępniam trenerowi połączonemu ze mną tym zaproszeniem dane z mojego konta w Wydolni: strefy tętna i tempa oraz wyniki badań, z których powstały (podgląd). Część z nich to dane o zdrowiu. Wyrażam wyraźną zgodę na ich udostępnienie temu trenerowi wyłącznie po to, by prowadził mój trening. Osobno pozwalam temu trenerowi dodawać do mojego konta wyniki moich badań wydolnościowych i strefy tętna: datę badania, HRmax, LTHR, LT1, LT2, tempo na LT2 i granice stref. To dane o zdrowiu. Wyrażam wyraźną zgodę na ich wpisywanie przez tego trenera wyłącznie po to, by prowadził mój trening. Najnowsza wersja ustala strefy, których aplikacja używa w moich treningach. Trener nie zmieni ani nie usunie żadnej zapisanej wersji. Każdą, którą doda, zobaczę w profilu i mogę usunąć. Trener nie zobaczy aktywności pobranych ze Stravy. Zgodę cofnę w każdej chwili w Ustawieniach („Cofnij dostęp”) — trener traci dostęp od razu. Wpisywanie stref wyłączę w każdej chwili w Ustawieniach („Wyłącz wpisywanie stref”) — działa od razu. Wersje dodane wcześniej zostają w mojej historii, dopóki ich nie usunę.",
    );
  });

  it("osobna zgoda na istniejącym połączeniu: dosłowna treść i wersja", () => {
    expect(coachTermsVersion(COACH_ZONES_WRITE_CONSENT)).toBe("ZGODA-TRENER-STREFY@0.1-beta");
    expect(COACH_ZONES_WRITE_CONSENT.text).toBe(
      "Pozwalam temu trenerowi dodawać do mojego konta wyniki moich badań wydolnościowych i strefy tętna: datę badania, HRmax, LTHR, LT1, LT2, tempo na LT2 i granice stref. To dane o zdrowiu. Wyrażam wyraźną zgodę na ich wpisywanie przez tego trenera wyłącznie po to, by prowadził mój trening. Najnowsza wersja ustala strefy, których aplikacja używa w moich treningach. Trener nie zmieni ani nie usunie żadnej zapisanej wersji. Każdą, którą doda, zobaczę w profilu i mogę usunąć. Reszta tego, co mu udostępniam, się nie zmienia. Wpisywanie stref wyłączę w każdej chwili w Ustawieniach („Wyłącz wpisywanie stref”) — działa od razu. Wersje dodane wcześniej zostają w mojej historii, dopóki ich nie usunę.",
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
    expect(coachSharingConsentVersion()).toBe("ZGODA-TRENER-PELNA@0.2-beta");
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
