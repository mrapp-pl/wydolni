import { describe, expect, it } from "vitest";
import { fnv1a, makeFingerprint, shingleHashes, similarity, words } from "./fingerprint";

const SOURCE = "Maraton w Warszawie odbędzie się we wrześniu i zbierze kilka tysięcy biegaczy z całego kraju";

describe("words i fnv1a", () => {
  it("normalizuje wielkość liter i interpunkcję, zostawia cyfry", () => {
    expect(words("„Wynik”: 3:05:12, PB!")).toEqual(["wynik", "3", "05", "12", "pb"]);
  });
  it("fnv1a jest deterministyczny (wartości wzorcowe)", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
  });
});

describe("makeFingerprint", () => {
  it("daje posortowane, unikalne skróty i nie zawiera tekstu źródła", () => {
    const fp = makeFingerprint("https://x.pl", "a b c d e f a b c d e f", "2026-11-29", 3);
    expect([...fp.hashes]).toEqual([...new Set(fp.hashes)].sort((a, b) => a - b));
    expect(JSON.stringify(fp)).not.toContain("Maraton");
  });
  it("krótszy tekst niż n-gram daje pustą listę", () => {
    expect(shingleHashes("a b", 5)).toEqual([]);
  });
});

describe("similarity", () => {
  const fp = makeFingerprint("https://x.pl", SOURCE, "2026-11-29");
  it("dosłowne przepisanie = containment 1 i najdłuższy ciąg = liczba słów", () => {
    const s = similarity(SOURCE, fp);
    expect(s.containment).toBe(1);
    expect(s.longestRunWords).toBe(words(SOURCE).length);
  });
  it("własny tekst = brak podobieństwa", () => {
    const s = similarity("Zupełnie inny akapit o treningu interwałowym i regeneracji po biegu", fp);
    expect(s.containment).toBe(0);
    expect(s.longestRunWords).toBe(0);
  });
  it("zbyt krótki szkic = same zera", () => {
    expect(similarity("raz dwa", fp)).toEqual({ containment: 0, longestRunWords: 0, shingles: 0 });
  });
});
