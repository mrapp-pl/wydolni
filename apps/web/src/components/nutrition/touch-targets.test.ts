import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Linki w żywieniu muszą mieć cel dotykowy 44 px (pointer-coarse:min-h-11), nie jedną linię tekstu.
const read = (file: string) => readFileSync(join(__dirname, file), "utf8");

describe("linki w żywieniu — cel dotykowy", () => {
  it("„Zmień w profilu” w SettingsCard", () => {
    expect(read("SettingsCard.tsx")).toMatch(/href="\/app\/profil" className="[^"]*pointer-coarse:min-h-11/);
  });
  it("link „z celu” w DayTargetCard (#1286)", () => {
    expect(read("DayTargetCard.tsx")).toMatch(/href="\/app\/cele" className="[^"]*pointer-coarse:min-h-11/);
  });
  it("link do źródła produktów w FoodPicker", () => {
    expect(read("FoodPicker.tsx")).toMatch(/GENERIC_FOODS_SOURCE\.url[^>]*className="[^"]*pointer-coarse:min-h-11/);
  });
  it("pole „uwzględnij” pozycji w AiMealPanel leży w etykiecie 44 px na telefonie", () => {
    expect(read("AiMealPanel.tsx")).toMatch(/<label className="[^"]*pointer-coarse:size-11[^"]*">\s*<input\s+type="checkbox"/);
  });
});
