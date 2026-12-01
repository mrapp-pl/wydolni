import axe from "axe-core";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

export type A11yViolation = { id: string; impact: string; nodes: string[] };

/**
 * Renderuje komponent do HTML i sprawdza go axe-core w jsdom. Zwraca naruszenia klasy serious/critical.
 * jsdom nie liczy układu ani CSS, więc reguły wymagające stylów (kontrast) są wyłączone — kontrast pilnują tokeny.
 */
export async function seriousViolations(element: ReactElement): Promise<A11yViolation[]> {
  const dom = new JSDOM(`<!doctype html><html lang="pl"><head><title>Test</title></head><body><main>${renderToStaticMarkup(element)}</main></body></html>`, {
    runScripts: "outside-only",
  });
  dom.window.eval(axe.source);
  const results = (await dom.window.eval(
    `axe.run(document, { rules: { "color-contrast": { enabled: false } }, resultTypes: ["violations"] })`,
  )) as axe.AxeResults;
  dom.window.close();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, impact: String(v.impact), nodes: v.nodes.map((n) => n.html) }));
}
