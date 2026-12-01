import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MonthView } from "./PlanView";

describe("MonthView a11y (#1170)", () => {
  const html = renderToStaticMarkup(<MonthView data={{ days: [], executed: [] }} today="2026-12-03" month="2026-12" onPick={() => undefined} />);

  it("tabela ma nazwę z miesiącem", () => {
    expect(html).toContain('aria-label="grudzień 2026"');
  });

  it("tylko dzisiejszy dzień ma aria-current=date", () => {
    expect(html.match(/aria-current="date"/g)?.length).toBe(1);
    expect(html).toMatch(/aria-label="3 grudnia[^"]*"[^>]*aria-current="date"/);
  });

  it("dni spoza miesiąca nie są przyciemniane przez opacity (kontrast tekstu)", () => {
    expect(html).not.toContain("opacity-");
    expect(html).toContain("bg-lane");
  });
});
