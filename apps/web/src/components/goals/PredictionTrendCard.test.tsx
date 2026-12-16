import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { addDays } from "@wydolni/core/calendar";
import { predictionTrend } from "@wydolni/core/form-predictions";
import { PredictionTrendCard } from "./PredictionTrendCard";

const today = "2026-12-16";
const runs = [84, 70, 56, 42, 28, 14, 0].map((d, i) => ({ date: addDays(today, -d), distanceKm: 10, durationS: 10 * (300 - i * 5) }));

describe("PredictionTrendCard (#2188)", () => {
  it("renders nothing without a trend", () => {
    expect(renderToStaticMarkup(<PredictionTrendCard trend={null} />)).toBe("");
  });
  it("shows the from → to sentence formatted with the shared helper, and the chart", () => {
    const trend = predictionTrend(runs, today)!;
    const html = renderToStaticMarkup(<PredictionTrendCard trend={trend} />);
    expect(html).toContain("Przewidywany czas na 10 km:");
    expect(html).toMatch(/\d+:[0-5]\d → \d+:[0-5]\d/);
    expect(html).not.toMatch(/:60\b/);
    expect(html).toContain("<svg");
  });
});
