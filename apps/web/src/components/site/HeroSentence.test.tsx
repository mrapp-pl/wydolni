import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroSentence } from "./HeroSentence";

describe("HeroSentence", () => {
  it("server-renders the default result without JavaScript: 10 km in 50:00 is 5:00 /km, marathon estimate included", () => {
    const html = renderToStaticMarkup(<HeroSentence />);
    expect(html).toContain("5:00");
    expect(html).toContain("/km");
    expect(html).toContain("Na maratonie");
    expect(html).toContain('value="50:00"');
    expect(html).not.toContain(":60");
  });
  it("labels both inputs", () => {
    const html = renderToStaticMarkup(<HeroSentence />);
    expect(html).toContain("Dystans (km)");
    expect(html).toContain("Czas (g:mm:ss)");
  });
});
