import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/Button";

// Przycisk „Drukuj” w kalkulatorze tempa korzysta ze wspólnego Button: 44 px na dotyku.
describe("przycisk Drukuj (Button sm)", () => {
  it("ma cel dotykowy 44 px i jest ukryty przy druku", () => {
    const html = renderToStaticMarkup(
      <Button variant="secondary" size="sm" className="self-start print:hidden">
        Drukuj
      </Button>,
    );
    expect(html).toContain("pointer-coarse:min-h-11");
    expect(html).toContain("print:hidden");
  });
});
