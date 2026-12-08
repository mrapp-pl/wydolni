import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formPredictions } from "@wydolni/core/form-predictions";
import { FormPredictionsCard } from "./FormPredictionsCard";

describe("FormPredictionsCard", () => {
  it("renders nothing without predictions", () => {
    expect(renderToStaticMarkup(<FormPredictionsCard predictions={[]} />)).toBe("");
  });
  it("shows a range, its basis and confidence, never 4:60", () => {
    const rows = [{ id: "a", local_date: "2026-12-01", started_at: "2026-12-01T08:00:00Z", sport: "run" as const, distance_m: 10000, duration_s: 3000 }];
    const html = renderToStaticMarkup(<FormPredictionsCard predictions={formPredictions(rows, "2026-12-08")} />);
    expect(html).toContain("Co możesz pobiec teraz");
    expect(html).toContain("na podstawie biegu 10 km");
    expect(html).toContain("pewność: wysoka");
    expect(html).not.toContain(":60");
  });
});
