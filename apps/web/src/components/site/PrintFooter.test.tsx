import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrintFooter } from "./PrintFooter";

describe("PrintFooter", () => {
  it("pokazuje darmowość i adres strony tylko do druku", () => {
    const html = renderToStaticMarkup(<PrintFooter path="/narzedzia/karta-startu" />);
    expect(html).toContain("za darmo, bez konta");
    expect(html).toContain("www.wydolni.pl/narzedzia/karta-startu");
    expect(html).toContain("print:block");
    expect(html).toContain("hidden");
    expect(html).not.toContain("?");
  });
});
