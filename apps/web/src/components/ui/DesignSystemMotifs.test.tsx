import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BigNumber } from "./BigNumber";
import { PaceRhythm, paceRhythmBars } from "./PaceRhythm";
import { Section } from "./Section";
import { Stat, StatGrid } from "./Stat";
import { TrackLanes } from "./TrackLanes";

describe("BigNumber", () => {
  it("renders tabular bold value with a muted unit; sizes differ", () => {
    const hero = renderToStaticMarkup(<BigNumber value="5:00" unit="/km" size="hero" />);
    expect(hero).toContain("tabular-nums");
    expect(hero).toContain("text-muted");
    expect(hero).toContain("wide:text-[4.5rem]");
    expect(renderToStaticMarkup(<BigNumber value="12" size="tile" />)).not.toContain("text-muted");
    expect(renderToStaticMarkup(<BigNumber value="12" />)).toContain("text-[2rem]");
  });
});

describe("Stat", () => {
  it("shows label, number with unit and hint; icon chip is decorative", () => {
    const html = renderToStaticMarkup(<Stat label="Ten tydzień" value="32,5" unit="km" hint="plan: 40 km" icon={<i />} tone="move" />);
    expect(html).toContain("Ten tydzień");
    expect(html).toContain("32,5");
    expect(html).toContain("km");
    expect(html).toContain("plan: 40 km");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("bg-move-soft");
  });
  it("StatGrid lays tiles out 2 / 4 columns", () => {
    expect(renderToStaticMarkup(<StatGrid>x</StatGrid>)).toContain("grid-cols-2");
  });
});

describe("Section", () => {
  it("has an H2, optional lead and action", () => {
    const html = renderToStaticMarkup(<Section title="Dziś" lead="Krótko" action={<a href="/x">Więcej</a>}>treść</Section>);
    expect(html).toContain("<h2");
    expect(html).toContain("Krótko");
    expect(html).toContain("Więcej");
    expect(renderToStaticMarkup(<Section title="A">b</Section>)).not.toContain("max-w-prose");
  });
});

describe("PaceRhythm", () => {
  it("makes the fastest split the tallest and clamps slow/invalid ones", () => {
    const bars = paceRhythmBars([300, 310, 400, 0, Number.NaN], 32);
    expect(bars[0]).toBe(32);
    expect(bars[1]!).toBeLessThan(32);
    expect(bars[2]!).toBeLessThan(bars[1]!);
    expect(bars[3]).toBeCloseTo(32 * 0.35);
    expect(bars[4]).toBeCloseTo(32 * 0.35);
    expect(paceRhythmBars([], 32)).toEqual([]);
    expect(paceRhythmBars([0, 0], 32)).toEqual([11.2, 11.2]);
  });
  it("is decorative without a label and an image with one", () => {
    expect(renderToStaticMarkup(<PaceRhythm paces={[300, 310]} />)).toContain('aria-hidden="true"');
    const labelled = renderToStaticMarkup(<PaceRhythm paces={[300, 310]} label="Tempo na kolejnych kilometrach" />);
    expect(labelled).toContain('role="img"');
    expect(labelled).not.toContain("aria-hidden");
  });
});

describe("TrackLanes", () => {
  it("is decorative and clamps the lane count", () => {
    expect(renderToStaticMarkup(<TrackLanes />)).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<TrackLanes lanes={1} />).match(/<path/g)).toHaveLength(2);
    expect(renderToStaticMarkup(<TrackLanes lanes={99} />).match(/<path/g)).toHaveLength(8);
  });
});

describe("HubHeader decor and page EmptyState", () => {
  it("draws track lanes only on request, hidden from assistive tech and print", async () => {
    const { HubHeader } = await import("./HubHeader");
    expect(renderToStaticMarkup(<HubHeader title="A" />)).not.toContain("<svg");
    const html = renderToStaticMarkup(<HubHeader title="A" decor />);
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("print:hidden");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("page variant has a heading level 2, never an h1, and keeps the action", async () => {
    const { EmptyState } = await import("./EmptyState");
    const html = renderToStaticMarkup(<EmptyState variant="page" icon="journal" title="Tytuł" text="Opis" action={<a href="/x">Akcja</a>} />);
    expect(html).toContain("<h2");
    expect(html).not.toContain("<h1");
    expect(html).toContain('href="/x"');
    expect(html).toContain("<svg");
    expect(renderToStaticMarkup(<EmptyState icon="journal" text="Opis" />)).not.toContain("<h2");
  });

  it("compact EmptyState announces itself only when `live` (filter results), never by default", async () => {
    const { EmptyState } = await import("./EmptyState");
    expect(renderToStaticMarkup(<EmptyState icon="search" text="Brak wyników" live />)).toContain('role="status"');
    expect(renderToStaticMarkup(<EmptyState icon="search" text="Brak wyników" />)).not.toContain("role=");
  });
});

describe("mobile motifs (View-based, no react-native-svg)", () => {
  const dir = new URL("../../../../mobile/src/components/ui/", import.meta.url);
  const read = (name: string) => readFileSync(new URL(name, dir), "utf8");
  it("RouteLine and TrackLanes are decorative and draw no SVG", () => {
    for (const name of ["RouteLine.tsx", "TrackLanes.tsx"]) {
      const src = read(name);
      expect(src).not.toMatch(/from "react-native-svg"/);
      expect(src).toContain("no-hide-descendants");
    }
  });
  it("RouteLine shares its geometry with the web motif", () => {
    expect(read("RouteLine.tsx")).toContain("@wydolni/ui-tokens/motifs");
  });
  it("EmptyState page variant needs a title and uses the lanes", () => {
    const src = read("EmptyState.tsx");
    expect(src).toMatch(/variant === "page" && title/);
    expect(src).toContain("<TrackLanes");
  });
});
