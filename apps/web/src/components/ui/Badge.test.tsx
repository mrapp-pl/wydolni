import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "./Badge";
import { ElevationProfile, elevationShape } from "./ElevationProfile";

describe("Badge", () => {
  it("is a pill span with tone classes and a text child", () => {
    const html = renderToStaticMarkup(<Badge tone="warn">Wymień</Badge>);
    expect(html).toContain("<span");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("bg-warn-soft text-warn");
    expect(html).toContain("Wymień");
  });
  it("supports xs size, area tones, outline and a decorative icon", () => {
    expect(renderToStaticMarkup(<Badge size="xs">a</Badge>)).toContain("text-xs");
    expect(renderToStaticMarkup(<Badge tone="rest">a</Badge>)).toContain("bg-rest-soft");
    expect(renderToStaticMarkup(<Badge tone="outline">a</Badge>)).toContain("border-line");
    expect(renderToStaticMarkup(<Badge icon={<i />}>a</Badge>)).toContain('aria-hidden="true"');
  });
  it("has plan-unit tones for race day, quality and long sessions", () => {
    expect(renderToStaticMarkup(<Badge tone="ink">a</Badge>)).toContain("bg-ink text-bg");
    expect(renderToStaticMarkup(<Badge tone="moveStrong">a</Badge>)).toContain("bg-move text-on-accent");
    expect(renderToStaticMarkup(<Badge tone="moveTint">a</Badge>)).toContain("bg-move/22 text-ink");
  });
  it("is re-exported from the plan UI kit (single implementation)", async () => {
    const plan = await import("@/components/plan/ui");
    expect(plan.Badge).toBe(Badge);
  });
});

describe("ElevationProfile", () => {
  it("computes min, max and total climb from samples", () => {
    const s = elevationShape([100, 120, 110, 140])!;
    expect(s.min).toBe(100);
    expect(s.max).toBe(140);
    expect(s.gain).toBe(50);
    expect(s.line.startsWith("M0 ")).toBe(true);
    expect(s.area.endsWith("Z")).toBe(true);
  });
  it("highest sample sits at the top, lowest at the bottom; flat route does not divide by zero", () => {
    const s = elevationShape([0, 10], 240, 48, 2)!;
    expect(s.line).toBe("M0 46 L240 2");
    expect(elevationShape([5, 5, 5])!.line).not.toContain("NaN");
  });
  it("ignores non-finite samples and needs at least two points", () => {
    expect(elevationShape([1])).toBeNull();
    expect(elevationShape([1, Number.NaN])).toBeNull();
    expect(renderToStaticMarkup(<ElevationProfile samples={[]} />)).toBe("");
  });
  it("is decorative without a label and an image with one", () => {
    expect(renderToStaticMarkup(<ElevationProfile samples={[1, 2, 3]} />)).toContain('aria-hidden="true"');
    const html = renderToStaticMarkup(<ElevationProfile samples={[1, 2, 3]} label="Profil wysokości" />);
    expect(html).toContain('role="img"');
    expect(html).toContain("Profil wysokości");
  });
});

describe("Badge wrapping", () => {
  it("stays on one line by default, and wraps when the caller asks for it", () => {
    expect(renderToStaticMarkup(<Badge>E1</Badge>)).toContain("whitespace-nowrap");
    const long = renderToStaticMarkup(<Badge className="whitespace-normal font-medium">Najdłuższy bieg: 15,6 km</Badge>);
    expect(long).toContain("whitespace-normal");
    expect(long).not.toContain("whitespace-nowrap");
  });
});
