import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seriousViolations } from "@/test/axe";
import { WeeklySlotsTool } from "./WeeklySlotsTool";

describe("WeeklySlotsTool", () => {
  it("ma siedem dni w fieldset, domyślnie wt/czw/sob i godzinę 18:00", () => {
    const html = renderToStaticMarkup(<WeeklySlotsTool />);
    expect(html).toContain("<legend");
    expect(html.match(/type="checkbox"/g)).toHaveLength(8); // 7 dni + plan B
    expect(html.match(/checked=""/g)).toHaveLength(4); // 3 dni + plan B
    expect(html).toContain('value="18:00"');
    expect(html).toContain("Pobierz do kalendarza");
  });

  it("formularz nie ma naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(<WeeklySlotsTool />)).toEqual([]);
  });
});
