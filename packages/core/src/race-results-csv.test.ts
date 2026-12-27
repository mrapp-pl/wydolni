import { describe, expect, it } from "vitest";
import { RACE_RESULTS_CSV_HEADER, raceResultsCsv, type CsvRace } from "./race-results-csv";

const race = (over: Partial<CsvRace>): CsvRace => ({
  id: "r1", name: "Bieg", race_date: "2026-05-10", distance_m: 10000, goal_time_s: 2700, priority: "A", status: "finished", location: "Kraków", notes: null, ...over,
});
const lines = (csv: string) => csv.replace(/^﻿/, "").trimEnd().split("\r\n");

describe("raceResultsCsv", () => {
  it("one row per race, oldest first, with result, pace and places", () => {
    const csv = raceResultsCsv(
      [race({ id: "r2", name: "Maraton", race_date: "2026-10-04", distance_m: 42195, goal_time_s: 12600, status: "finished" }), race({})],
      [
        { race_id: "r1", official_time_s: 2655, place_overall: 120, place_category: 12, category: "M40", lessons: null },
        { race_id: "r2", official_time_s: 12900, place_overall: null, place_category: null, category: null, lessons: "Za szybko pierwsze 10 km; żele co 30 min" },
      ],
    );
    expect(csv.startsWith("﻿")).toBe(true);
    const [header, first, second] = lines(csv);
    expect(header).toBe(RACE_RESULTS_CSV_HEADER.join(";"));
    expect(first).toBe("2026-05-10;Bieg;Kraków;10;A;ukończony;45:00;44:15;4:26;120;12;M40;;");
    expect(second).toBe('2026-10-04;Maraton;Kraków;42,195;A;ukończony;3:30:00;3:35:00;5:06;;;;;"Za szybko pierwsze 10 km; żele co 30 min"');
  });

  it("a race not started or not finished is said neutrally", () => {
    const rows = lines(raceResultsCsv([race({ status: "dns" }), race({ id: "r2", race_date: "2026-06-10", status: "dnf" })], []));
    expect(rows[1]).toContain(";bez startu;");
    expect(rows[2]).toContain(";nieukończony;");
  });

  it("planned races without a result keep empty result columns; status in Polish", () => {
    const [, row] = lines(raceResultsCsv([race({ status: "planned", goal_time_s: null, location: null })], []));
    expect(row).toBe("2026-05-10;Bieg;;10;A;zaplanowany;;;;;;;;");
  });

  it("neutralises formulas in text from the user", () => {
    const [, row] = lines(raceResultsCsv([race({ name: "=HYPERLINK(\"x\")", notes: "+48 600" })], []));
    expect(row?.split(";")[1]).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(row).toContain("'+48 600");
  });
});
