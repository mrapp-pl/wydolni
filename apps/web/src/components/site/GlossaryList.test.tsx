import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@wydolni/core/glossary";
import { groupByLetter } from "./GlossaryList";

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
