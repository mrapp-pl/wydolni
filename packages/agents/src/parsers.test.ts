import { describe, expect, it } from "vitest";
import { parsePost, serializePost } from "./content";
import { formatPolishDate, isIsoDate, warsawDate } from "./date";
import { parseFeed } from "./feed";
import { fnv1a, makeFingerprint, similarity } from "./fingerprint";
import { GOOD_DRAFT, SOURCE_TEXT } from "./fixtures";
import { hasTdmMetaReservation, htmlToText } from "./html";
import { extractLinks, isListSection, normalizeUrl, splitSections } from "./markdown";
import { isPathAllowed, parseRobots, robotsVerdict } from "./robots";
import { AI_AGENT_TOKENS } from "./rules";
import { previousWeek } from "./scout";

describe("content", () => {
  it("parsuje i serializuje bez utraty pól", () => {
    const parsed = parsePost(GOOD_DRAFT);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.post.frontmatter.sources).toHaveLength(3);
    expect(parsed.post.frontmatter.date).toBe("2026-11-02");
    const again = parsePost(serializePost(parsed.post));
    expect(again.ok && again.post.frontmatter).toEqual(parsed.post.frontmatter);
    expect(again.ok && again.post.body.trim()).toBe(parsed.post.body.trim());
  });
  it("błędny YAML → czytelny błąd", () => {
    const res = parsePost("---\ntitle: [\n---\ntekst");
    expect(res.ok).toBe(false);
  });
});

describe("date", () => {
  it("data dnia w Warszawie, nie UTC", () => {
    expect(warsawDate(new Date("2026-11-01T23:30:00Z"))).toBe("2026-11-02");
    expect(warsawDate(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    expect(warsawDate(new Date("2026-07-01T22:01:00Z"))).toBe("2026-07-02");
  });
  it("walidacja i format", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-11-02")).toBe(true);
    expect(formatPolishDate("2026-11-02")).toBe("2 listopada 2026");
  });
  it("poprzedni tydzień pon–niedz.", () => {
    expect(previousWeek("2026-11-02")).toEqual({ since: "2026-10-26", until: "2026-11-01" });
    expect(previousWeek("2026-11-08")).toEqual({ since: "2026-10-26", until: "2026-11-01" });
  });
});

describe("markdown", () => {
  it("sekcje, linki i lista", () => {
    const sections = splitSections("Wstęp\n\n## A\ntekst [x](https://a.example.org)\n\n## B\n- p1 [y](https://b.example.org)\n");
    expect(sections.map((s) => s.heading)).toEqual(["", "A", "B"]);
    expect(isListSection(sections[2]!.lines)).toBe(true);
    expect(extractLinks("[t](https://x.org/a) i <https://y.org>").map((l) => l.url)).toEqual([
      "https://x.org/a",
      "https://y.org",
    ]);
  });
  it("normalizacja adresów", () => {
    expect(normalizeUrl("https://www.Bieganie.pl/a/?utm_source=x#c")).toBe(normalizeUrl("https://bieganie.pl/a"));
  });
});

describe("fingerprint", () => {
  it("FNV-1a deterministyczny", () => {
    expect(fnv1a("abc")).toBe(fnv1a("abc"));
    expect(fnv1a("abc")).not.toBe(fnv1a("abd"));
  });
  it("przechowuje tylko liczby, wykrywa przepisany tekst", () => {
    const fp = makeFingerprint("https://x.org", SOURCE_TEXT, "2026-11-02");
    expect(fp.hashes.every((h) => Number.isInteger(h))).toBe(true);
    expect(JSON.stringify(fp)).not.toContain("Gdańska");
    expect(similarity(SOURCE_TEXT, fp).containment).toBe(1);
    expect(similarity("Biegaczka z Trójmiasta wygrała dyszkę i pobiła rekord trasy.", fp).containment).toBe(0);
  });
});

describe("robots.txt", () => {
  const robots = `User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\nDisallow: /*?s=\n\nUser-agent: ClaudeBot\nUser-agent: GPTBot\nDisallow: /\n`;
  it("najdłuższe dopasowanie i wzorce", () => {
    const groups = parseRobots(robots);
    expect(groups).toHaveLength(2);
    const star = groups[0]!.rules;
    expect(isPathAllowed(star, "/wp-admin/admin-ajax.php")).toBe(true);
    expect(isPathAllowed(star, "/wp-admin/x")).toBe(false);
    expect(isPathAllowed(star, "/?s=bieg")).toBe(false);
    expect(isPathAllowed(star, "/feed/")).toBe(true);
  });
  it("blokada botów AI = zastrzeżenie TDM", () => {
    expect(robotsVerdict(robots, "/feed/", "WydolniBot", AI_AGENT_TOKENS).allowed).toBe(false);
    expect(robotsVerdict("User-agent: *\nDisallow: /wp-admin/\n", "/feed/", "WydolniBot", AI_AGENT_TOKENS).allowed).toBe(true);
    expect(robotsVerdict("User-agent: Googlebot\nAllow: /\nUser-agent: *\nDisallow: /\n", "/", "WydolniBot", []).allowed).toBe(false);
  });
});

describe("feed i html", () => {
  it("RSS 2.0 z CDATA i encjami", () => {
    const xml = `<?xml version="1.0"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
      <item><title>Rekord &amp; zwycięstwo</title><link>https://a.example.org/1</link><pubDate>Sun, 01 Nov 2026 22:30:00 GMT</pubDate>
      <description><![CDATA[<p>Opis <b>pogrubiony</b></p>]]></description></item></channel></rss>`;
    const [item] = parseFeed(xml);
    expect(item).toMatchObject({ title: "Rekord & zwycięstwo", url: "https://a.example.org/1", published: "2026-11-01" });
    expect(item!.text).toContain("Opis pogrubiony");
  });
  it("Atom", () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>T</title><link rel="alternate" href="https://a.example.org/2"/><updated>2026-10-30T10:00:00Z</updated><summary>S</summary></entry></feed>`;
    expect(parseFeed(xml)[0]).toMatchObject({ url: "https://a.example.org/2", published: "2026-10-30" });
  });
  it("htmlToText bierze artykuł i pomija skrypty", () => {
    const html = `<nav>menu</nav><article><h1>Tytuł</h1><script>x()</script><p>Akapit&nbsp;jeden</p></article><footer>stopka</footer>`;
    expect(htmlToText(html)).toBe("Tytuł\nAkapit jeden");
    expect(hasTdmMetaReservation('<meta name="tdm-reservation" content="1">')).toBe(true);
  });
});
