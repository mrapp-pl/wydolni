import { describe, expect, it } from "vitest";
import { dedupeNutritionCsvEntries, mapNutritionCsv, parseMealClock, saveNutritionCsvEntries } from "./nutrition-csv";

// Synthetic fixtures only — no real personal data.
const PL = `﻿Data;Posiłek;Nazwa;Ilość (g);Kalorie;Białko;Węglowodany;Tłuszcze
03.12.2026;Śniadanie;Płatki owsiane;60;228,5;8,1;40;4,2
03.12.2026;Obiad;Kurczak z ryżem;350;520;38;55;12
2026-12-04;Kolacja;Jajecznica;;310;21;2;24
`;

const KJ = `date,meal,food,energy kJ,protein,carbs,fat
2026-12-05,Lunch,Pasta,2092,15,70,8
2026-12-05,Snack,Apple,418,0.5,25,0.3
`;

const EN = `Date\tMeal\tName\tCalories\tProtein (g)\tCarbohydrates (g)\tFat (g)
2026-12-06\tBreakfast\t"Oats, dry"\t380\t13\t66\t7
2026-12-06\tDinner\tSalad\t150\t4\t10\t9
`;

describe("mapNutritionCsv", () => {
  it("maps a semicolon + decimal comma Polish export", () => {
    const r = mapNutritionCsv(PL);
    expect(r.fileError).toBeNull();
    expect(r.delimiter).toBe(";");
    expect(r.energyUnit).toBe("kcal");
    expect(r.errors).toEqual([]);
    expect(r.entries).toHaveLength(3);
    expect(r.entries[0]).toEqual({
      day: "2026-12-03",
      mealType: "breakfast",
      foodId: null,
      name: "Płatki owsiane",
      grams: 60,
      kcal: 229,
      proteinG: 8.1,
      carbsG: 40,
      fatG: 4.2,
    });
    expect(r.entries[1]?.mealType).toBe("lunch");
    expect(r.entries[2]).toMatchObject({ day: "2026-12-04", mealType: "dinner", grams: null, kcal: 310 });
  });

  it("detects kJ from the header and converts to kcal", () => {
    const r = mapNutritionCsv(KJ);
    expect(r.energyUnit).toBe("kJ");
    expect(r.delimiter).toBe(",");
    expect(r.entries.map((e) => e.kcal)).toEqual([500, 100]);
    expect(r.entries[0]?.name).toBe("Pasta");
    expect(r.entries[1]?.proteinG).toBe(0.5);
  });

  it("maps English tab-separated headers with quoted commas", () => {
    const r = mapNutritionCsv(EN);
    expect(r.delimiter).toBe("\t");
    expect(r.entries).toHaveLength(2);
    expect(r.entries[0]).toMatchObject({ name: "Oats, dry", mealType: "breakfast", kcal: 380, carbsG: 66 });
  });

  it("skips and reports bad rows with line numbers", () => {
    const csv = [
      "Data;Nazwa;Kalorie;Białko",
      "2026-02-31;Zły dzień;100;1",
      "2026-12-01;;100;1",
      "2026-12-01;Bez energii;;1",
      "2026-12-01;Litery;abc;1",
      "2026-12-01;Za dużo;99999;1",
      "2026-12-01;Złe białko;100;x",
      "2026-12-01;Dobry;100;5",
      ";;;",
    ].join("\n");
    const r = mapNutritionCsv(csv);
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ name: "Dobry", mealType: "snack", proteinG: 5 });
    expect(r.errors).toEqual([
      { line: 2, reason: "bad_day", column: "day" },
      { line: 3, reason: "missing_name", column: "name" },
      { line: 4, reason: "missing_energy", column: "energy" },
      { line: 5, reason: "bad_number", column: "energy" },
      { line: 6, reason: "out_of_range", column: "energy" },
      { line: 7, reason: "bad_number", column: "protein" },
    ]);
  });

  it("reports file-level problems and writes nothing", () => {
    expect(mapNutritionCsv("   ").fileError).toBe("empty");
    expect(mapNutritionCsv("Data;Nazwa\n2026-12-01;X").fileError).toBe("no_energy_column");
    expect(mapNutritionCsv("Nazwa;Kalorie\nX;100").fileError).toBe("no_day_column");
    expect(mapNutritionCsv("Data;Kalorie\n2026-12-01;100").fileError).toBe("no_name_column");
    expect(mapNutritionCsv("Data;Kalorie\n2026-12-01;100").entries).toEqual([]);
  });

  it("handles CRLF and quoted newlines without shifting rows", () => {
    const r = mapNutritionCsv('Date,Name,Calories\r\n2026-12-01,"Line\nbreak",100\r\n2026-12-02,Plain,200\r\n');
    expect(r.entries.map((e) => e.name)).toEqual(["Line\nbreak", "Plain"]);
    expect(r.errors).toEqual([]);
  });

  it("keeps the day as written, with no UTC shift", () => {
    expect(mapNutritionCsv("Date,Name,Calories\n2026-12-31 23:30,Late,100").entries[0]?.day).toBe("2026-12-31");
  });
});

describe("mapNutritionCsv: Cronometer-style export", () => {
  const CRON = [
    "Day,Time,Group,Food Name,Amount,Energy (kcal),Protein (g),Carbs (g),Fat (g)",
    "2026-12-03,08:00,Breakfast,Oats,60 g,229,8.1,40,4.2",
    "2026-12-03,13:00,Lunch,Bread,1 slice,80,3,15,1",
    "2026-12-03,15:00,Uncategorized,Apple,150g,78,0.4,20,0.2",
    "2026-12-03,20:00,Snacks,Nuts,30,180,5,6,16",
  ].join("\n");

  it("maps Group to meal types and Amount to grams without row errors", () => {
    const r = mapNutritionCsv(CRON);
    expect(r.fileError).toBeNull();
    expect(r.errors).toEqual([]);
    expect(r.entries.map((e) => e.mealType)).toEqual(["breakfast", "lunch", "snack", "snack"]);
    expect(r.entries.map((e) => e.grams)).toEqual([60, null, 150, null]);
  });
});

describe("mapNutritionCsv: layout detection (invented sample rows)", () => {
  it("labels a Cronometer-style file", () => {
    expect(mapNutritionCsv("Day,Group,Food Name,Amount,Energy (kcal)\n2026-12-03,Lunch,Rice,100 g,130").layout).toBe("cronometer-style");
  });

  it("maps a Yazio-style file (Daytime column, decimal commas, semicolons, BOM)", () => {
    const csv = "\uFEFFDate;Daytime;Name;Amount;Calories;Carbs;Protein;Fat\n2026-12-03;Breakfast;Yoghurt;150 g;96,5;7;5,5;5\n2026-12-03;Dinner;Soup;300;180;20;8;6";
    const r = mapNutritionCsv(csv);
    expect(r.layout).toBe("yazio-style");
    expect(r.errors).toEqual([]);
    expect(r.entries.map((e) => e.mealType)).toEqual(["breakfast", "dinner"]);
    expect(r.entries[0]).toMatchObject({ grams: 150, kcal: 97, carbsG: 7, proteinG: 5.5, fatG: 5 });
  });

  it("maps a Polish diary with product-name and weight headers", () => {
    const csv = "Data;Posiłek;Nazwa produktu;Waga;Energia (kcal);Białko;Węglowodany;Tłuszcze\n03.12.2026;Drugie śniadanie;Jabłko;150;78;0,4;20;0,2";
    const r = mapNutritionCsv(csv);
    expect(r.layout).toBe("polish-diary");
    expect(r.entries[0]).toMatchObject({ mealType: "second_breakfast", name: "Jabłko", grams: 150, kcal: 78 });
  });

  it("accepts per-meal totals without a food name and uses the meal as the entry name", () => {
    const csv = "Date,Meal,Calories,Carbohydrates (g),Fat (g),Protein (g)\n2026-12-03,Breakfast,420,50,12,20\n2026-12-03,Lunch,650,70,20,35";
    const r = mapNutritionCsv(csv);
    expect(r.layout).toBe("meal-totals");
    expect(r.fileError).toBeNull();
    expect(r.entries).toHaveLength(2);
    expect(r.entries[1]).toMatchObject({ name: "Lunch", mealType: "lunch", kcal: 650, carbsG: 70, proteinG: 35, fatG: 20, grams: null });
  });

  it("falls back to generic and reports no layout on file errors", () => {
    expect(mapNutritionCsv("Date,Name,Calories\n2026-12-01,X,100").layout).toBe("generic");
    expect(mapNutritionCsv("Data;Kalorie\n2026-12-01;100").layout).toBeNull();
  });

  it("re-importing per-meal totals adds nothing", () => {
    const r = mapNutritionCsv("Date,Meal,Calories\n2026-12-03,Lunch,650");
    const logged = r.entries.map((e) => ({ day: e.day, name: e.name, kcal: e.kcal }));
    expect(dedupeNutritionCsvEntries(r.entries, logged).fresh).toEqual([]);
  });
});

describe("dedupeNutritionCsvEntries", () => {
  const entries = mapNutritionCsv(PL).entries;
  it("keeps everything when the log is empty", () => {
    expect(dedupeNutritionCsvEntries(entries, [])).toEqual({ fresh: entries, duplicates: 0 });
  });
  it("re-importing the same file adds zero meals", () => {
    const logged = entries.map((e) => ({ day: e.day, name: e.name, kcal: e.kcal }));
    const r = dedupeNutritionCsvEntries(entries, logged);
    expect(r.fresh).toEqual([]);
    expect(r.duplicates).toBe(entries.length);
  });
  it("matches names case-insensitively and only on equal kcal", () => {
    const e = entries[0]!;
    expect(dedupeNutritionCsvEntries([e], [{ day: e.day, name: e.name.toUpperCase(), kcal: e.kcal }]).fresh).toEqual([]);
    expect(dedupeNutritionCsvEntries([e], [{ day: e.day, name: e.name, kcal: e.kcal + 1 }]).fresh).toEqual([e]);
  });
  it("matches one-to-one so a legitimately repeated row is not lost", () => {
    const e = entries[0]!;
    const r = dedupeNutritionCsvEntries([e, e], [{ day: e.day, name: e.name, kcal: e.kcal }]);
    expect(r.fresh).toEqual([e]);
    expect(r.duplicates).toBe(1);
  });
});

describe("saveNutritionCsvEntries", () => {
  const entry = (n: number) => ({ day: "2026-12-03", mealType: "lunch", name: `m${n}`, kcal: 100 + n }) as never;
  const five = [1, 2, 3, 4, 5].map(entry);

  it("saves everything when nothing fails", async () => {
    const seen: unknown[] = [];
    expect(await saveNutritionCsvEntries(five, async (e) => void seen.push(e))).toEqual({ saved: 5, total: 5, failed: false });
    expect(seen).toHaveLength(5);
  });
  it("stops at the failing row and reports 2 of 5 when the 3rd call throws", async () => {
    let calls = 0;
    const out = await saveNutritionCsvEntries(five, async () => {
      calls += 1;
      if (calls === 3) throw new Error("boom");
    });
    expect(out).toEqual({ saved: 2, total: 5, failed: true });
    expect(calls).toBe(3);
  });
  it("handles an empty list", async () => {
    expect(await saveNutritionCsvEntries([], async () => {})).toEqual({ saved: 0, total: 0, failed: false });
  });
});

describe("meal time column (#2204)", () => {
  it("reads 7:30, 07.30, AM/PM and seconds; unreadable or empty cells keep the row without a time", () => {
    expect(["7:30", "07:30", "07.30", "7:30 AM", "7.30pm", "12:05 AM", "12:05 PM", "19:05:00"].map(parseMealClock)).toEqual([
      "07:30", "07:30", "07:30", "07:30", "19:30", "00:05", "12:05", "19:05",
    ]);
    expect(["", "rano", "25:00", "13:00 PM", "7"].map(parseMealClock)).toEqual([null, null, null, null, null]);
  });

  it("aliases (Godzina / Time / Czas) become eatenAt in Warsaw time; the preview knows the column", () => {
    const pl = mapNutritionCsv("Data;Godzina;Posiłek;Nazwa;Kcal\n2026-12-01;7:30;Śniadanie;Owsianka;400\n2026-12-01;;Obiad;Zupa;350\n2026-12-01;rano;Kolacja;Kanapka;300\n");
    expect(pl.timeColumn).toBe(true);
    expect(pl.errors).toEqual([]);
    expect(pl.entries.map((e) => e.eatenAt ?? null)).toEqual(["2026-12-01T06:30:00.000Z", null, null]);
    const en = mapNutritionCsv("Date,Time,Meal,Food Name,Calories\n2026-12-02,7:30 PM,Dinner,Pasta,700\n");
    expect(en.entries[0]?.eatenAt).toBe("2026-12-02T18:30:00.000Z");
    expect(mapNutritionCsv("Data;Czas;Nazwa;Kcal\n2026-12-03;12.15;Jabłko;80\n").entries[0]?.eatenAt).toBe("2026-12-03T11:15:00.000Z");
    expect(mapNutritionCsv("Data;Nazwa;Kcal\n2026-12-03;Jabłko;80\n").timeColumn).toBe(false);
  });

  it("00:00 everywhere is a placeholder: entries without a time and no time column in the preview", () => {
    const r = mapNutritionCsv("Date,Time,Food,Calories\n2026-12-01,00:00,A,100\n2026-12-01,12:00 AM,B,200\n2026-12-02,,C,300\n2026-12-02,00:00:00,D,400\n");
    expect(r.entries.map((e) => e.name)).toEqual(["A", "B", "C", "D"]);
    expect(r.entries.every((e) => (e.eatenAt ?? null) === null)).toBe(true);
    expect(r.timeColumn).toBe(false);
  });

  it("00:00 next to other times is a real midnight entry and stays on its day", () => {
    const r = mapNutritionCsv("Date,Time,Food,Calories\n2026-12-01,00:00,A,100\n2026-12-01,07:30,B,200\n");
    expect(r.entries.map((e) => e.eatenAt)).toEqual(["2026-11-30T23:00:00.000Z", "2026-12-01T06:30:00.000Z"]); // 00:00 and 07:30 Warsaw on 1.12
    expect(r.entries.map((e) => e.day)).toEqual(["2026-12-01", "2026-12-01"]);
    expect(r.timeColumn).toBe(true);
  });

  it("uses the right offset around the switch to summer time", () => {
    const r = mapNutritionCsv("Date,Time,Food,Calories\n2026-03-28,08:00,A,100\n2026-03-29,08:00,B,100\n");
    expect(r.entries.map((e) => e.eatenAt)).toEqual(["2026-03-28T07:00:00.000Z", "2026-03-29T06:00:00.000Z"]);
  });
});
