import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StepButton, TextButton } from "./StepButton";

describe("StepButton", () => {
  it("is a type=button with the given label and a touch-sized target", () => {
    const html = renderToStaticMarkup(<StepButton direction="next" aria-label="Next day" />);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Next day"');
    expect(html).toContain("pointer-coarse:min-h-11");
    expect(html).not.toContain("rotate-180");
  });

  it("mirrors the chevron for prev", () => {
    expect(renderToStaticMarkup(<StepButton direction="prev" aria-label="Previous day" />)).toContain("rotate-180");
  });
});

describe("TextButton", () => {
  it("defaults to the accent tone and type=button", () => {
    const html = renderToStaticMarkup(<TextButton>Why</TextButton>);
    expect(html).toContain('type="button"');
    expect(html).toContain("text-accent");
    expect(html).toContain("pointer-coarse:min-h-11");
  });

  it("muted tone is underlined and passes extra classes through", () => {
    const html = renderToStaticMarkup(<TextButton tone="muted" className="self-start">Dismiss</TextButton>);
    expect(html).toContain("text-muted underline");
    expect(html).toContain("self-start");
  });
});
