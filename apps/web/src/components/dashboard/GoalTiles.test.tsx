import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GoalTiles } from "./GoalTiles";

describe("GoalTiles consent hints", () => {
  it("shows the full invitation title (wraps on a phone instead of being cut off)", () => {
    const html = renderToStaticMarkup(<GoalTiles tiles={[]} missing={["health_data", "nutrition_data"]} />);
    expect(html).toContain("Waga, samopoczucie i cele zdrowotne");
    expect(html).toContain("Włącz w Celach");
    expect(html).toContain('href="/app/zywienie"');
    expect(html).not.toContain("truncate");
  });
});
