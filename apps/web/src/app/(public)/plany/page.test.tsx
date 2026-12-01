import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PlanyHubPage from "./page";

describe("/plany — cele dotyku", () => {
  it("każdy link w nagłówku karty ma min. 44 px wysokości (telefon)", () => {
    const html = renderToStaticMarkup(<PlanyHubPage />);
    const links = [...html.matchAll(/<h2[^>]*><a [^>]*class="([^"]*)"/g)].map((m) => m[1] ?? "");
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const cls of links) expect(cls).toContain("min-h-11");
  });
});
