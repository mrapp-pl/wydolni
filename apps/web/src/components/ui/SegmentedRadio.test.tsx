import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SEGMENT_TRACK, SegmentedRadio, segmentClass } from "./SegmentedRadio";

const OPTIONS = [
  { value: "a", label: "Alfa" },
  { value: "b", label: "Beta" },
] as const;

describe("SegmentedRadio", () => {
  it("renders native radios with the selected one checked and filled with ink", () => {
    const html = renderToStaticMarkup(<SegmentedRadio label="G" value="b" options={OPTIONS} onChange={() => {}} name="g" />);
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).toContain('name="g"');
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html.match(/bg-ink/g)).toHaveLength(1);
    expect(html).toContain(SEGMENT_TRACK);
  });

  it("accepts no selection (null) without marking anything", () => {
    const html = renderToStaticMarkup(<SegmentedRadio label="G" value={null} options={OPTIONS} onChange={() => {}} />);
    expect(html).not.toContain("checked");
    expect(html).not.toContain("bg-ink");
  });

  it("keeps 44 px touch height and a visible focus ring on the label", () => {
    expect(segmentClass(false)).toContain("pointer-coarse:min-h-11");
    expect(renderToStaticMarkup(<SegmentedRadio label="G" value="a" options={OPTIONS} onChange={() => {}} />)).toContain("has-focus-visible:outline-accent");
  });
});

describe("SegmentedRadio label", () => {
  it("wraps the group in a fieldset with a visible or screen-reader-only legend", () => {
    const visible = renderToStaticMarkup(<SegmentedRadio label="Typ" value="a" options={OPTIONS} onChange={() => {}} />);
    const hidden = renderToStaticMarkup(<SegmentedRadio label="Typ" hideLabel value="a" options={OPTIONS} onChange={() => {}} />);
    expect(visible).toContain("<fieldset");
    expect(visible).toContain("<legend");
    expect(visible).not.toContain("sr-only\">Typ");
    expect(hidden).toContain('class="sr-only"');
  });
});

describe("no hand-rolled segmented track", () => {
  it.each(["calc/fields.tsx", "nutrition/ui.tsx", "site/ThemeSwitch.tsx", "plan/Segmented.tsx"])("%s uses the shared track", (file) => {
    const source = readFileSync(join(__dirname, "..", file), "utf8");
    expect(source).not.toMatch(/rounded-card bg-lane p-0\.5/);
  });
});

describe("no hand-rolled in-short box", () => {
  it.each(["blog/PostView.tsx", "../app/(public)/slownik/[slug]/page.tsx"])("%s uses InShort", (file) => {
    const source = readFileSync(join(__dirname, "..", file), "utf8");
    expect(source).toContain("<InShort");
    expect(source).not.toContain("bg-accent-soft p-4");
  });
});
