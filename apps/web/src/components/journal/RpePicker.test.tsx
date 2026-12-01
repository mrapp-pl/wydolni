import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RpePicker } from "./RpePicker";

describe("RpePicker", () => {
  const html = renderToStaticMarkup(<RpePicker value={7} onChange={() => undefined} />);

  it("nazywa grupę tylko raz (fieldset + legend), bez dodatkowej nienazwanej grupy", () => {
    expect(html).toContain("<fieldset");
    expect(html).toContain("<legend");
    expect(html).not.toContain('role="group"');
  });

  it("ma 10 przełączników i zaznacza wybraną wartość", () => {
    expect(html.match(/<button/g)).toHaveLength(10);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it("na wąskim ekranie układa 5×2 (przyciski ≥ 44 px), od sm jeden rząd (#883)", () => {
    expect(html).toContain("grid-cols-5");
    expect(html).toContain("sm:grid-cols-10");
    expect(html).not.toMatch(/(^|\s)grid-cols-10/);
    expect(html.match(/min-h-11 min-w-11/g)).toHaveLength(10);
  });
});
