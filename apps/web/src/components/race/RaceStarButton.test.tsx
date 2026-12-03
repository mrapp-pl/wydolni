import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SHORTLIST_MAX } from "@wydolni/core/race-shortlist";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";

const state = vi.hoisted(() => ({ ids: [] as string[] }));
vi.mock("@/lib/race-shortlist-store", () => ({ useMyRaces: () => ({ ids: state.ids, toggle: () => {} }) }));

import { RaceStarButton } from "./RaceStarButton";

const messages = pickMessages(["starty.shortlist"]);
const render = (ids: string[]) => {
  state.ids = ids;
  return renderToStaticMarkup(<RaceStarButton id="a" name="Bieg Testowy" messages={messages} />);
};
const name = (html: string) => /aria-label="([^"]*)"/.exec(html)?.[1];

describe("RaceStarButton", () => {
  it("keeps the same accessible name when pressed and unpressed", () => {
    const off = render([]);
    const on = render(["a"]);
    expect(off).toContain('aria-pressed="false"');
    expect(on).toContain('aria-pressed="true"');
    expect(name(off)).toBe(name(on));
  });
  it("accessible name starts with the visible text (WCAG 2.5.3)", () => {
    const html = render([]);
    expect(name(html)!.startsWith("Moje starty")).toBe(true);
    expect(html).toContain("Moje starty</button>");
  });
  it("links the 'list is full' message to the disabled button", () => {
    const html = render(Array.from({ length: SHORTLIST_MAX }, (_, i) => `x${i}`));
    const describedBy = /aria-describedby="([^"]*)"/.exec(html)?.[1];
    expect(html).toContain("disabled");
    expect(describedBy).toBeTruthy();
    expect(html).toContain(`id="${describedBy}"`);
    expect(render([])).not.toContain("aria-describedby");
  });
});
