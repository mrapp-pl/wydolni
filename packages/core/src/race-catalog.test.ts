import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { todayLocal } from "./calendar";
import { relatedRaces, similarRaces, SIMILAR_RACES_MAX, daysUntilRace, groupRacesByMonth, isRaceIndexable, newYearRaces, newYearWindow, racesBetween, raceSeasonRaces, raceSeasonWindow, RACE_SEASONS, isStaleRace, staleUpcomingRaceIds, raceById, raceDistanceLabel, raceEventJsonLd, parseCatalogRace, upcomingRaces, filterRaceIds, validateRaceCatalog, type CatalogRace } from "./race-catalog";

const valid = {
  id: "polmaraton-przyklad-2027",
  name: "Półmaraton Przykładowy",
  city: "Przykładowo",
  date: "2027-04-18",
  distancesKm: [21.0975, 10],
  sourceUrl: "https://example.org/polmaraton",
  checkedAt: "2026-11-30",
};

const race = (over: Partial<CatalogRace> = {}): CatalogRace => ({ ...valid, ...over });

describe("parseCatalogRace", () => {
  it("przyjmuje poprawny wpis", () => {
    const r = parseCatalogRace(valid);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.race.distancesKm).toEqual([21.0975, 10]);
  });

  it("registrationOpens: opcjonalne, sprawdzane (data przed startem, godzina HH:MM)", () => {
    const ok = parseCatalogRace({ ...valid, registrationOpens: { date: "2026-12-01", time: "12:00" } });
    expect(ok.ok && ok.race.registrationOpens).toEqual({ date: "2026-12-01", time: "12:00" });
    const dateOnly = parseCatalogRace({ ...valid, registrationOpens: { date: "2026-12-01" } });
    expect(dateOnly.ok && dateOnly.race.registrationOpens).toEqual({ date: "2026-12-01" });
    for (const bad of [{ date: "2027-04-18" }, { date: "2026-13-01" }, { date: "2026-12-01", time: "25:00" }, "jutro", []]) {
      expect(parseCatalogRace({ ...valid, registrationOpens: bad }).ok).toBe(false);
    }
  });

  it("pola trasy: opcjonalne i sprawdzane", () => {
    const plain = parseCatalogRace(valid);
    expect(plain.ok && "timeLimitMinutes" in plain.race).toBe(false);
    const ok = parseCatalogRace({ ...valid, timeLimitMinutes: 180, surface: "trail", profile: "hilly", courseNote: "  Dwie pętle po lesie.  " });
    expect(ok.ok && ok.race).toMatchObject({ timeLimitMinutes: 180, surface: "trail", profile: "hilly", courseNote: "Dwie pętle po lesie." });
    const bad: Record<string, unknown>[] = [
      { timeLimitMinutes: 0 },
      { timeLimitMinutes: 90.5 },
      { timeLimitMinutes: "180" },
      { surface: "sand" },
      { profile: "steep" },
      { courseNote: "" },
      { courseNote: "x".repeat(281) },
      { courseNote: "Więcej na https://przyklad.example/trasa" },
      { courseNote: "Zobacz www.trasa.pl" },
      { courseNote: "Pytania: jan@przyklad.pl" },
      { courseNote: "Dzwoń 600 700 800" },
    ];
    for (const extra of bad) expect(parseCatalogRace({ ...valid, ...extra }).ok, JSON.stringify(extra)).toBe(false);
  });

  it.each([
    [null, "obiektem"],
    [[], "obiektem"],
    [{ ...valid, id: "Zły Id" }, "id"],
    [{ ...valid, name: " " }, "name"],
    [{ ...valid, date: "2027-02-30" }, "date"],
    [{ ...valid, checkedAt: "wczoraj" }, "checkedAt"],
    [{ ...valid, checkedAt: "2027-05-01" }, "późniejsza"],
    [{ ...valid, sourceUrl: "http://example.org" }, "sourceUrl"],
    [{ ...valid, sourceUrl: "https://user:pw@example.org" }, "sourceUrl"],
    [{ ...valid, sourceUrl: "nie-adres" }, "sourceUrl"],
    [{ ...valid, distancesKm: [] }, "distancesKm"],
    [{ ...valid, distancesKm: [0] }, "distancesKm"],
    [{ ...valid, distancesKm: [10, 10] }, "duplikat"],
    [{ ...valid, distancesKm: ["10"] }, "distancesKm"],
    [{ ...valid, city: "Biuro: jan@example.com" }, "kontaktowych"],
    [{ ...valid, name: "Info 600 700 800" }, "kontaktowych"],
    [{ ...valid, name: "x".repeat(121) }, "za długie"],
  ])("odrzuca zły wpis (%#)", (input, fragment) => {
    const r = parseCatalogRace(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" | ")).toContain(fragment);
  });

  it("zbiera wiele błędów naraz", () => {
    const r = parseCatalogRace({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeGreaterThanOrEqual(6);
  });
});

describe("validateRaceCatalog", () => {
  it("pusty katalog jest poprawny", () => {
    expect(validateRaceCatalog([])).toEqual([]);
  });

  it("wykrywa duplikat id i niezgodną nazwę pliku", () => {
    const errors = validateRaceCatalog([
      { file: `${valid.id}.json`, data: valid },
      { file: "inny.json", data: valid },
    ]);
    expect(errors.some((e) => e.includes("duplikat"))).toBe(true);
    expect(errors.some((e) => e.includes("nazwa pliku"))).toBe(true);
  });

  it("prefiksuje błędy nazwą pliku", () => {
    expect(validateRaceCatalog([{ file: "x.json", data: { ...valid, date: "zle" } }])[0]).toMatch(/^x\.json: date/);
  });
});

describe("upcomingRaces", () => {
  it("pomija przeszłe, zostawia dzisiejsze i sortuje od najbliższego", () => {
    const list = [race({ id: "c", date: "2027-05-01", name: "B" }), race({ id: "a", date: "2026-11-29" }), race({ id: "d", date: "2027-05-01", name: "A" }), race({ id: "b", date: "2026-11-30" })];
    expect(upcomingRaces(list, "2026-11-30").map((r) => r.id)).toEqual(["b", "d", "c"]);
  });
});

describe("isStaleRace", () => {
  it("90 dni jeszcze świeże, 91 już nie; granica liczona w dniach kalendarzowych", () => {
    expect(isStaleRace(race({ checkedAt: "2026-11-30" }), "2027-02-28")).toBe(false);
    expect(isStaleRace(race({ checkedAt: "2026-11-30" }), "2027-03-01")).toBe(true);
    expect(isStaleRace(race({ checkedAt: "2026-11-30" }), "2026-12-31", 30)).toBe(true);
  });
});

describe("staleUpcomingRaceIds", () => {
  const upcoming = (checkedAt: string) => race({ id: "r", date: "2027-06-01", checkedAt });
  it("flags nothing at 89 and 90 days, flags the race at 91 days", () => {
    // checked 2026-11-30: +89 = 2027-02-27, +90 = 2027-02-28, +91 = 2027-03-01
    expect(staleUpcomingRaceIds([upcoming("2026-11-30")], "2027-02-27")).toEqual([]);
    expect(staleUpcomingRaceIds([upcoming("2026-11-30")], "2027-02-28")).toEqual([]);
    expect(staleUpcomingRaceIds([upcoming("2026-11-30")], "2027-03-01")).toEqual(["r"]);
  });
  it("ignores races that already took place", () => {
    expect(staleUpcomingRaceIds([race({ id: "old", date: "2027-01-10", checkedAt: "2026-11-30" })], "2027-05-01")).toEqual([]);
  });
});

describe("content/starty freshness", () => {
  it("no upcoming race in the catalogue has data older than 90 days (refresh checkedAt or remove the file)", () => {
    const dir = join(__dirname, "../../../content/starty");
    const races = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .flatMap((file) => {
        const parsed = parseCatalogRace(JSON.parse(readFileSync(join(dir, file), "utf8")) as unknown);
        return parsed.ok ? [parsed.race] : [];
      });
    expect(staleUpcomingRaceIds(races, todayLocal())).toEqual([]);
  });
});

describe("content/starty", () => {
  it("wszystkie pliki katalogu przechodzą walidację", () => {
    const dir = join(__dirname, "../../../content/starty");
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((file) => ({ file, data: JSON.parse(readFileSync(join(dir, file), "utf8")) as unknown }));
    expect(validateRaceCatalog(files)).toEqual([]);
  });
});

describe("raceDistanceLabel", () => {
  it("nazywa półmaraton i maraton, resztę podaje w km z przecinkiem", () => {
    expect(raceDistanceLabel(21.0975)).toBe("półmaraton");
    expect(raceDistanceLabel(42.195)).toBe("maraton");
    expect(raceDistanceLabel(10)).toBe("10 km");
    expect(raceDistanceLabel(7.5)).toBe("7,5 km");
  });
});

describe("raceById / isRaceIndexable / raceEventJsonLd", () => {
  const race: CatalogRace = {
    id: "polmaraton-przyklad-2027",
    name: "Półmaraton Przykładowy",
    city: "Przykładowo",
    date: "2027-04-18",
    distancesKm: [21.0975, 10],
    sourceUrl: "https://organizator.example/",
    checkedAt: "2026-11-30",
  };
  it("znajduje start po id albo zwraca null", () => {
    expect(raceById([race], race.id)).toBe(race);
    expect(raceById([race], "nie-ma")).toBeNull();
    expect(raceById([], race.id)).toBeNull();
  });
  it("indeksuje tylko przyszłe starty ze świeżymi danymi", () => {
    expect(isRaceIndexable(race, "2027-01-01")).toBe(true);
    expect(isRaceIndexable(race, "2027-02-27")).toBe(true); // 89 dni od sprawdzenia
    expect(isRaceIndexable(race, "2027-03-01")).toBe(false); // dane starsze niż 90 dni
    const fresh = { ...race, checkedAt: "2027-04-10" };
    expect(isRaceIndexable(fresh, "2027-04-18")).toBe(true); // w dniu startu
    expect(isRaceIndexable(fresh, "2027-04-19")).toBe(false); // po starcie
  });
  it("buduje Event z samych faktów katalogu", () => {
    const ld = raceEventJsonLd(race, "https://www.wydolni.pl/starty/polmaraton-przyklad-2027", "2027-02-01");
    if (!ld) throw new Error("expected JSON-LD");
    expect(ld).toMatchObject({ "@type": "SportsEvent", name: race.name, startDate: "2027-04-18", sameAs: race.sourceUrl });
    expect(JSON.stringify(ld)).not.toMatch(/offers|aggregateRating/);
    expect(String(ld.description)).toContain("półmaraton, 10 km");
  });
  it("pomija start po terminie i dane starsze niż 90 dni", () => {
    const url = "https://www.wydolni.pl/starty/polmaraton-przyklad-2027";
    expect(raceEventJsonLd({ ...race, checkedAt: "2027-04-10" }, url, "2027-04-19")).toBeNull();
    expect(raceEventJsonLd({ ...race, checkedAt: "2027-01-01" }, url, "2027-04-18")).toBeNull();
    expect(raceEventJsonLd({ ...race, checkedAt: "2027-04-10" }, url, "2027-04-18")).not.toBeNull();
  });
});

describe("daysUntilRace", () => {
  const race: CatalogRace = { id: "x", name: "X", city: "Y", date: "2027-03-01", distancesKm: [10], sourceUrl: "https://x.example/", checkedAt: "2027-01-01" };
  it("liczy dni kalendarzowe do startu", () => {
    expect(daysUntilRace(race, "2027-02-28")).toBe(1);
    expect(daysUntilRace(race, "2027-01-01")).toBe(59);
  });
  it("0 w dniu startu, ujemne po starcie", () => {
    expect(daysUntilRace(race, "2027-03-01")).toBe(0);
    expect(daysUntilRace(race, "2027-03-03")).toBe(-2);
  });
  it("nie gubi dnia na zmianie czasu (koniec marca)", () => {
    expect(daysUntilRace({ ...race, date: "2027-04-01" }, "2027-03-27")).toBe(5);
  });
});

describe("racesBetween / newYearWindow / newYearRaces", () => {
  const mk = (id: string, date: string, name = id, checkedAt = "2026-11-30") => ({
    id,
    name,
    city: "Warszawa",
    date,
    distancesKm: [5],
    sourceUrl: "https://example.org/x",
    checkedAt,
  });

  it("granice są włącznie, wynik posortowany po dacie, potem po nazwie", () => {
    const races = [mk("c", "2027-01-10"), mk("z", "2027-01-05", "Żółty"), mk("a", "2027-01-05", "Alfa"), mk("e", "2027-01-11"), mk("d", "2026-12-31"), mk("b", "2027-01-01")];
    expect(racesBetween(races, "2027-01-01", "2027-01-10").map((r) => r.id)).toEqual(["b", "a", "z", "c"]);
  });

  it("pusta lista i brak trafień dają []", () => {
    expect(racesBetween([], "2027-01-01", "2027-01-10")).toEqual([]);
    expect(racesBetween([mk("a", "2027-02-01")], "2027-01-01", "2027-01-10")).toEqual([]);
  });

  it("okno: do 10 stycznia bieżący rok, od 11 stycznia następny", () => {
    expect(newYearWindow("2026-12-01")).toEqual({ from: "2027-01-01", to: "2027-01-10", year: 2027 });
    expect(newYearWindow("2027-01-10")).toEqual({ from: "2027-01-01", to: "2027-01-10", year: 2027 });
    expect(newYearWindow("2027-01-11")).toEqual({ from: "2028-01-01", to: "2028-01-10", year: 2028 });
  });

  it("noworoczne starty pomijają dane sprawdzone ponad 90 dni temu", () => {
    const races = [mk("fresh", "2027-01-01"), mk("old", "2027-01-02", "Stary", "2026-08-01")];
    const r = newYearRaces(races, "2026-12-01");
    expect(r.year).toBe(2027);
    expect(r.races.map((x) => x.id)).toEqual(["fresh"]);
  });
});

describe("groupRacesByMonth", () => {
  const race = (id: string, date: string): CatalogRace => ({ ...(valid as unknown as CatalogRace), id, date, distancesKm: [10] });

  it("empty list → no groups", () => {
    expect(groupRacesByMonth([])).toEqual([]);
  });

  it("splits at the month boundary and keeps order", () => {
    const groups = groupRacesByMonth([race("a", "2027-04-30"), race("b", "2027-05-01"), race("c", "2027-05-02")]);
    expect(groups.map((g) => [g.month, g.races.map((r) => r.id)])).toEqual([
      ["2027-04", ["a"]],
      ["2027-05", ["b", "c"]],
    ]);
  });

  it("the same month in different years stays separate", () => {
    const groups = groupRacesByMonth([race("a", "2026-12-31"), race("b", "2027-12-01")]);
    expect(groups.map((g) => g.month)).toEqual(["2026-12", "2027-12"]);
  });
});

describe("raceSeasonWindow / raceSeasonRaces", () => {
  const mk = (id: string, date: string, checkedAt = "2027-04-01"): CatalogRace => ({ ...(valid as unknown as CatalogRace), id, date, checkedAt });

  it("window stays in the current year until its last day, then rolls over", () => {
    expect(raceSeasonWindow("majowka", "2027-03-01")).toEqual({ from: "2027-05-01", to: "2027-05-03", year: 2027 });
    expect(raceSeasonWindow("majowka", "2027-05-03")).toEqual({ from: "2027-05-01", to: "2027-05-03", year: 2027 });
    expect(raceSeasonWindow("majowka", "2027-05-04")).toEqual({ from: "2028-05-01", to: "2028-05-03", year: 2028 });
    expect(raceSeasonWindow("11-listopada", "2027-11-11").year).toBe(2027);
    expect(raceSeasonWindow("11-listopada", "2027-11-12").year).toBe(2028);
  });

  it("filters by the window (inclusive) and drops stale data", () => {
    const races = [mk("a", "2027-05-01"), mk("b", "2027-05-03"), mk("out", "2027-05-04"), mk("old", "2027-05-02", "2026-12-01")];
    const r = raceSeasonRaces(races, "majowka", "2027-04-10");
    expect(r.year).toBe(2027);
    expect(r.races.map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("every season has a valid MM-DD window with from <= to", () => {
    for (const s of RACE_SEASONS) {
      expect(s.from).toMatch(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      expect(s.to).toMatch(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      expect(s.from <= s.to).toBe(true);
    }
  });
});

describe("similarRaces", () => {
  const today = "2027-01-10";
  const base = race({ id: "a", city: "Gdynia", date: "2027-04-18", distancesKm: [21.0975, 10], checkedAt: "2027-01-01" });
  const mk = (id: string, over: Partial<CatalogRace> = {}) => race({ id, city: "Inne", date: "2027-05-01", distancesKm: [5], checkedAt: "2027-01-01", ...over });

  it("ranks same city first, then more shared distances, then the closer date, and never returns the race itself", () => {
    const all = [base, mk("far-half", { distancesKm: [21.0975], date: "2027-09-01" }), mk("near-half", { distancesKm: [21.0975], date: "2027-04-25" }), mk("both", { distancesKm: [10, 21.0975] }), mk("same-city", { city: "Gdynia" })];
    expect(similarRaces(base, all, today, 10).map((r) => r.id)).toEqual(["same-city", "both", "near-half", "far-half"]);
  });

  it("skips unrelated, past and stale races and respects the limit", () => {
    const all = [base, mk("unrelated"), mk("past", { city: "Gdynia", date: "2026-12-01" }), mk("stale", { city: "Gdynia", checkedAt: "2026-01-01" }), ...[1, 2, 3, 4].map((n) => mk(`c${n}`, { city: "Gdynia" }))];
    const ids = similarRaces(base, all, today).map((r) => r.id);
    expect(ids).toEqual(["c1", "c2", "c3"]);
    expect(ids).toHaveLength(SIMILAR_RACES_MAX);
    expect(similarRaces(base, all, today, 0)).toEqual([]);
  });

  it("is stable regardless of input order", () => {
    const all = [mk("x", { city: "Gdynia" }), mk("y", { city: "Gdynia" }), mk("z", { city: "Gdynia" })];
    expect(similarRaces(base, [...all].reverse(), today).map((r) => r.id)).toEqual(["x", "y", "z"]);
  });
});

describe("relatedRaces", () => {
  const today = "2027-01-10";
  const base = race({ id: "a", city: "Gdynia", date: "2027-04-18", distancesKm: [10], checkedAt: "2027-01-01" });
  const mk = (id: string, over: Partial<CatalogRace> = {}) => race({ id, city: "Inne", date: "2027-05-01", distancesKm: [42.195], checkedAt: "2027-01-01", ...over });

  it("keeps similar races first and pads with the races closest in date up to the limit", () => {
    const all = [base, mk("same-city", { city: "Gdynia" }), mk("far", { date: "2027-11-01" }), mk("near", { date: "2027-04-20" }), mk("mid", { date: "2027-06-01" })];
    expect(relatedRaces(base, all, today).map((r) => r.id)).toEqual(["same-city", "near", "mid"]);
  });

  it("returns fewer than the limit only when the catalog has fewer eligible races, and never the race itself, past or stale ones", () => {
    const all = [base, mk("only"), mk("past", { date: "2026-12-01" }), mk("stale", { checkedAt: "2026-01-01" })];
    expect(relatedRaces(base, all, today).map((r) => r.id)).toEqual(["only"]);
    expect(relatedRaces(base, [base], today)).toEqual([]);
    expect(relatedRaces(base, all, today, 0)).toEqual([]);
  });

  it("is stable regardless of input order", () => {
    const all = [mk("x"), mk("y"), mk("z"), mk("w", { date: "2027-05-02" })];
    expect(relatedRaces(base, [...all].reverse(), today).map((r) => r.id)).toEqual(["x", "y", "z"]);
  });
});

describe("filterRaceIds", () => {
  const r = (id: string, name: string, city: string, distancesKm: number[]) => ({ id, name, city, distancesKm });
  const list = [
    r("a", "Półmaraton Łódzki", "Łódź", [21.0975, 10]),
    r("b", "Bieg Gdyński", "Gdynia", [5]),
    r("c", "Maraton Warszawski", "Warszawa", [42.195]),
    r("d", "Ultra Gór", "Karpacz", [50]),
  ];

  it("returns every id for an empty filter", () => {
    expect(filterRaceIds(list, "  ", null)).toEqual(["a", "b", "c", "d"]);
  });

  it("matches name or city regardless of diacritics, every word", () => {
    expect(filterRaceIds(list, "lodz", null)).toEqual(["a"]);
    expect(filterRaceIds(list, "POLMARATON lodzki", null)).toEqual(["a"]);
    expect(filterRaceIds(list, "maraton gdynia", null)).toEqual([]);
  });

  it("filters by distance chip using any of the race distances", () => {
    expect(filterRaceIds(list, "", 10)).toEqual(["a"]);
    expect(filterRaceIds(list, "", 21)).toEqual(["a"]);
    expect(filterRaceIds(list, "", 5)).toEqual(["b"]);
    expect(filterRaceIds(list, "", 42)).toEqual(["c"]);
  });

  it("combines text and distance", () => {
    expect(filterRaceIds(list, "lodz", 5)).toEqual([]);
    expect(filterRaceIds(list, "lodz", 21)).toEqual(["a"]);
  });
});
