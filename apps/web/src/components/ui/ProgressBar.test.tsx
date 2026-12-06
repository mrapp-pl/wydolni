import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "./ProgressBar";

describe("ProgressBar", () => {
  it("exposes a named progressbar with a rounded value", () => {
    const html = renderToStaticMarkup(<ProgressBar fraction={0.456} label="Woda" domain="body" />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Woda"');
    expect(html).toContain('aria-valuenow="46"');
    expect(html).toContain("width:46%");
    expect(html).toContain("bg-body");
  });

  it("clips excess and bad input to a full or empty bar", () => {
    expect(renderToStaticMarkup(<ProgressBar fraction={2} label="x" />)).toContain('aria-valuenow="100"');
    expect(renderToStaticMarkup(<ProgressBar fraction={-1} label="x" />)).toContain('aria-valuenow="0"');
    expect(renderToStaticMarkup(<ProgressBar fraction={Number.NaN} label="x" />)).toContain('aria-valuenow="0"');
  });

  it("lets a status replace the area colour", () => {
    expect(renderToStaticMarkup(<ProgressBar fraction={0.9} label="x" status="warn" />)).toContain("bg-warn");
    expect(renderToStaticMarkup(<ProgressBar fraction={1} label="x" status="bad" />)).toContain("bg-bad");
  });
});
