import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(__dirname, "PlanView.tsx"), "utf8");
const strip = source.slice(source.indexOf('t("plan.week.numbers")'), source.indexOf('t("plan.week.available.label")'));

describe("weekly numbers strip on narrow phones", () => {
  it("uses three columns below 400 px and five from 400 px", () => {
    expect(strip).toContain("grid-cols-3");
    expect(strip).toContain("min-[400px]:grid-cols-5");
  });

  it("never truncates labels or values with an ellipsis", () => {
    expect(strip).not.toContain("truncate");
  });
});
