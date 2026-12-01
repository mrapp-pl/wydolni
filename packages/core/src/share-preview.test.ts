import { describe, expect, it } from "vitest";
import { sharePreviewPath, sharePreviewTarget } from "./share-preview";

describe("sharePreviewTarget", () => {
  it("przepisuje poprawny stan na stronę kalkulatora i kartę", () => {
    const t = sharePreviewTarget("prognoza-maratonu", "distance=hm&time=1:45:00");
    expect(t).toEqual({
      calcPath: "/kalkulatory/prognoza-maratonu?distance=hm&time=1%3A45%3A00",
      cardPath: "/kalkulatory/prognoza-maratonu/karta?distance=hm&time=1%3A45%3A00",
    });
  });

  it("ten sam stan daje ten sam adres karty co kalkulator (jedno źródło prawdy)", () => {
    const a = sharePreviewTarget("tempo-czas-dystans", "distance=10k&time=50:00&solveFor=pace");
    const b = sharePreviewTarget("tempo-czas-dystans", new URLSearchParams("solveFor=pace&time=50:00&distance=10k"));
    expect(a).toEqual(b);
  });

  it("gubi obce, złe i prywatne parametry", () => {
    const t = sharePreviewTarget("prognoza-wyniku", "time=abc&hr=150&weight=70&email=a@b.pl&distance=5k&time=20:00");
    expect(t?.calcPath).not.toMatch(/hr=|weight=|email=/);
    expect(t?.cardPath).not.toMatch(/hr=|weight=|email=/);
  });

  it("bez poprawnych pól: strona kalkulatora i brak karty", () => {
    expect(sharePreviewTarget("cel-roczny", "foo=bar")).toEqual({ calcPath: "/kalkulatory/cel-roczny", cardPath: null });
    expect(sharePreviewTarget("cel-roczny", null)).toEqual({ calcPath: "/kalkulatory/cel-roczny", cardPath: null });
  });

  it("nieznany kalkulator lub kalkulator bez karty → null", () => {
    expect(sharePreviewTarget("strefy-tetna", "age=30")).toBeNull();
    expect(sharePreviewTarget("nie-ma", "")).toBeNull();
    expect(sharePreviewTarget("__proto__", "")).toBeNull();
    expect(sharePreviewTarget("constructor", "")).toBeNull();
  });
});

describe("sharePreviewPath", () => {
  it("buduje /w/<slug>?<stan> bez pól domyślnych", () => {
    expect(sharePreviewPath("prognoza-maratonu", { distance: "hm", time: "1:45:00" })).toBe(
      "/w/prognoza-maratonu?distance=hm&time=1%3A45%3A00",
    );
  });
  it("pusty stan lub kalkulator bez karty → null", () => {
    expect(sharePreviewPath("prognoza-maratonu", {})).toBeNull();
    expect(sharePreviewPath("strefy-tetna", { age: "30" })).toBeNull();
  });
});

describe("karta „Ile do życiówki”", () => {
  it("ile-do-zyciowki ma podgląd z kartą", () => {
    expect(sharePreviewTarget("ile-do-zyciowki", "distance=10k&current=50:00&target=47:30")?.cardPath).toBe(
      "/kalkulatory/ile-do-zyciowki/karta?current=50%3A00&target=47%3A30",
    );
  });
});
