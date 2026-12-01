import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./useAnalyticsConsent", () => ({ useAnalyticsConsent: () => null }));

import { CookieBanner } from "./CookieBanner";

const texts = { title: "Tytuł", body: "Treść", policy: "Polityka", reject: "Odrzuć", accept: "Zgadzam się" };

describe("CookieBanner", () => {
  it("nie pokazuje się, gdy statystyki są wyłączone", () => {
    expect(renderToStaticMarkup(<CookieBanner enabled={false} texts={texts} />)).toBe("");
  });

  it("na telefonie mieści się na ekranie: przewija się, a przyciski omijają pasek systemowy", () => {
    const html = renderToStaticMarkup(<CookieBanner enabled texts={texts} />);
    expect(html).toContain("max-h-[85dvh]");
    expect(html).toContain("overflow-y-auto");
    expect(html).toContain("env(safe-area-inset-bottom)");
  });

  it("pokazuje teksty z propsów", () => {
    const html = renderToStaticMarkup(<CookieBanner enabled texts={texts} />);
    for (const text of Object.values(texts)) expect(html).toContain(text);
  });
});
