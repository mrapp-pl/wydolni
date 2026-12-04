import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroSentence, type HeroSentenceTexts } from "./HeroSentence";

const TEXTS: HeroSentenceTexts = {
  title: "Policz w pół minuty",
  distance: "Dystans (km)",
  time: "Czas (g:mm:ss)",
  summary: "Biegnę {distance} km w {time} — to",
  pace: "/km",
  marathon: "Na maratonie wyjdzie około {time}",
  invalid: "Wpisz dystans",
  more: "Pełny kalkulator tempa",
};

describe("HeroSentence", () => {
  it("server-renders the default result without JavaScript: 10 km in 50:00 is 5:00 /km, marathon estimate included", () => {
    const html = renderToStaticMarkup(<HeroSentence texts={TEXTS} />);
    expect(html).toContain("5:00");
    expect(html).toContain("/km");
    expect(html).toContain("Na maratonie");
    expect(html).toContain('value="50:00"');
    expect(html).not.toContain(":60");
  });
  it("labels both inputs", () => {
    const html = renderToStaticMarkup(<HeroSentence texts={TEXTS} />);
    expect(html).toContain("Dystans (km)");
    expect(html).toContain("Czas (g:mm:ss)");
  });
});
