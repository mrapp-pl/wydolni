import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GarminImportCard } from "./GarminImportCard";

describe("GarminImportCard", () => {
  it("renders the explanation and a file picker, and shows no confirm button before a preview exists", () => {
    const html = renderToStaticMarkup(<GarminImportCard />);
    expect(html).toContain("nigdzie nie wysyłane");
    expect(html).toContain("Wybierz pliki");
    expect(html).toContain('data-testid="garmin-file-input"');
    expect(html).not.toContain("Zapisz ");
  });
});
