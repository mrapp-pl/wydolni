import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@wydolni/core/changelog.data", () => ({
  CHANGELOG: [{ id: "a", date: "2026-11-30", title: "Tytuł", summary: "Skutek.", points: [], fromUsers: true, idea: 12 }],
}));

import Page from "./page";

describe("/zmiany — link do pomysłu", () => {
  it("renders the idea link once, in a new tab, with the screen-reader new-tab text", () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html.match(/issues\/12"/g)).toHaveLength(1);
    expect(html).toContain('target="_blank"');
    expect(html).toContain("sr-only");
    expect(html).toContain("min-h-10");
  });
});
