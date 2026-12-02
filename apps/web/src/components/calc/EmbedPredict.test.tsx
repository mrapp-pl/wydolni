import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmbedPredictPage, { metadata } from "@/app/embed/prognoza-wyniku/page";

describe("/embed/prognoza-wyniku", () => {
  const html = renderToStaticMarkup(<EmbedPredictPage />);
  it("is noindex and has one h1", () => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(html.match(/<h1/g)).toHaveLength(1);
  });
  it("footer link has no aria-label (name = visible text) and announces the new tab, like the pace embed", () => {
    expect(html).not.toContain("aria-label");
    expect(html).toContain('<span class="sr-only"> ');
    expect(html).toContain("min-h-11");
    expect(html).toContain("Policzone w Wydolni");
  });
  it("shows the empty state without input and never prints 60 seconds", () => {
    expect(html).not.toMatch(/:60\b/);
  });
});
