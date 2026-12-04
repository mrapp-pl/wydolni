import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResultHero } from "./results";
import { CalcLayout } from "./fields";

describe("ResultPeek (via CalcLayout)", () => {
  it("renders the result unchanged and hides the bar until the result is below the screen", () => {
    const html = renderToStaticMarkup(<CalcLayout inputs={<p>pola</p>} result={<ResultHero label="Tempo" value="5:00" unit="/km" />} />);
    expect(html).toContain('data-peek-value="5:00 /km"');
    expect(html).toContain('data-peek-label="Tempo"');
    expect(html).not.toContain("Pokaż wynik");
  });
});
