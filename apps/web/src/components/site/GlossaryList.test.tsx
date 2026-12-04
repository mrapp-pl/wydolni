import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@wydolni/core/glossary";
import { GlossaryList, groupByLetter, openAllForPrint, type GlossaryListLabels } from "./GlossaryList";

describe("groupByLetter", () => {
  it("keeps every term exactly once and orders letters in Polish collation", () => {
    const groups = groupByLetter(GLOSSARY);
    expect(groups.flatMap((g) => g.items)).toHaveLength(GLOSSARY.length);
    const letters = groups.map((g) => g.letter).filter((l) => l !== "0–9");
    expect(letters).toEqual([...letters].sort(new Intl.Collator("pl").compare));
  });
  it("puts digits first under 0–9", () => {
    const g = groupByLetter([{ term: "5 km" }, { term: "Ćwiczenia" }, { term: "Cooper" }] as never);
    expect(g.map((x) => x.letter)).toEqual(["0–9", "C", "Ć"]);
  });
});

const labels: GlossaryListLabels = {
  filter: "Filter",
  empty: "Nothing found",
  jump: "Jump to letter",
  open: "Open",
  openTerm: "term page",
  alsoKnownAs: "Also:",
  count: { one: "{count} term", few: "{count} terms", many: "{count} terms", other: "{count} terms" },
};

describe("GlossaryList disclosures", () => {
  const terms = [
    { term: "Cooper", definition: "d", href: "/a", linkLabel: "a" },
    { term: "Taper", definition: "d", href: "/b", linkLabel: "b" },
  ];
  it("renders one disclosure per letter with only the first open", () => {
    const html = renderToStaticMarkup(<GlossaryList terms={terms} labels={labels} />);
    const details = html.match(/<details[^>]*>/g) ?? [];
    expect(details).toHaveLength(2);
    expect(details[0]).toContain(" open");
    expect(details[1]).not.toContain(" open");
  });
  it("keeps every term in the HTML even inside a closed group", () => {
    const html = renderToStaticMarkup(<GlossaryList terms={terms} labels={labels} />);
    expect(html).toContain("Cooper");
    expect(html).toContain("Taper");
  });
});

describe("openAllForPrint", () => {
  it("opens closed groups and restores only those it opened", () => {
    const groups = [{ open: true }, { open: false }, { open: false }];
    const restore = openAllForPrint(groups);
    expect(groups.map((g) => g.open)).toEqual([true, true, true]);
    restore();
    expect(groups.map((g) => g.open)).toEqual([true, false, false]);
  });
  it("marks every rendered group so the print hook can find it", () => {
    const html = renderToStaticMarkup(<GlossaryList terms={[{ term: "Cooper", definition: "d", href: "/a", linkLabel: "a" }, { term: "Taper", definition: "d", href: "/b", linkLabel: "b" }]} labels={labels} />);
    expect(html.match(/<details[^>]*data-glossary-group/g)).toHaveLength(2);
  });
});
