import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DangerPanel } from "./DangerPanel";

describe("DangerPanel", () => {
  it("renders a div with the shared danger surface and passes aria props", () => {
    const html = renderToStaticMarkup(
      <DangerPanel role="alertdialog" aria-label="Potwierdź">
        treść
      </DangerPanel>,
    );
    expect(html).toMatch(/^<div /);
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain("rounded-card border border-bad bg-bad-soft");
  });

  it("can render as a form and appends custom classes", () => {
    const html = renderToStaticMarkup(
      <DangerPanel as="form" className="gap-4">
        x
      </DangerPanel>,
    );
    expect(html).toMatch(/^<form /);
    expect(html).toContain("gap-4");
  });
});
