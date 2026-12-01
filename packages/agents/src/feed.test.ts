import { describe, expect, it } from "vitest";
import { parseFeed } from "./feed";

describe("parseFeed — przypadki brzegowe", () => {
  it("nieznany dokument lub pusty tekst → pusta lista", () => {
    expect(parseFeed("")).toEqual([]);
    expect(parseFeed("<html><body>nie kanał</body></html>")).toEqual([]);
  });

  it("RSS z jedną pozycją (nie tablicą) i bez daty", () => {
    const xml = `<rss><channel><item><title>A</title><link>https://a.example.org/1</link></item></channel></rss>`;
    expect(parseFeed(xml)).toEqual([{ title: "A", url: "https://a.example.org/1", published: null, text: "" }]);
  });

  it("RSS: CDATA w tytule, dc:date jako zapasowa data, content:encoded w tekście", () => {
    const xml = `<rss><channel><item><title><![CDATA[Bieg & rekord]]></title><link>https://a.example.org/2</link>
      <dc:date>2026-11-03T08:00:00Z</dc:date><content:encoded><![CDATA[<p>Treść</p>]]></content:encoded></item></channel></rss>`;
    const [item] = parseFeed(xml);
    expect(item).toMatchObject({ title: "Bieg & rekord", published: "2026-11-03" });
    expect(item!.text).toContain("Treść");
  });

  it("niepoprawna data → null, a nie wyjątek", () => {
    const xml = `<rss><channel><item><title>A</title><link>https://a.example.org/3</link><pubDate>jutro</pubDate></item></channel></rss>`;
    expect(parseFeed(xml)[0]!.published).toBeNull();
  });

  it("Atom: bierze link alternate (albo bez rel), a gdy go brak — pierwszy", () => {
    const withAlt = `<feed><entry><title>T</title><link rel="self" href="https://a.example.org/self"/><link href="https://a.example.org/alt"/></entry></feed>`;
    expect(parseFeed(withAlt)[0]!.url).toBe("https://a.example.org/alt");
    const onlySelf = `<feed><entry><title>T</title><link rel="self" href="https://a.example.org/self"/></entry></feed>`;
    expect(parseFeed(onlySelf)[0]!.url).toBe("https://a.example.org/self");
  });

  it("Atom: published ma pierwszeństwo przed updated; wiele wpisów zachowuje kolejność", () => {
    const xml = `<feed><entry><title>1</title><published>2026-11-01T10:00:00Z</published><updated>2026-11-05T10:00:00Z</updated></entry>
      <entry><title>2</title><updated>2026-11-02T10:00:00Z</updated></entry></feed>`;
    const items = parseFeed(xml);
    expect(items.map((i) => i.title)).toEqual(["1", "2"]);
    expect(items.map((i) => i.published)).toEqual(["2026-11-01", "2026-11-02"]);
  });

  it("data tuż po północy UTC liczy się w strefie Europe/Warsaw", () => {
    const xml = `<rss><channel><item><title>A</title><link>https://a.example.org/4</link><pubDate>Sat, 31 Oct 2026 23:30:00 GMT</pubDate></item></channel></rss>`;
    expect(parseFeed(xml)[0]!.published).toBe("2026-11-01");
  });
});
