import { describe, expect, it } from "vitest";
import {
  birthYearProblem,
  isEmail,
  normalizeEmail,
  passwordProblem,
  resendSecondsLeft,
  safeRedirectPath,
  trustedSiteOrigin,
  validateInviteSignup,
  validateRegistration,
  welcomePath,
} from "./account";

describe("passwordProblem", () => {
  it("min. 8 znaków, litera i cyfra", () => {
    expect(passwordProblem("krotkie")).toBe("too_short");
    expect(passwordProblem("12345678")).toBe("needs_letter");
    expect(passwordProblem("tylkolitery")).toBe("needs_digit");
    expect(passwordProblem("biegam10k")).toBeNull();
    expect(passwordProblem("żółw2026")).toBeNull();
  });

  it("limit 72 bajtów UTF-8 (bcrypt), nie 72 znaków", () => {
    expect(passwordProblem(`a1${"x".repeat(70)}`)).toBeNull();
    expect(passwordProblem(`a1${"x".repeat(71)}`)).toBe("too_long");
    // 37 × „ż” (2 bajty) = 74 bajty, choć tylko 38 znaków.
    expect(passwordProblem(`1${"ż".repeat(37)}`)).toBe("too_long");
  });
});

describe("e-mail", () => {
  it("kształt adresu i normalizacja", () => {
    expect(isEmail(" Ala@Example.pl ")).toBe(true);
    expect(normalizeEmail(" Ala@Example.pl ")).toBe("ala@example.pl");
    expect(isEmail("ala@example")).toBe(false);
    expect(isEmail("ala example.pl")).toBe(false);
  });
});

describe("validateRegistration", () => {
  const ok = { email: "ala@example.pl", password: "biegam10k", birthYear: "1990", ageConfirmed: true };

  it("poprawne dane → znormalizowany wynik", () => {
    expect(validateRegistration({ ...ok, email: " Ala@Example.PL" }, 2026)).toEqual({
      ok: true,
      value: { email: "ala@example.pl", password: "biegam10k", birthYear: 1990 },
    });
  });

  it("16+ w roku bieżącym i oświadczenie", () => {
    expect(validateRegistration({ ...ok, birthYear: "2010" }, 2026).ok).toBe(true);
    expect(validateRegistration({ ...ok, birthYear: "2011", ageConfirmed: false }, 2026)).toEqual({
      ok: false,
      errors: { birthYear: "range", age: true },
    });
    expect(validateRegistration({ ...ok, birthYear: "19x0" }, 2026)).toEqual({ ok: false, errors: { birthYear: "format" } });
  });

  it("rok: format (pusty, 3 cyfry, litery) osobno od zakresu (za młody, z przyszłości)", () => {
    for (const birthYear of ["", "  ", "199", "19900", "abcd"]) {
      expect(validateRegistration({ ...ok, birthYear }, 2026)).toEqual({ ok: false, errors: { birthYear: "format" } });
    }
    for (const birthYear of ["2011", "2030"]) {
      expect(validateRegistration({ ...ok, birthYear }, 2026)).toEqual({ ok: false, errors: { birthYear: "range" } });
    }
  });
});

describe("birthYearProblem", () => {
  it("rozróżnia format i zakres", () => {
    expect(birthYearProblem("1990", 2026)).toBeNull();
    expect(birthYearProblem(" 1990 ", 2026)).toBeNull();
    expect(birthYearProblem("", 2026)).toBe("format");
    expect(birthYearProblem("199", 2026)).toBe("format");
    expect(birthYearProblem("2011", 2026)).toBe("range");
  });
});

describe("safeRedirectPath", () => {
  it("przepuszcza ścieżki serwisu, odrzuca obce hosty", () => {
    expect(safeRedirectPath("/witaj")).toBe("/witaj");
    expect(safeRedirectPath("/app/plan?x=1")).toBe("/app/plan?x=1");
    expect(safeRedirectPath("//evil.example")).toBe("/app");
    expect(safeRedirectPath("https://evil.example")).toBe("/app");
    expect(safeRedirectPath("/\\evil.example")).toBe("/app");
    expect(safeRedirectPath(null, "/logowanie")).toBe("/logowanie");
  });
});

describe("resendSecondsLeft", () => {
  it("odlicza od 60 s do 0 i zaokrągla w górę", () => {
    expect(resendSecondsLeft(0, 0)).toBe(60);
    expect(resendSecondsLeft(0, 1)).toBe(60);
    expect(resendSecondsLeft(0, 1_001)).toBe(59);
    expect(resendSecondsLeft(0, 59_999)).toBe(1);
    expect(resendSecondsLeft(0, 60_000)).toBe(0);
    expect(resendSecondsLeft(0, 120_000)).toBe(0);
  });
  it("cofnięty zegar nie daje więcej niż pełny odstęp", () => {
    expect(resendSecondsLeft(10_000, 0)).toBe(60);
  });
});

describe("validateInviteSignup", () => {
  it("bez hasła: adres znormalizowany, rok jako liczba", () => {
    expect(validateInviteSignup({ email: " Ala@Example.PL ", birthYear: " 1990 ", ageConfirmed: true }, 2026)).toEqual({
      ok: true,
      value: { email: "ala@example.pl", birthYear: 1990 },
    });
  });
  it("zbiera błędy adresu, roku i oświadczenia 16+", () => {
    expect(validateInviteSignup({ email: "nie-adres", birthYear: "2015", ageConfirmed: false }, 2026)).toEqual({
      ok: false,
      errors: { email: true, birthYear: "range", age: true },
    });
    expect(validateInviteSignup({ email: "a@b.pl", birthYear: "90", ageConfirmed: true }, 2026)).toEqual({ ok: false, errors: { birthYear: "format" } });
  });
});

describe("trustedSiteOrigin", () => {
  it("zwraca sam origin dla http(s)", () => {
    expect(trustedSiteOrigin(" https://www.wydolni.pl/ ")).toBe("https://www.wydolni.pl");
    expect(trustedSiteOrigin("http://127.0.0.1:3100/app")).toBe("http://127.0.0.1:3100");
  });
  it("brak albo zły adres = null (fail-closed)", () => {
    expect(trustedSiteOrigin(undefined)).toBeNull();
    expect(trustedSiteOrigin("")).toBeNull();
    expect(trustedSiteOrigin("www.wydolni.pl")).toBeNull();
    expect(trustedSiteOrigin("javascript:alert(1)")).toBeNull();
    expect(trustedSiteOrigin("ftp://wydolni.pl")).toBeNull();
  });
});

describe("welcomePath", () => {
  it("ze strony zaproszenia: /witaj z powrotem na zaproszenie", () => {
    const path = `/app/zaproszenie/${"a".repeat(64)}`;
    expect(welcomePath(path)).toBe(`/witaj?dalej=${encodeURIComponent(path)}`);
    expect(safeRedirectPath(decodeURIComponent(welcomePath(path).split("dalej=")[1] ?? ""))).toBe(path);
  });
  it("z innych ekranów (i z nieprawidłowego tokenu) zwykłe /witaj", () => {
    expect(welcomePath("/app")).toBe("/witaj");
    expect(welcomePath("/app/zaproszenie/zly")).toBe("/witaj");
    expect(welcomePath(null)).toBe("/witaj");
  });
});
