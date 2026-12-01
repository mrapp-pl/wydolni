import { describe, expect, it } from "vitest";
import { safeFileName } from "./download";

describe("safeFileName", () => {
  it("usuwa polskie znaki i zamienia znaki specjalne na myślniki", () => {
    expect(safeFileName("Półmaraton Łódź 2026!", "plik")).toBe("polmaraton-lodz-2026");
    expect(safeFileName("ŁÓDŹ", "plik")).toBe("lodz");
  });

  it("zwija powtórzone separatory i obcina myślniki na brzegach", () => {
    expect(safeFileName("  --Mój   plan__treningowy--  ", "plik")).toBe("moj-plan-treningowy");
  });

  it("ogranicza długość do 40 znaków", () => {
    expect(safeFileName("a".repeat(100), "plik")).toHaveLength(40);
  });

  it("zwraca zapasową nazwę, gdy nic nie zostaje", () => {
    expect(safeFileName("", "plan")).toBe("plan");
    expect(safeFileName("!!! ???", "plan")).toBe("plan");
  });
});
