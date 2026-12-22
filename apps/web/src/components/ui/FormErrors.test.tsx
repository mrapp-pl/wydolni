import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { sources } from "@/test/sources";
import { ErrorSummary, InlineError, focusFirstInvalid, focusInvalidSoon } from "./FormErrors";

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

describe("focusInvalidSoon (#2244)", () => {
  it("waits for the render with the errors, then focuses the first invalid field", () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => frames.push(cb));
    const el = { scrollIntoView: vi.fn(), focus: vi.fn() };
    let invalid = false;
    focusInvalidSoon({ querySelector: () => (invalid ? el : null) } as never);
    expect(el.focus).not.toHaveBeenCalled();
    invalid = true; // React rendered the errors in the meantime
    frames.forEach((run) => run());
    expect(el.focus).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("every form that shows its errors only after a try to save moves focus to them", () => {
    const missing = sources(join(process.cwd(), "src/components"), { tsxOnly: true }).filter((path) => {
      const src = readFileSync(path, "utf8");
      const tries = src.split("setSubmitted(true)").length - 1;
      const handled = src.split(/focusInvalidSoon\(|[^a-zA-Z]attempt\(\)/).length - 1;
      return tries > handled;
    });
    expect(missing).toEqual([]);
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
