import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { seriousViolations } from "@/test/axe";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("km=10&cel=hm&do=2099-01-04") }));

import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { ResolutionTool } from "./ResolutionTool";

const messages = pickMessages(["plany.resolution"]);

describe("ResolutionTool", () => {
  it("z adresu odczytuje cel i pokazuje oś w tabeli z nagłówkami", () => {
    const html = renderToStaticMarkup(<ResolutionTool messages={messages} />);
    expect(html).toContain("Twoja oś");
    expect(html).toContain('<option value="hm" selected');
    expect(html).toContain('scope="col"');
    expect(html).toContain("nie porada medyczna");
    expect(html).toContain('href="/plan-na-cel"');
  });

  it("błąd walidacji (termin za blisko) jest ogłaszany jako alert (#1406)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 2, 12) });
    vi.resetModules();
    vi.doMock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("km=10&cel=hm&do=2026-12-03") }));
    const { ResolutionTool: Tool } = await import("./ResolutionTool");
    const html = renderToStaticMarkup(<Tool messages={messages} />);
    vi.useRealTimers();
    expect(html).toMatch(/<p role="alert" class="text-md text-bad">/);
  });

  it("linki „Co dalej” mają obszar dotyku min. 44 px (#1353)", () => {
    const html = renderToStaticMarkup(<ResolutionTool messages={messages} />);
    for (const href of ["/plan-na-cel", "/kalkulatory/cel-roczny"]) {
      const tag = html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`))?.[0] ?? "";
      expect(tag, href).toContain("min-h-11");
    }
  });

  it("formularz nie ma naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(<ResolutionTool messages={messages} />)).toEqual([]);
  });
});
