// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GelsCalc } from "./GelsCalc";
import { PaceCalc } from "./PaceCalc";
import { PredictCalc } from "./PredictCalc";
import { TrainingPacesCalc } from "./TrainingPacesCalc";

// Rarely used inputs sit under a disclosure that is closed in the server HTML (decision 3); the fields stay in the DOM.
describe("calculator advanced options", () => {
  it.each([
    ["pace", PaceCalc],
    ["predict", PredictCalc],
    ["trainingPaces", TrainingPacesCalc],
    ["gels", GelsCalc],
  ] as const)("%s: one closed disclosure labelled 'Więcej opcji'", (_id, Calc) => {
    const html = renderToStaticMarkup(<Calc />);
    expect(html).toContain("Więcej opcji");
    expect(html).toMatch(/<details(?![^>]*\bopen\b)/);
  });
});
