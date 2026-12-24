// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { TRENDS_SECTIONS } from "@wydolni/core/trends-sections";
import { TrendsSectionChips, trendsSectionId } from "./TrendsSections";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Trends sections (#2168)", () => {
  it("lists one chip per shown section as an in-page link inside a named nav", () => {
    const html = renderToStaticMarkup(<TrendsSectionChips sections={["week", "weight", "charts"]} />);
    expect(html).toContain('<nav aria-label="Sekcje trendów">');
    expect(html).toContain('href="#trendy-week"');
    expect(html).toContain('href="#trendy-charts"');
    expect(html).not.toContain("#trendy-sleep");
    expect(html.match(/<a /g)).toHaveLength(3);
  });

  it("hides the row when there is only one section", () => {
    expect(renderToStaticMarkup(<TrendsSectionChips sections={["week"]} />)).toBe("");
  });

  it("moves focus to the section heading after the jump", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () =>
      root.render(
        <>
          <TrendsSectionChips sections={["week", "sleep"]} />
          <SectionTitle id={trendsSectionId("sleep")} size="lg" focusable>
            Sen
          </SectionTitle>
        </>,
      ),
    );
    const link = [...host.querySelectorAll("a")].find((a) => a.textContent === "Sen i regeneracja")!;
    await act(async () => link.click());
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(document.activeElement?.id).toBe("trendy-sleep");
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
    await act(async () => root.unmount());
    host.remove();
  });

  it("gives every section a heading on the screen, in the §5.5 order", () => {
    const src = readFileSync(join(__dirname, "TrendsScreen.tsx"), "utf8");
    const at = TRENDS_SECTIONS.map((s) => src.indexOf(`trendsSectionId("${s}")`));
    expect(at.every((i) => i > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // the week notes open the page, charts close it
    expect(src.indexOf('data-testid="week-observations"')).toBeGreaterThan(at[0]!);
    expect(src.indexOf('data-testid="week-observations"')).toBeLessThan(at[1]!);
    expect(src.indexOf("{charts.filter(")).toBeGreaterThan(at.at(-1)!);
  });
});
