import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RecordActivity } from "@wydolni/core/records";
import { FormPredictionsCard } from "./FormPredictionsCard";

const run = (id: string, date: string, extra: Partial<RecordActivity> = {}): RecordActivity => ({
  id, local_date: date, started_at: `${date}T07:00:00Z`, sport: "run", distance_m: 5000, duration_s: 1500, ...extra,
});

describe("FormPredictionsCard", () => {
  it("shows ranges with confidence for a recent run", () => {
    const html = renderToStaticMarkup(<FormPredictionsCard activities={[run("a", "2026-12-20")]} today="2026-12-26" />);
    expect(html).toContain('data-testid="form-predictions"');
    expect(html).toContain("10 km");
    expect(html).toContain("pewność");
    expect(html).toContain("nie obietnica");
  });
  it("renders nothing without a recent run", () => {
    expect(renderToStaticMarkup(<FormPredictionsCard activities={[run("a", "2026-01-01")]} today="2026-12-26" />)).toBe("");
  });
  it("never uses Strava activities", () => {
    expect(renderToStaticMarkup(<FormPredictionsCard activities={[run("s", "2026-12-20", { source: "strava" })]} today="2026-12-26" />)).toBe("");
  });
});
