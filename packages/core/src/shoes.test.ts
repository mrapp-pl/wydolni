import { describe, expect, it } from "vitest";
import { activityDistanceByShoe, defaultShoeId, shoeReplacementForecast, shoeSummary, shoeWear, summarizeShoes } from "./shoes";

const shoe = { id: "s1", initial_distance_m: 100_000, limit_distance_m: 650_000, status: "active" as const };

describe("shoeSummary — uszkodzone dane", () => {
  it("NaN / nieskończoność w przebiegu traktuje jak 0 (wynik skończony)", () => {
    const s = shoeSummary({ ...shoe, initial_distance_m: NaN }, NaN);
    expect(s.distanceM).toBe(0);
    expect(Number.isFinite(s.progress)).toBe(true);
    expect(Number.isFinite(s.remainingM)).toBe(true);
    expect(shoeSummary({ ...shoe, initial_distance_m: Infinity }).distanceM).toBe(0);
  });
});

describe("shoeWear", () => {
  it("ok → wkrótce od 600 km → wymiana od limitu", () => {
    expect(shoeWear(599_000, 650_000)).toBe("ok");
    expect(shoeWear(600_000, 650_000)).toBe("soon");
    expect(shoeWear(650_000, 650_000)).toBe("replace");
    expect(shoeWear(800_000, 650_000, "retired")).toBe("retired");
  });

  it("własny limit przesuwa próg ostrzeżenia", () => {
    expect(shoeWear(360_000, 400_000)).toBe("soon");
    expect(shoeWear(340_000, 400_000)).toBe("ok");
  });
});

describe("przebieg", () => {
  it("suma aktywności per but; bez buta i bez dystansu pomijane", () => {
    const totals = activityDistanceByShoe([
      { shoe_id: "s1", distance_m: 10_000 },
      { shoe_id: "s1", distance_m: 5_500 },
      { shoe_id: null, distance_m: 8_000 },
      { shoe_id: "s2", distance_m: null },
    ]);
    expect(totals.get("s1")).toBe(15_500);
    expect(totals.has("s2")).toBe(false);
  });

  it("shoeSummary: początkowy + aktywności", () => {
    expect(shoeSummary(shoe, 520_000)).toEqual({
      distanceM: 620_000,
      activityDistanceM: 520_000,
      remainingM: 30_000,
      progress: 620 / 650,
      wear: "soon",
      climbPerKm: null,
    });
    expect(shoeSummary({ ...shoe, limit_distance_m: 0 }).remainingM).toBe(550_000);
  });

  it("summarizeShoes", () => {
    const [s] = summarizeShoes([shoe], [{ shoe_id: "s1", distance_m: 10_000 }]);
    expect(s?.summary.distanceM).toBe(110_000);
    expect(s?.summary.wear).toBe("ok");
  });
});

describe("climb per km of a pair (#2220)", () => {
  const run = (km: number, gain: number | null, extra: object = {}) => ({ shoe_id: "s1", sport: "run", source: "fit", distance_m: km * 1000, elevation_gain_m: gain, ...extra });
  const climb = (activities: ReturnType<typeof run>[]) => summarizeShoes([shoe], activities)[0]!.summary.climbPerKm;

  it("is total climb ÷ total km of the pair's own runs with height data", () => {
    expect(climb([run(10, 300), run(8, 200), run(12, 400), run(5, null), run(9, 900, { shoe_id: "s2" })])).toBe(30);
  });
  it("stays empty under three such runs and ignores treadmill and Strava rows", () => {
    expect(climb([run(10, 300), run(8, 200)])).toBeNull();
    expect(climb([run(10, 300), run(8, 200), run(8, 200, { sport: "treadmill" }), run(8, 200, { source: "strava" })])).toBeNull();
  });
});

describe("defaultShoeId", () => {
  const history = [
    { id: "a1", shoe_id: "daily", sport: "run", started_at: "2026-10-30T06:00:00Z", catalog_unit_code: "E1" },
    { id: "a2", shoe_id: "fast", sport: "run", started_at: "2026-10-31T06:00:00Z", catalog_unit_code: "P3" },
    { id: "a3", shoe_id: "trail", sport: "trail_run", started_at: "2026-11-01T06:00:00Z", catalog_unit_code: null },
    { id: "a4", shoe_id: null, sport: "run", started_at: "2026-11-02T06:00:00Z", catalog_unit_code: "E1" },
  ];
  const active = ["daily", "fast", "trail"];

  it("ta sama kategoria jednostki ma pierwszeństwo przed sportem", () => {
    expect(defaultShoeId(history, { sport: "run", catalog_unit_code: "P1" }, active)).toBe("fast");
    expect(defaultShoeId(history, { sport: "run", catalog_unit_code: "e3" }, active)).toBe("daily");
  });

  it("bez jednostki (albo bez jej historii) — ostatnia para w tym sporcie", () => {
    expect(defaultShoeId(history, { sport: "run" }, active)).toBe("fast");
    expect(defaultShoeId(history, { sport: "run", catalog_unit_code: "D1" }, active)).toBe("fast");
    expect(defaultShoeId(history, { sport: "trail_run" }, active)).toBe("trail");
  });

  it("brak historii, inny sport, wycofana para albo brak butów → null", () => {
    expect(defaultShoeId([], { sport: "run" }, active)).toBeNull();
    expect(defaultShoeId(history, { sport: "ride" }, active)).toBeNull();
    expect(defaultShoeId(history, { sport: "trail_run" }, ["daily", "fast"])).toBeNull();
    expect(defaultShoeId(history, { sport: "run" }, [])).toBeNull();
  });

  it("pomija sam trening (świeży import nie podpowiada sam sobie)", () => {
    expect(defaultShoeId(history, { sport: "run", catalog_unit_code: "P2" }, active, "a2")).toBe("daily");
  });
});

describe("shoeReplacementForecast — horyzont", () => {
  it("prognoza dalsza niż 10 lat → null, bez dat spoza zakresu i bez wyjątku", () => {
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 0.001, today: "2027-01-01" })).toBeNull();
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 1e-6, today: "2027-01-01" })).toBeNull();
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 30, limitKm: 1e9, today: "2027-01-01" })).toBeNull();
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 10, today: "2027-01-01" })?.date).toBe("2028-03-31");
  });
});

describe("shoeReplacementForecast", () => {
  it("liczy tygodnie i datę od lokalnego dnia", () => {
    const f = shoeReplacementForecast({ currentKm: 350, weeklyKm: 30, today: "2026-12-31" })!;
    expect(f.remainingKm).toBe(300);
    expect(f.weeks).toBe(10);
    expect(f.date).toBe("2027-03-11");
    expect(f.reached).toBe(false);
  });
  it("własny limit, zaokrąglenie dni w górę", () => {
    const f = shoeReplacementForecast({ currentKm: 0, weeklyKm: 25, limitKm: 500, today: "2026-11-30" })!;
    expect(f.weeks).toBe(20);
    expect(f.date).toBe("2027-04-19");
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 7, limitKm: 10, today: "2026-11-30" })!.date).toBe("2026-12-10");
  });
  it("limit już osiągnięty → dziś", () => {
    const f = shoeReplacementForecast({ currentKm: 700, weeklyKm: 30, today: "2026-11-30" })!;
    expect(f).toMatchObject({ remainingKm: 0, weeks: 0, date: "2026-11-30", reached: true });
  });
  it("błędne wejście → null", () => {
    const ok = { currentKm: 100, weeklyKm: 30, today: "2026-11-30" };
    expect(shoeReplacementForecast({ ...ok, weeklyKm: 0 })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, currentKm: -1 })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, limitKm: 0 })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, currentKm: Number.NaN })).toBeNull();
    expect(shoeReplacementForecast({ ...ok, today: "30.11.2026" })).toBeNull();
  });
});
