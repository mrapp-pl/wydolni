import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { seriousViolations } from "@/test/axe";

let query = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query) }));

import { Metronome } from "./Metronome";

describe("Metronome", () => {
  it("defaults to 170 steps per minute with a Start button and a live region", () => {
    query = "";
    const html = renderToStaticMarkup(<Metronome />);
    expect(html).toContain('value="170"');
    expect(html).toContain("Jeden krok co 353 ms");
    expect(html).toContain("Start");
    expect(html).toContain('aria-live="polite"');
  });

  it("reads a valid bpm from the URL and ignores an invalid one", () => {
    query = "bpm=180";
    expect(renderToStaticMarkup(<Metronome />)).toContain('value="180"');
    query = "bpm=999";
    expect(renderToStaticMarkup(<Metronome />)).toContain('value="170"');
  });

  it("has no serious axe violations", async () => {
    query = "";
    expect(await seriousViolations(<Metronome />)).toEqual([]);
  });
});
