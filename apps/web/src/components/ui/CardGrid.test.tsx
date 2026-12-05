import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardGrid, CardGridItem } from "./CardGrid";

describe("CardGridItem", () => {
  it("spans two columns only when asked, so an odd last card leaves no empty cell", () => {
    const html = renderToStaticMarkup(
      <CardGrid>
        <CardGridItem>a</CardGridItem>
        <CardGridItem fillRow>b</CardGridItem>
      </CardGrid>,
    );
    const items = html.match(/<li[^>]*>/g) ?? [];
    expect(items[0]).not.toContain("col-span-2");
    expect(items[1]).toContain("col-span-2");
  });
});
