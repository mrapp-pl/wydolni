import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seriousViolations } from "@/test/axe";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { createScopedT, createScopedTp } from "@wydolni/ui-tokens/i18n/scoped-client";
import { RunWalkIcsTool, longDate } from "./RunWalkIcsTool";

const messages = pickMessages(["plans.zero5k.ics", "plan.monthGenitive"]);

describe("RunWalkIcsTool", () => {
  it("ma siedem dni w fieldset, domyślnie wt/czw/sob, godzinę 18:00 i trzy punkty startu", () => {
    const html = renderToStaticMarkup(<RunWalkIcsTool messages={messages} />);
    expect(html).toContain("<legend");
    expect(html.match(/type="checkbox"/g)).toHaveLength(7);
    expect(html.match(/checked=""/g)).toHaveLength(3);
    expect(html).toContain('value="18:00"');
    expect(html.match(/<option/g)).toHaveLength(3);
    expect(html).toContain("Pobierz plik .ics");
  });

  it("formularz nie ma naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(<RunWalkIcsTool messages={messages} />)).toEqual([]);
  });

  it("podsumowanie pobrania pokazuje daty po polsku, bez formatu ISO", () => {
    const t = createScopedT(messages);
    expect(longDate("2026-12-07", t)).toBe("7 grudnia 2026");
    expect(longDate("2027-02-08", t)).toBe("8 lutego 2027");
    const done = createScopedTp(messages)("plans.zero5k.ics.done", 27, { start: longDate("2026-12-07", t), end: longDate("2027-02-08", t) });
    expect(done).toContain("od 7 grudnia 2026 do 8 lutego 2027");
    expect(done).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("liczba treningów odmienia się po polsku (1, 24, 27, 22)", () => {
    const tp = createScopedTp(messages);
    const word = (n: number) => tp("plans.zero5k.ics.done", n, { start: "a", end: "b" }).replace(/^Gotowe: \d+ (\S+),.*$/, "$1");
    expect([1, 24, 27, 22].map(word)).toEqual(["trening", "treningi", "treningów", "treningi"]);
  });
});
