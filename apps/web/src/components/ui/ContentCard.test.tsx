import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardGrid, CardGridItem } from "./CardGrid";
import { CategoryChips } from "./CategoryChips";
import { ContentCard } from "./ContentCard";

describe("ContentCard", () => {
  it("renders exactly one stretched link with title, description and meta", () => {
    const html = renderToStaticMarkup(
      <ContentCard href="/poradniki/x" title="Jak zacząć" description="Krótko o starcie" meta="5 min" />,
    );
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/poradniki/x"');
    expect(html).toContain("after:inset-0");
    expect(html).toContain("Krótko o\u00a0starcie");
    expect(html).toContain("5 min");
  });

  it("keeps one-letter words and number–unit pairs together in the description", () => {
    const html = renderToStaticMarkup(<ContentCard href="/a" title="A" description="Plan w tygodniu do 30 minut" />);
    expect(html).toContain("Plan w\u00a0tygodniu do 30\u00a0minut");
  });

  it("thumb variant falls back to the title's initial and hides it from assistive tech", () => {
    const html = renderToStaticMarkup(<ContentCard href="/a" title="łatwy bieg" variant="thumb" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(">Ł<");
    expect(html).not.toContain("<img");
  });

  it("thumb variant uses a decorative image with empty alt when given a source", () => {
    const html = renderToStaticMarkup(<ContentCard href="/a" title="A" variant="thumb" imageSrc="/i.png" />);
    expect(html).toContain('alt=""');
  });

  it("row variant drops the description to stay compact", () => {
    const html = renderToStaticMarkup(<ContentCard href="/a" title="A" description="opis" variant="row" />);
    expect(html).not.toContain("opis");
    expect(html).toContain("min-h-11");
  });
});

describe("CardGrid", () => {
  it("uses 1/2/3 columns and list semantics", () => {
    const html = renderToStaticMarkup(
      <CardGrid aria-label="Poradniki">
        <CardGridItem>x</CardGridItem>
      </CardGrid>,
    );
    expect(html).toContain("grid-cols-1");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("wide:grid-cols-3");
    expect(html).toContain("<li");
  });
});

describe("CategoryChips", () => {
  it("renders plain anchors that work without JS, with counts", () => {
    const html = renderToStaticMarkup(
      <CategoryChips label="Kategorie" chips={[{ id: "start", label: "Start", count: 4 }, { id: "zawody", label: "Zawody" }]} />,
    );
    expect(html).toContain('href="#start"');
    expect(html).toContain('href="#zawody"');
    expect(html).toContain("(4)");
    expect(html).toContain('aria-label="Kategorie"');
    expect(html).toContain("pointer-coarse:min-h-11");
  });

  it("compactOnPhone stacks the icon above the title and hides the description only below sm", () => {
    const html = renderToStaticMarkup(<ContentCard href="/a" title="A" description="opis" compactOnPhone />);
    expect(html).toContain("flex-col sm:flex-row");
    expect(html).toContain("hidden sm:block");
    expect(html).toContain("opis");
  });
});
