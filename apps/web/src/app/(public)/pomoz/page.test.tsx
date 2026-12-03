import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@wydolni/core/changelog.data", () => ({
  get CHANGELOG() {
    return data.list;
  },
}));

import { CALC_SUGGEST_URL, RACE_SUGGEST_URL } from "@/lib/feedback-links";
import { CONTRIBUTING_PR_URL, PR_PATHS } from "@/lib/help-paths";
import Page from "./page";

const entry = (over: Record<string, unknown>) => ({
  id: "x",
  date: "2026-11-30",
  title: "Tytuł",
  summary: "Skutek.",
  points: [],
  fromUsers: false,
  ...over,
});

describe("/pomoz — „Wdrożone z waszych pomysłów”", () => {
  beforeEach(() => {
    data.list = [];
  });

  it("bez wpisów od użytkowników sekcja się nie pokazuje (żadnych przykładowych danych)", () => {
    data.list = [entry({ id: "a", fromUsers: false })];
    const html = renderToStaticMarkup(<Page />);
    expect(html).not.toContain("Wdrożone z waszych pomysłów");
    expect(html).toContain("Pomóż");
  });

  it("pokazuje tylko wpisy od użytkowników, bez podpisu, z linkiem do /zmiany", () => {
    data.list = [
      entry({ id: "a", title: "Od was", fromUsers: true, credit: "Ktoś" }),
      entry({ id: "b", title: "Od nas", fromUsers: false }),
    ];
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Wdrożone z waszych pomysłów");
    expect(html).toContain("Od was");
    expect(html).not.toContain("Od nas");
    expect(html).not.toContain("Ktoś");
    expect(html).toContain('href="/zmiany"');
  });

  it("lists 6 paths plus the pull-request card (5 rows and the guide), each opening in a new tab with the sr-only text, including calculator and race", () => {
    const html = renderToStaticMarkup(<Page />);
    // 12 help/PR links + up to 10 missing-city links + the city recipe link
    expect(html.match(/target="_blank"/g)).toHaveLength(23);
    expect(html.match(/otwiera się w nowej karcie/g)).toHaveLength(23);
    expect(html).toContain(`href="${CALC_SUGGEST_URL}"`);
    expect(html).toContain(`href="${RACE_SUGGEST_URL}"`);
  });

  it("has a pull-request card with 5 labelled rows linking only to the project repository", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Chcesz sam poprawić?");
    for (const p of PR_PATHS) expect(html).toContain(`href="${p.href.replace(/&/g, "&amp;")}"`);
    expect(html).toContain(`href="${CONTRIBUTING_PR_URL}"`);
    expect(PR_PATHS).toHaveLength(5);
    for (const url of [...PR_PATHS.map((p) => p.href), CONTRIBUTING_PR_URL]) expect(url.startsWith("https://github.com/mrapp-pl/wydolni/")).toBe(true);
    expect(html).not.toMatch(/\{\w+\}|undefined/);
  });
});

describe("/pomoz — city wishlist", () => {
  it("shows at most 10 missing cities, each linking to a new-file page in this repository, plus the recipe", () => {
    const html = renderToStaticMarkup(<Page />);
    const links = html.match(/href="https:\/\/github\.com\/mrapp-pl\/wydolni\/new\/main\/content\/miasta\?filename=[a-z0-9-]+\.json"/g) ?? [];
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThanOrEqual(10);
    expect(html).toContain("content/miasta/README.md");
  });
});
