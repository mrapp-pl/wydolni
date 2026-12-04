import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PredictCalc } from "./PredictCalc";

describe("PredictCalc", () => {
  const html = renderToStaticMarkup(<PredictCalc />);
  it("offers the second result as a collapsed disclosure inside the form", () => {
    expect(html).toContain("Dodaj drugi wynik");
    expect(html).toContain("Drugi wynik: dystans");
    expect(html).not.toMatch(/<details[^>]*\sopen/);
  });
  it("shows no cross-check table until both results are filled in", () => {
    expect(html).not.toContain("Sprawdzenie na dwóch wynikach");
  });
});
