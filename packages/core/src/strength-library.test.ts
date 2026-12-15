import { describe, expect, it } from "vitest";
import { findLibraryEntry, groupPickOptions, parseExerciseList, pickerOptions, suggestFromLibrary, togglePick, type LibraryEntry } from "./strength-library";

describe("parseExerciseList", () => {
  it("reads spreadsheet rows: name, link and group in any column order", () => {
    const rows = parseExerciseList("Ćwiczenie\tLink\tGrupa\nSL RDL\thttps://youtu.be/abc\tTył uda\nhttps://youtu.be/def\tCouch Stretch\tPrzód biodra\n");
    expect(rows).toEqual([
      { name: "SL RDL", videoUrl: "https://youtu.be/abc", group: "Tył uda", catalogKey: "single-leg-rdl" },
      { name: "Couch Stretch", videoUrl: "https://youtu.be/def", group: "Przód biodra", catalogKey: "couch-stretch" },
    ]);
  });

  it("reads plain lines with the link after the name and group headings", () => {
    const rows = parseExerciseList("[Łydka]\nSL Calf Raise - https://youtu.be/x\nPogo Jumps https://youtu.be/y\n\nRdzeń:\nDead Bug\nMoje własne ćwiczenie: https://example.com/v");
    expect(rows.map((r) => [r.name, r.videoUrl, r.group])).toEqual([
      ["SL Calf Raise", "https://youtu.be/x", "Łydka"],
      ["Pogo Jumps", "https://youtu.be/y", "Łydka"],
      ["Dead Bug", "", "Rdzeń"],
      ["Moje własne ćwiczenie", "https://example.com/v", "Rdzeń"],
    ]);
    expect(rows[3]?.catalogKey).toBeNull();
  });

  it("drops unsafe links, comments and empty lines; a repeated name keeps the last line", () => {
    const rows = parseExerciseList("# lista\nPlank\tjavascript:alert(1)\n\nplank\thttps://youtu.be/p\n");
    expect(rows).toEqual([{ name: "plank", videoUrl: "https://youtu.be/p", group: "", catalogKey: "plank" }]);
  });

  it("returns nothing for empty text", () => {
    expect(parseExerciseList("  \n\n")).toEqual([]);
  });
});

describe("findLibraryEntry and suggestFromLibrary", () => {
  const entries = parseExerciseList("SL RDL\thttps://youtu.be/a\nRozciąganie łydki przy ścianie\thttps://youtu.be/b\nMój skip\thttps://youtu.be/c");

  it("finds by name or by the same catalog exercise", () => {
    expect(findLibraryEntry(entries, "sl rdl")?.videoUrl).toBe("https://youtu.be/a");
    expect(findLibraryEntry(entries, "Rumuński martwy ciąg na jednej nodze")?.videoUrl).toBe("https://youtu.be/a");
    expect(findLibraryEntry(entries, "Mój skip")?.videoUrl).toBe("https://youtu.be/c");
    expect(findLibraryEntry(entries, "Przysiad")).toBeNull();
    expect(findLibraryEntry(entries, " ")).toBeNull();
  });

  it("suggests by words, tolerating Polish endings", () => {
    expect(suggestFromLibrary("łydka", entries).map((e) => e.name)).toEqual(["Rozciąganie łydki przy ścianie"]);
    expect(suggestFromLibrary("mój", entries).map((e) => e.name)).toEqual(["Mój skip"]);
    expect(suggestFromLibrary("", entries)).toEqual([]);
  });
});

describe("pickerOptions", () => {
  const library: LibraryEntry[] = parseExerciseList("SL RDL\thttps://youtu.be/a\tTył uda\nNordic Curl\thttps://youtu.be/b\tTył uda\nPogo Jumps\t\tŁydka\nMoje ćwiczenie")
    .map((e, i) => ({ ...e, id: `e${i}` }));

  it("offers the whole library and no catalog without a query", () => {
    const { library: own, catalog } = pickerOptions("", library);
    expect(own.map((o) => o.name)).toEqual(["SL RDL", "Nordic Curl", "Pogo Jumps", "Moje ćwiczenie"]);
    expect(own[0]).toMatchObject({ id: "lib:e0", source: "library", videoUrl: "https://youtu.be/a", detail: "Tył uda" });
    expect(catalog).toEqual([]);
  });

  it("searches both and leaves out catalog exercises the library already has", () => {
    const { library: own, catalog } = pickerOptions("rdl", library);
    expect(own.map((o) => o.name)).toEqual(["SL RDL"]);
    expect(catalog.length).toBeGreaterThan(0);
    expect(catalog.every((o) => o.source === "catalog" && o.id === `cat:${o.catalogKey}`)).toBe(true);
    expect(catalog.some((o) => o.catalogKey === own[0]?.catalogKey)).toBe(false);
  });

  it("gives a catalog exercise the library video when the library has it under another name", () => {
    const lib: LibraryEntry[] = [{ id: "x", name: "Plank przedramiona", videoUrl: "https://youtu.be/p", group: "", catalogKey: "plank" }];
    const withLib = pickerOptions("deska", lib);
    expect(withLib.library).toEqual([]);
    expect(withLib.catalog.find((o) => o.catalogKey === "plank")?.videoUrl).toBe("https://youtu.be/p");
  });

  it("groups by library group in first-seen order and keeps tick order", () => {
    const { library: own } = pickerOptions("", library);
    expect(groupPickOptions(own, "Bez grupy").map((g) => [g.group, g.options.length])).toEqual([["Tył uda", 2], ["Łydka", 1], ["Bez grupy", 1]]);
    let picked = togglePick([], own[1]!, true);
    picked = togglePick(picked, own[0]!, true);
    picked = togglePick(picked, own[1]!, true);
    expect(picked.map((p) => p.name)).toEqual(["Nordic Curl", "SL RDL"]);
    expect(togglePick(picked, own[1]!, false).map((p) => p.name)).toEqual(["SL RDL"]);
  });
});
