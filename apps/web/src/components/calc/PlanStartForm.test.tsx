import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanStartForm, type PlanStartLabels } from "./PlanStartForm";

const labels: PlanStartLabels = {
  raceDate: "Race date",
  raceDateHint: "Hint",
  dateError: "Enter a later date",
  resultLine: "({weeks} weeks): first Monday {date}.",
  fits: "fits",
  tooLate: "too late",
  names: { "5-km": "5 km", "10-km": "10 km", polmaraton: "Half", maraton: "Marathon" },
};

describe("PlanStartForm", () => {
  it("renders a labelled date input with a hint and no result before a date is entered", () => {
    const html = renderToStaticMarkup(<PlanStartForm labels={labels} plans={[{ slug: "5-km", weeks: 10 }]} />);
    expect(html).toContain('type="date"');
    expect(html).toContain('for="plan-weeks-race"');
    expect(html).toContain('aria-describedby="plan-weeks-hint"');
    expect(html).not.toContain("first Monday");
    expect(html).not.toContain('role="alert"');
  });
});
