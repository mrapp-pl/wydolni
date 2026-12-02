import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@wydolni/core/changelog.data", () => ({
  get CHANGELOG() {
    return data.list;
  },
}));

import { CALC_SUGGEST_URL, RACE_SUGGEST_URL } from "@/lib/feedback-links";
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

  it("lists 6 paths, each opening in a new tab with the sr-only text, including calculator and race", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html.match(/target="_blank"/g)).toHaveLength(6);
    expect(html.match(/otwiera się w nowej karcie/g)).toHaveLength(6);
    expect(html).toContain(`href="${CALC_SUGGEST_URL}"`);
    expect(html).toContain(`href="${RACE_SUGGEST_URL}"`);
  });
});
