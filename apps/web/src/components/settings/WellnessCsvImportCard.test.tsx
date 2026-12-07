import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WellnessCsvImportCard } from "./WellnessCsvImportCard";

describe("WellnessCsvImportCard", () => {
  it("renders the explanation and a file picker, and shows no confirm button before a preview exists", () => {
    const html = renderToStaticMarkup(<WellnessCsvImportCard />);
    expect(html).toContain("nigdzie nie wysyłany");
    expect(html).toContain("Wybierz plik CSV");
    expect(html).toContain('data-testid="wellness-csv-input"');
    expect(html).not.toContain("Zapisz ");
  });
});
