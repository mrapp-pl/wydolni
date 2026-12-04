import { describe, expect, it } from "vitest";
import { paceBand } from "./calculators";
import { SPLITS_CSV_HEADER, splitsToCsv } from "./splits-csv";

describe("splitsToCsv", () => {
  const rows = paceBand({ distanceKm: 10, timeSeconds: 3000, stepKm: 5 });

  it("starts with a BOM and the header, one line per row, CRLF endings", () => {
    const csv = splitsToCsv(rows);
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe(SPLITS_CSV_HEADER.join(";"));
    expect(lines).toHaveLength(rows.length + 2); // header + rows + trailing empty
    expect(lines[lines.length - 1]).toBe("");
  });

  it("uses formatted times and decimal commas", () => {
    const lines = splitsToCsv(rows).slice(1).split("\r\n");
    expect(lines[1]).toBe("5;25:00;5;5:00");
    expect(lines[2]).toBe("10;50:00;5;5:00");
  });

  it("keeps fractional distances with a comma and never prints 4:60", () => {
    const csv = splitsToCsv(paceBand({ distanceKm: 21.0975, timeSeconds: 6000, stepKm: 5, negativePercent: 2 }));
    expect(csv).toContain("21,1;");
    expect(csv).not.toMatch(/:60(;|\r)/);
  });

  it("escapes translated header cells", () => {
    const csv = splitsToCsv(rows, ["a;b", "=x", "c", "d"]);
    expect(csv.slice(1).split("\r\n")[0]).toBe('"a;b";\'=x;c;d');
  });

  it("returns only the header for no rows", () => {
    expect(splitsToCsv([]).slice(1)).toBe(`${SPLITS_CSV_HEADER.join(";")}\r\n`);
  });
});
