import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";


import { CourseCard } from "./CourseCard";

// #2230: the course-vs-training line ends with a link to the journal with the hilly filter on.
const base = { raceId: "r1", distanceKm: 21.1, course: undefined, profile: null, courseS: null, intakes: [], aidStationsKm: [], intakeLabel: () => "", onChanged: () => {} };

describe("CourseCard: hilly runs link", () => {
  it("links to /app/dziennik?teren=pagorkowate after the comparison line", () => {
    const html = renderToStaticMarkup(<CourseCard {...base} vsTraining={{ coursePerKm: 24, avgPerKm: 6, maxPerKm: 14, runs: 9 }} />);
    expect(html).toContain('href="/app/dziennik?teren=pagorkowate"');
    expect(html).toContain(t("races.course.hillyRuns"));
  });

  it("is absent when the comparison line is not shown", () => {
    const html = renderToStaticMarkup(<CourseCard {...base} />);
    expect(html).not.toContain("teren=pagorkowate");
    expect(html).not.toContain(t("races.course.hillyRuns"));
  });
});
