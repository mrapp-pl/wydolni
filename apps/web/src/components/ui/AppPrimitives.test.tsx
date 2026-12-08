import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MacroBars } from "./MacroBars";
import { ProgressRing } from "./ProgressRing";
import { QuickLogRow } from "./QuickLogRow";
import { RangeValue } from "./RangeValue";
import { SyncBadge } from "./SyncBadge";

describe("ProgressRing", () => {
  const stateLabel = { met: "na celu", over: "ponad cel" };
  it("is an image with a full text alternative and decorative centre", () => {
    const html = renderToStaticMarkup(
      <ProgressRing domain="food" value={1800} target={2400} label="Kalorie: 1800 z 2400 kcal">
        1800
      </ProgressRing>,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Kalorie: 1800 z 2400 kcal"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("stroke-food");
    expect(html).not.toContain("ponad cel");
  });
  it("prints the state word with an icon when over the target, plus a second lap", () => {
    const html = renderToStaticMarkup(<ProgressRing domain="food" value={3000} target={2000} label="x" stateLabel={stateLabel} />);
    expect(html).toContain("ponad cel");
    expect(html).toContain("stroke-ink");
  });
  it("draws no arc at zero and no state without a target", () => {
    const html = renderToStaticMarkup(<ProgressRing domain="move" value={0} target={0} label="x" stateLabel={stateLabel} />);
    expect(html).not.toContain("stroke-move\"");
    expect(html).not.toContain("na celu");
  });
});

describe("MacroBars", () => {
  it("puts the number next to its target and marks excess with a word", () => {
    const html = renderToStaticMarkup(
      <MacroBars
        ariaLabel="Makroskładniki"
        overLabel="ponad cel"
        bars={[
          { key: "p", label: "Białko", value: 90, target: 120, unit: "g" },
          { key: "c", label: "Węglowodany", value: 300, target: 250, unit: "g" },
          { key: "f", label: "Tłuszcz", value: 40, unit: "g" },
        ]}
      />,
    );
    expect(html).toContain("90 / 120 g");
    expect(html).toContain("ponad cel");
    expect(html.match(/role="progressbar"/g)).toHaveLength(2);
    expect(html).toContain("40 g");
  });
});

describe("MacroBars targetText", () => {
  it("prints the override text but keeps the bar on the numeric target", () => {
    const html = renderToStaticMarkup(
      <MacroBars ariaLabel="x" overLabel="ponad" bars={[{ key: "c", label: "Węglowodany", value: 100, target: 250, targetText: "250–300", unit: "g" }]} />,
    );
    expect(html).toContain("100 / 250–300 g");
    expect(html).toContain('aria-valuemax="250"');
  });
});

describe("RangeValue", () => {
  it("shows a range with the source and confidence", () => {
    const html = renderToStaticMarkup(<RangeValue low={420} high={560} unit="kcal" source="ze zdjęcia" confidence="pewność: średnia" />);
    expect(html).toContain("≈ 420–560");
    expect(html).toContain("ze zdjęcia · pewność: średnia");
  });
});

describe("SyncBadge", () => {
  const labels = { synced: "Zsynchronizowano", queued: (n: number) => `Czeka: ${n}`, offline: "Offline" };
  it("is silent when synced, unless asked", () => {
    expect(renderToStaticMarkup(<SyncBadge state="synced" labels={labels} />)).toBe("");
    expect(renderToStaticMarkup(<SyncBadge state="synced" labels={labels} showSynced />)).toContain("Zsynchronizowano");
  });
  it("always has a word and an icon when not synced", () => {
    const q = renderToStaticMarkup(<SyncBadge state="queued" queued={3} labels={labels} />);
    expect(q).toContain("Czeka: 3");
    expect(q).toContain("<svg");
    expect(renderToStaticMarkup(<SyncBadge state="offline" labels={labels} />)).toContain("Offline");
  });
});

describe("QuickLogRow", () => {
  it("renders 44 px links with a word each inside a labelled nav", () => {
    const html = renderToStaticMarkup(
      <QuickLogRow ariaLabel="Szybkie dodawanie" actions={[{ key: "w", label: "Woda", icon: <i />, href: "/app/zywienie" }]} />,
    );
    expect(html).toContain('aria-label="Szybkie dodawanie"');
    expect(html).toContain("min-h-11");
    expect(html).toContain("Woda");
  });
  it("fades the right edge on the phone so a half-cut chip reads as 'scrolls', and not at sm+", () => {
    const html = renderToStaticMarkup(<QuickLogRow ariaLabel="x" actions={[{ key: "w", label: "Woda", icon: <i />, href: "/" }]} />);
    expect(html).toContain("mask-image:linear-gradient");
    expect(html).toContain("sm:[mask-image:none]");
  });
});
