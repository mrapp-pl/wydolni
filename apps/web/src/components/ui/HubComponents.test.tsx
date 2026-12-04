import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GoalTile } from "./GoalTile";
import { HubHeader } from "./HubHeader";
import { ResultHero } from "./ResultHero";
import { RouteLine, routeLinePath } from "./RouteLine";
import { ToolCard } from "./ToolCard";

describe("RouteLine", () => {
  it("is decorative and deterministic", () => {
    const html = renderToStaticMarkup(<RouteLine seed={1} />);
    expect(html).toContain('aria-hidden="true"');
    expect(routeLinePath(1)).toBe(routeLinePath(1));
    expect(routeLinePath(0)).not.toBe(routeLinePath(1));
    expect(routeLinePath(3)).toBe(routeLinePath(0));
  });
});

describe("HubHeader motif", () => {
  it("draws one decorative route line only when asked", () => {
    const plain = renderToStaticMarkup(<HubHeader title="Hub" />);
    const withMotif = renderToStaticMarkup(<HubHeader title="Hub" motif={1} />);
    expect(plain).not.toContain("<svg");
    expect(withMotif.match(/<svg/g)).toHaveLength(1);
    expect(withMotif).toContain('aria-hidden="true"');
  });
});

describe("ResultHero", () => {
  it("shows the big number, muted unit and context; live variant is a polite status", () => {
    const html = renderToStaticMarkup(<ResultHero value="5:00" unit="/km" context="10 km w 50:00" live />);
    expect(html).toContain("5:00");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("text-muted");
    expect(html).toContain('aria-live="polite"');
    expect(renderToStaticMarkup(<ResultHero value="1" />)).not.toContain("aria-live");
  });
});

describe("GoalTile", () => {
  it("is one link covering the tile, with the count", () => {
    const html = renderToStaticMarkup(<GoalTile href="#goal-before" name="Przed startem" hint="Prognoza" count="12 kalkulatorów" icon={<i />} tone="move" />);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="#goal-before"');
    expect(html).toContain("12 kalkulatorów");
    expect(html).toContain("after:absolute");
  });
});

describe("ToolCard", () => {
  it("shows benefit and the example result as a big number, in a single link", () => {
    const html = renderToStaticMarkup(<ToolCard href="/kalkulatory/x" title="Tempo" benefit="Policz trzecią wartość." exampleLabel="Przykład" exampleValue="5:00" exampleUnit="/km" />);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain("5:00");
    expect(html).toContain("Policz");
    expect(html).toContain("/km");
  });

  it("carries no RouteLine (one per hub header, not per card)", () => {
    const html = renderToStaticMarkup(<ToolCard href="/kalkulatory/x" title="Tempo" benefit="b" exampleLabel="Przykład" exampleValue="5:00" exampleUnit="/km" />);
    expect(html).not.toContain("<svg");
    expect(readFileSync(new URL("./ToolCard.tsx", import.meta.url), "utf8")).not.toMatch(/import .*RouteLine/);
  });

  it("requires a unit for every example value (compile-time guard)", () => {
    // @ts-expect-error exampleUnit is required: a bare number is rejected
    const bare = <ToolCard href="/x" title="T" benefit="b" exampleLabel="l" exampleValue="5" />;
    expect(bare).toBeTruthy();
  });
});
