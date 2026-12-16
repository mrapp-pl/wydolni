import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// #2190: web and phone "Czym mierzysz?" read one device table from core, so the two cannot point to different imports.
const read = (rel: string) => readFileSync(join(__dirname, "../../..", rel), "utf8");

describe("import picker (#2190)", () => {
  it.each([["apps/web/src/components/settings/ImportPicker.tsx"], ["apps/mobile/src/components/settings/ImportPickerCard.tsx"]])("%s uses the core table", (file) => {
    const src = read(file);
    expect(src).toContain('from "@wydolni/core/import-picker"');
    expect(src).toContain("DEVICE_SOURCES[");
    expect(src).toContain('"wydolni:connectionsDevice"');
  });

  it("the phone screen can scroll to every card a device points to", () => {
    const screen = read("apps/mobile/src/app/(tabs)/wiecej/polaczenia.tsx");
    for (const card of ["garmin", "bodyCsv", "foodCsv"]) expect(screen, card).toContain(`positions.current.${card} = e.nativeEvent.layout.y`);
    expect(screen).toContain("<ImportPickerCard");
  });
});
