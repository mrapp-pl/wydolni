import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@wydolni/core/changelog.data", () => ({
  CHANGELOG: Array.from({ length: 13 }, (_, i) => ({
    id: `e${i}`,
    date: i < 11 ? `2026-12-${String(20 - i).padStart(2, "0")}` : `2026-10-${String(20 - i).padStart(2, "0")}`,
    title: `Wpis ${i}`,
    summary: "Skutek.",
    points: [],
    fromUsers: false,
  })),
}));

import Page from "./page";

describe("/zmiany — older entries under disclosures", () => {
  const html = renderToStaticMarkup(<Page />);
  it("keeps every entry in the HTML", () => {
    for (let i = 0; i < 13; i++) expect(html).toContain(`id="e${i}"`);
  });
  it("shows 2 latest openly and groups the rest by month in closed disclosures", () => {
    const openPart = html.split("<details")[0] as string;
    const rest = html.slice(openPart.length);
    expect(openPart.match(/<li id="e/g)).toHaveLength(2);
    expect(html.match(/<details[^>]*>\s*<summary/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(rest).toContain("grudzień 2026 (9)");
    expect(rest).toContain("październik 2026 (2)");
  });
  it("marks the wrapper so print can open collapsed groups", () => {
    expect(html).toContain("data-print-open");
  });
});
