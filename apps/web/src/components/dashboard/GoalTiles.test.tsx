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

describe("GoalTiles streak explanation", () => {
  const base = { key: "streak", domain: "move", icon: "run", label: "Seria tygodni", value: "4", sub: "x", fraction: null, href: "/app/plan" } as const;
  it("offers the explanation only when the tile carries one", () => {
    const withExplain = renderToStaticMarkup(
      <GoalTiles tiles={[{ ...base, explain: { action: "Jak działa seria?", title: "Tytuł", lines: ["Linia 1", "Linia 2"] } }]} missing={[]} />,
    );
    expect(withExplain).toContain("<details");
    expect(withExplain).toContain("Jak działa seria?");
    expect(withExplain).toContain("Linia 2");
    expect(renderToStaticMarkup(<GoalTiles tiles={[base]} missing={[]} />)).not.toContain("<details");
  });
});
