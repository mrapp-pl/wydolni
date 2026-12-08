import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConnectionsList, CONNECTION_ROWS } from "./ConnectionsList";

describe("ConnectionsList", () => {
  it("shows available rows first and gives only available rows an action (fail-closed)", () => {
    const statuses = CONNECTION_ROWS.map((r) => r.status);
    const firstUnavailable = statuses.findIndex((s) => s !== "available");
    expect(statuses.slice(firstUnavailable).every((s) => s !== "available")).toBe(true);
    for (const row of CONNECTION_ROWS) expect(Boolean(row.href)).toBe(row.status === "available");
  });

  it("renders every row with a text status and links only the available ones", () => {
    const html = renderToStaticMarkup(<ConnectionsList />);
    expect(html.match(/<li/g)).toHaveLength(CONNECTION_ROWS.length);
    expect(html.match(/<a /g)).toHaveLength(CONNECTION_ROWS.filter((r) => r.href).length);
    expect(html).toContain("Wkrótce");
    expect(html).toContain("Niedostępne");
  });

  it("does not override the visible text of a link with an aria-label (WCAG 2.5.3)", () => {
    const html = renderToStaticMarkup(<ConnectionsList />);
    expect(html).not.toMatch(/<a [^>]*aria-label=/);
  });
});
