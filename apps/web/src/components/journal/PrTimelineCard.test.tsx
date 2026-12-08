import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RecordActivity } from "@wydolni/core/records";
import { PrTimelineCard } from "./PrTimelineCard";

const run = (id: string, date: string, duration_s: number, extra: Partial<RecordActivity> = {}): RecordActivity => ({
  id, local_date: date, started_at: `${date}T07:00:00Z`, sport: "run", distance_m: 5000, duration_s, ...extra,
});

describe("PrTimelineCard", () => {
  it("lists improving 5 km results and skips Strava", () => {
    const html = renderToStaticMarkup(<PrTimelineCard activities={[run("a", "2025-01-01", 1600), run("b", "2026-01-01", 1500), run("s", "2026-02-01", 1000, { source: "strava" })]} />);
    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html).not.toContain("16:40");
  });
  it("explains what data is needed when there is no line", () => {
    expect(renderToStaticMarkup(<PrTimelineCard activities={[run("a", "2025-01-01", 1600)]} />)).toContain("dwa biegi");
  });
});
