import { describe, expect, it } from "vitest";
import { analyticsUrl } from "./analytics-url";

const O = "https://wydolni.vercel.app";

describe("analyticsUrl — adres do statystyk odwiedzin", () => {
  it("zostawia ścieżkę, usuwa parametry i fragment", () => {
    expect(analyticsUrl(`${O}/kalkulatory/tempo?dystans=10#wynik`)).toBe(`${O}/kalkulatory/tempo`);
    expect(analyticsUrl(`${O}/`)).toBe(`${O}/`);
    expect(analyticsUrl(`${O}/blog/`)).toBe(`${O}/blog`);
  });

  it("nie wysyła logowania z tokenami, panelu redakcji ani API", () => {
    expect(analyticsUrl(`${O}/auth/callback?code=abc&next=/app`)).toBeNull();
    expect(analyticsUrl(`${O}/admin/szkic`)).toBeNull();
    expect(analyticsUrl(`${O}/api/ai/status`)).toBeNull();
    expect(analyticsUrl(`${O}/witaj`)).toBeNull();
    expect(analyticsUrl(`${O}/logowanie/nowe-haslo`)).toBeNull();
  });

  it("logowanie liczy bez parametru dalej", () => {
    expect(analyticsUrl(`${O}/logowanie?dalej=%2Fapp%2Fplan`)).toBe(`${O}/logowanie`);
  });

  it("identyfikatory rekordów w panelu zastępuje [id]", () => {
    expect(analyticsUrl(`${O}/app/dziennik/7f3c2a10-1111-4222-8333-944455556666`)).toBe(`${O}/app/dziennik/[id]`);
    expect(analyticsUrl(`${O}/app/trener/abc/sesja`)).toBe(`${O}/app/trener/[id]`);
    expect(analyticsUrl(`${O}/app/zaproszenie/${"ab".repeat(32)}`)).toBe(`${O}/app/zaproszenie/[id]`);
    expect(analyticsUrl(`${O}/app/starty/42`)).toBe(`${O}/app/starty/[id]`);
    expect(analyticsUrl(`${O}/app/dziennik`)).toBe(`${O}/app/dziennik`);
    expect(analyticsUrl(`${O}/app/kalkulatory/vo2max`)).toBe(`${O}/app/kalkulatory/vo2max`);
  });

  it("niepoprawny adres → null", () => {
    expect(analyticsUrl("nie-adres")).toBeNull();
  });
});

describe("analyticsUrl: widżety do osadzenia", () => {
  it("nie liczy /embed/*", () => {
    expect(analyticsUrl("https://wydolni.app/embed/kalkulator-tempa")).toBeNull();
    expect(analyticsUrl("https://wydolni.app/embed")).toBeNull();
  });
});
