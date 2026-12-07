import { describe, expect, it } from "vitest";
import { buildChangelogRss, hasUnseenChangelog, changelogUpdatedAt, ideaUrl, sortChangelog, splitChangelog, userDrivenChanges, validateChangelog, type ChangelogEntry } from "./changelog";
import { CHANGELOG } from "./changelog.data";

const entry = (over: Partial<ChangelogEntry> = {}): ChangelogEntry => ({
  id: "wpis-1",
  date: "2026-11-30",
  title: "Tytuł",
  summary: "Skutek.",
  points: ["Punkt"],
  fromUsers: false,
  ...over,
});

describe("validateChangelog", () => {
  it("dane wysyłane na stronę są poprawne", () => {
    expect(validateChangelog(CHANGELOG)).toEqual([]);
  });

  it("wykrywa duplikat id, zły slug i nieistniejącą datę", () => {
    const errors = validateChangelog([entry(), entry(), entry({ id: "Zły Id" }), entry({ id: "a", date: "2026-02-30" })]);
    expect(errors.some((e) => e.includes("duplikat"))).toBe(true);
    expect(errors.some((e) => e.includes("slugiem"))).toBe(true);
    expect(errors.some((e) => e.includes("nie jest dniem"))).toBe(true);
  });

  it("wykrywa puste teksty", () => {
    expect(validateChangelog([entry({ title: " ", summary: "", points: [""] })])).toHaveLength(3);
  });

  it("podpis wymaga fromUsers i nie może być pusty", () => {
    expect(validateChangelog([entry({ credit: "Anna" })])).toHaveLength(1);
    expect(validateChangelog([entry({ fromUsers: true, credit: "Anna" })])).toEqual([]);
    expect(validateChangelog([entry({ fromUsers: true, credit: " " })])).toHaveLength(1);
  });

  it("pusta lista jest poprawna", () => {
    expect(validateChangelog([])).toEqual([]);
  });
});

describe("sortChangelog", () => {
  it("od najnowszych, przy tej samej dacie kolejność z pliku, bez mutacji", () => {
    const input = [entry({ id: "a", date: "2026-11-01" }), entry({ id: "b", date: "2026-12-01" }), entry({ id: "c", date: "2026-12-01" })];
    expect(sortChangelog(input).map((e) => e.id)).toEqual(["b", "c", "a"]);
    expect(input.map((e) => e.id)).toEqual(["a", "b", "c"]);
  });
});

describe("changelogUpdatedAt", () => {
  it("data najnowszego wpisu albo null", () => {
    expect(changelogUpdatedAt([entry({ date: "2026-11-01" }), entry({ id: "b", date: "2026-12-01" })])).toBe("2026-12-01");
    expect(changelogUpdatedAt([])).toBeNull();
  });
});

describe("buildChangelogRss", () => {
  const opts = { baseUrl: "https://www.wydolni.pl", title: "T & T", description: "Opis" };

  it("zawiera wpisy od najnowszego, stały guid i ucieka znaki XML", () => {
    const xml = buildChangelogRss(
      [entry({ id: "a", date: "2026-11-01", title: "Stary" }), entry({ id: "b", date: "2026-11-30", title: "A <b> & \"c\"" })],
      opts,
    );
    expect(xml.indexOf("A &lt;b&gt; &amp; &quot;c&quot;")).toBeLessThan(xml.indexOf("Stary"));
    expect(xml).toContain('<guid isPermaLink="false">b</guid>');
    expect(xml).toContain("<title>T &amp; T</title>");
    expect(xml).toContain("<pubDate>Mon, 30 Nov 2026 00:00:00 GMT</pubDate>");
    expect(xml).toContain('href="https://www.wydolni.pl/zmiany/rss.xml"');
  });

  it("obcina do limitu i działa dla pustej listy", () => {
    const many = Array.from({ length: 5 }, (_, i) => entry({ id: `w-${i}`, date: `2026-11-0${i + 1}` }));
    expect(buildChangelogRss(many, { ...opts, limit: 2 }).match(/<item>/g)).toHaveLength(2);
    expect(buildChangelogRss([], opts)).not.toContain("<item>");
  });
});

describe("userDrivenChanges", () => {
  it("zwraca tylko wpisy od użytkowników, od najnowszych, do limitu", () => {
    const list = [
      entry({ id: "a", date: "2026-11-01", fromUsers: true }),
      entry({ id: "b", date: "2026-11-20", fromUsers: false }),
      entry({ id: "c", date: "2026-11-25", fromUsers: true }),
      entry({ id: "d", date: "2026-11-10", fromUsers: true }),
    ];
    expect(userDrivenChanges(list).map((e) => e.id)).toEqual(["c", "d", "a"]);
    expect(userDrivenChanges(list, 2).map((e) => e.id)).toEqual(["c", "d"]);
    expect(userDrivenChanges(list, 0)).toEqual([]);
    expect(list).toHaveLength(4);
  });
});

describe("idea (zgłoszenie pomysłu)", () => {
  it("wymaga dodatniej liczby całkowitej i fromUsers", () => {
    expect(validateChangelog([entry({ fromUsers: true, idea: 12 })])).toEqual([]);
    expect(validateChangelog([entry({ fromUsers: true, idea: 0 })])).toHaveLength(1);
    expect(validateChangelog([entry({ fromUsers: true, idea: 1.5 })])).toHaveLength(1);
    expect(validateChangelog([entry({ idea: 12 })])).toHaveLength(1);
  });

  it("wykrywa to samo zgłoszenie w dwóch wpisach", () => {
    const errors = validateChangelog([entry({ fromUsers: true, idea: 5 }), entry({ id: "wpis-2", fromUsers: true, idea: 5 })]);
    expect(errors).toEqual(["zgłoszenie #5 użyte w kilku wpisach"]);
  });

  it("buduje link tylko dla wpisu z idea i dodaje go do RSS", () => {
    expect(ideaUrl(entry())).toBeNull();
    expect(ideaUrl(entry({ idea: 871 }))).toBe("https://github.com/mrapp-pl/wydolni/issues/871");
    const xml = buildChangelogRss([entry({ fromUsers: true, idea: 871 })], { baseUrl: "https://x.pl", title: "T", description: "O", ideaLabel: "Z pomysłu" });
    expect(xml).toContain("Z pomysłu: https://github.com/mrapp-pl/wydolni/issues/871");
    expect(buildChangelogRss([entry()], { baseUrl: "https://x.pl", title: "T", description: "O" })).not.toContain("issues/");
  });
});

describe("splitChangelog", () => {
  const mk = (id: string, date: string): ChangelogEntry => ({ id, date, title: id, summary: "s", points: [], fromUsers: false });
  it("keeps the latest N and groups the rest by month without losing entries", () => {
    const input = [mk("a", "2026-10-02"), mk("b", "2026-12-01"), mk("c", "2026-10-20"), mk("d", "2026-11-05"), mk("e", "2026-12-03")];
    const r = splitChangelog(input, 2);
    expect(r.latest.map((e) => e.id)).toEqual(["e", "b"]);
    expect(r.older.map((g) => [g.month, g.entries.map((e) => e.id)])).toEqual([
      ["2026-11", ["d"]],
      ["2026-10", ["c", "a"]],
    ]);
  });
  it("has no older groups when there are few entries", () => {
    expect(splitChangelog([mk("a", "2026-12-01")], 10).older).toEqual([]);
  });
});

describe("hasUnseenChangelog", () => {
  it("is true when the newest entry is newer than the last visit", () => {
    expect(hasUnseenChangelog("2026-12-05", "2026-12-01")).toBe(true);
  });
  it("is false on the same day or when the visit is newer", () => {
    expect(hasUnseenChangelog("2026-12-05", "2026-12-05")).toBe(false);
    expect(hasUnseenChangelog("2026-12-05", "2026-12-07")).toBe(false);
  });
  it("is true without a stored visit, false without entries or with a bad date", () => {
    expect(hasUnseenChangelog("2026-12-05", null)).toBe(true);
    expect(hasUnseenChangelog("2026-12-05", "garbage")).toBe(true);
    expect(hasUnseenChangelog(null, null)).toBe(false);
    expect(hasUnseenChangelog("nope", "2026-12-01")).toBe(false);
  });
});
