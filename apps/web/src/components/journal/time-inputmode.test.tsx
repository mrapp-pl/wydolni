import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { ManualForm } from "./ManualForm";

// Na iOS klawiatura „numeric” nie ma dwukropka — pola z czasem (52:30, 9:00) muszą używać „text” (#795).
describe("pola czasu z dwukropkiem", () => {
  it("formularz treningu: pole Czas ma inputMode=text", () => {
    const html = renderToStaticMarkup(
      <ManualForm repo={{} as ActivitiesRepo} onSaved={() => undefined} onCancel={() => undefined} />,
    );
    const inputs = html.match(/<input[^>]*>/g) ?? [];
    const withText = inputs.filter((i) => i.includes('inputMode="text"'));
    expect(withText.length).toBeGreaterThanOrEqual(1);
  });

  it("godzina startu (RaceHub) ma inputMode=text", () => {
    const src = readFileSync(join(__dirname, "../race/RaceHub.tsx"), "utf8");
    const block = src.slice(src.indexOf('t("races.hub.startTime")'), src.indexOf('t("races.hub.startTime")') + 400);
    expect(block).toContain('inputMode="text"');
    expect(block).not.toContain('inputMode="numeric"');
  });
});
