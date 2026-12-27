import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CourseCard } from "./CourseCard";

const base = { raceId: "r1", distanceKm: 21.1, course: undefined, profile: null, courseS: null, intakes: [], aidStationsKm: [], intakeLabel: () => "", onChanged: () => {} };

describe("CourseCard: course climb next to recent training (#2222)", () => {
  it("shows the facts line only when there is a comparison", () => {
    const html = renderToStaticMarkup(<CourseCard {...base} vsTraining={{ coursePerKm: 18, avgPerKm: 6, maxPerKm: 22, runs: 9 }} />).replaceAll("\u00a0", " ");
    expect(html).toContain("Trasa: 18 m w górę na km. Twoje biegi z ostatnich 8 tygodni: średnio 6 m/km, najwięcej 22 m/km (biegi z danymi o przewyższeniu: 9).");
    expect(renderToStaticMarkup(<CourseCard {...base} />)).not.toContain("w górę na km");
  });
});
