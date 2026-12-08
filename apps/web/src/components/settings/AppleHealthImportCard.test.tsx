import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppleHealthImportCard } from "./AppleHealthImportCard";

describe("AppleHealthImportCard", () => {
  it("renders the explanation and a file picker, and shows no confirm button before a preview exists", () => {
    const html = renderToStaticMarkup(<AppleHealthImportCard />);
    expect(html).toContain("nigdzie nie wysyłany");
    expect(html).toContain("Wybierz plik eksportu");
    expect(html).toContain('data-testid="apple-file-input"');
    expect(html).not.toContain("Zapisz ");
  });
});
