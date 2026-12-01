import { describe, expect, it, vi } from "vitest";
import { emptyCalcUrl, shareLink, shareUrlFor } from "./share";

const abort = () => Object.assign(new Error("abort"), { name: "AbortError" });
const denied = () => Object.assign(new Error("denied"), { name: "NotAllowedError" });

describe("shareLink", () => {
  it("Web Share działa → shared, bez schowka", async () => {
    const writeText = vi.fn();
    expect(await shareLink({ share: vi.fn().mockResolvedValue(undefined), clipboard: { writeText } }, "t", "u")).toBe("shared");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("share rzuca NotAllowedError → awaryjnie schowek → copied", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareLink({ share: vi.fn().mockRejectedValue(denied()), clipboard: { writeText } }, "t", "https://x.pl/a")).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://x.pl/a");
  });

  it("AbortError → cancelled, bez błędu i bez kopiowania", async () => {
    const writeText = vi.fn();
    expect(await shareLink({ share: vi.fn().mockRejectedValue(abort()), clipboard: { writeText } }, "t", "u")).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("brak Web Share → kopiowanie; schowek odmawia lub go brak → failed", async () => {
    expect(await shareLink({ clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } }, "t", "u")).toBe("copied");
    expect(await shareLink({ clipboard: { writeText: vi.fn().mockRejectedValue(denied()) } }, "t", "u")).toBe("failed");
    expect(await shareLink({}, "t", "u")).toBe("failed");
  });
});

describe("emptyCalcUrl", () => {
  it("to sam adres strony — bez zapytania i bez fragmentu (brak wyniku i danych)", () => {
    expect(emptyCalcUrl({ origin: "https://www.wydolni.pl", pathname: "/kalkulatory/tempo" })).toBe("https://www.wydolni.pl/kalkulatory/tempo");
  });
});

describe("shareUrlFor (podgląd z wynikiem, #751)", () => {
  const origin = "https://www.wydolni.pl";

  it("kalkulator z kartą → link /w/<slug>?<stan>", () => {
    expect(
      shareUrlFor({ origin, pathname: "/kalkulatory/prognoza-maratonu" }, "marathon", { distance: "hm", time: "1:45:00" }),
    ).toBe(`${origin}/w/prognoza-maratonu?distance=hm&time=1%3A45%3A00`);
  });

  it("także z ekranu w aplikacji (/app/kalkulatory/...) — link publiczny", () => {
    expect(shareUrlFor({ origin, pathname: "/app/kalkulatory/cel-roczny" }, "annualGoal", { goal: "1000" })).toMatch(
      /^https:\/\/www\.wydolni\.pl\/w\/cel-roczny\?/,
    );
  });

  it("kalkulator bez karty → dotychczasowy link strony ze stanem", () => {
    expect(shareUrlFor({ origin, pathname: "/kalkulatory/taper-przed-startem" }, "taper", { peak: "60" })).toMatch(
      /^https:\/\/www\.wydolni\.pl\/kalkulatory\/taper-przed-startem\?/,
    );
  });

  it("stan domyślny → sam adres strony (bez podglądu)", () => {
    expect(shareUrlFor({ origin, pathname: "/kalkulatory/prognoza-maratonu" }, "marathon", {})).toBe(
      `${origin}/kalkulatory/prognoza-maratonu`,
    );
  });
});
