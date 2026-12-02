import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PlanyHubPage from "./page";

describe("/plany — układ i cele dotyku", () => {
  const html = renderToStaticMarkup(<PlanyHubPage />);

  it("karty są jednym linkiem na całą kartę (rozciągnięty link)", () => {
    const links = [...html.matchAll(/<h3[^>]*><a [^>]*class="([^"]*)"/g)].map((m) => m[1] ?? "");
    expect(links.length).toBeGreaterThanOrEqual(6);
    for (const cls of links) expect(cls).toContain("after:absolute");
  });

  it("ma wiersz „Zacznij tutaj” z planem na cel i postanowieniem", () => {
    expect(html).toContain("Zacznij tutaj");
    expect(html).toContain('href="/plan-na-cel"');
    expect(html).toContain('href="/postanowienie"');
  });

  it("linki do poradników zostają w DOM pod rozwinięciem", () => {
    expect(html).toContain("<details");
    expect(html).toContain('href="/poradniki/tapering-przed-maratonem"');
    expect(html).toContain('href="/poradniki/ile-tygodni-przygotowan"');
  });
});
