import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ErrorSummary, InlineError, focusFirstInvalid } from "./FormErrors";

describe("focusFirstInvalid", () => {
  it("ustawia fokus na pierwszym błędnym polu", () => {
    const el = { scrollIntoView: vi.fn(), focus: vi.fn() };
    const root = { querySelector: vi.fn(() => el) };
    expect(focusFirstInvalid(root as never)).toBe(el);
    expect(root.querySelector).toHaveBeenCalledWith('[aria-invalid="true"],[data-invalid="true"]');
    expect(el.scrollIntoView).toHaveBeenCalled();
    expect(el.focus).toHaveBeenCalled();
  });

  it("płynne przewijanie tylko bez „ogranicz ruch” (WCAG 2.3.3)", () => {
    const run = (reduce: boolean) => {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: reduce }) });
      const el = { scrollIntoView: vi.fn(), focus: vi.fn() };
      focusFirstInvalid({ querySelector: () => el } as never);
      vi.unstubAllGlobals();
      return el.scrollIntoView.mock.calls[0]?.[0];
    };
    expect(run(false)).toMatchObject({ behavior: "smooth" });
    expect(run(true)).toMatchObject({ behavior: "auto" });
  });

  it("bez błędnego pola albo kontenera nic nie robi", () => {
    expect(focusFirstInvalid({ querySelector: () => null } as never)).toBeNull();
    expect(focusFirstInvalid(null)).toBeNull();
  });
});

describe("ErrorSummary", () => {
  it("ogłasza liczbę błędów z odmianą", () => {
    expect(renderToStaticMarkup(<ErrorSummary count={1} />)).toContain("Popraw 1 pole");
    expect(renderToStaticMarkup(<ErrorSummary count={2} />)).toContain("Popraw 2 pola");
    expect(renderToStaticMarkup(<ErrorSummary count={5} />)).toContain("Popraw 5 pól");
    expect(renderToStaticMarkup(<ErrorSummary count={1} />)).toContain('role="alert"');
  });

  it("bez błędów nie renderuje nic", () => {
    expect(renderToStaticMarkup(<ErrorSummary count={0} />)).toBe("");
  });
});

describe("InlineError", () => {
  it("ogłasza błąd czytnikowi ekranu", () => {
    const html = renderToStaticMarkup(<InlineError>Podaj liczbę</InlineError>);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Podaj liczbę");
  });
});
