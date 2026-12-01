import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { yearRecords } from "@wydolni/core/year-review";
import type { RecordActivity } from "@wydolni/core/records";
import { YearRecordsCard } from "./YearRecordsCard";

const run = (id: string, date: string, distance_m: number, duration_s: number, source: string | null = null): RecordActivity => ({
  id,
  local_date: date,
  started_at: `${date}T08:00:00Z`,
  sport: "run",
  distance_m,
  duration_s,
  source,
});

describe("YearRecordsCard", () => {
  it("bez wyników pokazuje pusty stan z opisem", () => {
    const html = renderToStaticMarkup(<YearRecordsCard records={yearRecords([], 2026)} />);
    expect(html).toContain("Najlepsze odcinki roku");
    expect(html).toContain("Brak biegu");
    expect(html).not.toContain("<dl");
  });

  it("pokazuje najlepszy czas i tempo na dystansie (bez 4:60), pomija Stravę i inny rok", () => {
    const rows = [
      run("a", "2026-03-01", 5000, 1500),
      run("b", "2026-05-01", 5020, 1439), // 4:48/km nominalnie 4:47,8 → zaokrąglenie do 4:48
      run("c", "2026-06-01", 5000, 1200, "strava"),
      run("d", "2025-06-01", 5000, 1300),
    ];
    const html = renderToStaticMarkup(<YearRecordsCard records={yearRecords(rows, 2026)} />);
    expect(html).toContain("23:59");
    expect(html).toContain("4:48 /km");
    expect(html).not.toContain("20:00");
    expect(html).not.toContain("21:40");
    expect(html).not.toContain(":60");
  });
});
