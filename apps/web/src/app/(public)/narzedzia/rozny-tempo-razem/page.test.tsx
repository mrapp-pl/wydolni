import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PairGapPage, { generateMetadata } from "./page";

describe("/narzedzia/rozny-tempo-razem", () => {
  it("renders the tool, FAQ and structured data with a canonical URL", () => {
    const html = renderToStaticMarkup(<PairGapPage />);
    expect(html).toContain("Bieganie z partnerem o innym tempie");
    expect(html).toContain("application/ld+json");
    expect(html).toContain("FAQPage");
    expect(String(generateMetadata().alternates?.canonical)).toContain("/narzedzia/rozny-tempo-razem");
  });
});
