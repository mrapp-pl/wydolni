import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let query = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query) }));

import { RunWalkTimer } from "./RunWalkTimer";

describe("RunWalkTimer", () => {
  it("startuje od rozgrzewki etapu 1 z przyciskiem Start i regionem aria-live", () => {
    query = "";
    const html = renderToStaticMarkup(<RunWalkTimer />);
    expect(html).toContain("Rozgrzewka: szybki marsz");
    expect(html).toContain("5:00");
    expect(html).toContain("Start");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("print:hidden");
  });

  it("etap z adresu; zły parametr wraca do etapu 1", () => {
    query = "e=4";
    expect(renderToStaticMarkup(<RunWalkTimer />)).toMatch(/<option[^>]*value="4"[^>]*selected|selected[^>]*value="4"/);
    query = "e=77";
    expect(renderToStaticMarkup(<RunWalkTimer />)).toMatch(/<option[^>]*value="1"[^>]*selected|selected[^>]*value="1"/);
  });

  it("odliczanie to role=timer (bez ogłoszeń co sekundę), a postęp ma aria-valuetext z czasem", () => {
    query = "";
    const html = renderToStaticMarkup(<RunWalkTimer />);
    expect(html).toMatch(/<p[^>]*role="timer"[^>]*aria-live="off"[^>]*>5:00<\/p>/);
    expect(html).toContain('aria-valuetext="do końca etapu 5:00"');
  });
});
