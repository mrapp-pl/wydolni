import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seriousViolations } from "@/test/axe";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { RunWalkIcsTool } from "./RunWalkIcsTool";

const messages = pickMessages(["plans.zero5k.ics"]);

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
});
