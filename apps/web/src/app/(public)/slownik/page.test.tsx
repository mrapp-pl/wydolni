import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@wydolni/core/glossary";
import { GLOSSARY_SUGGEST_URL } from "@/lib/feedback-links";
import Page from "./page";

describe("/slownik suggest block", () => {
  const html = renderToStaticMarkup(<Page />);

  it("links to the idea template in a new tab with screen-reader text and a 44px target", () => {
    expect(html).toContain(`href="${GLOSSARY_SUGGEST_URL.replace(/&/g, "&amp;")}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("sr-only");
    expect(html).toContain("min-h-11");
  });

  it("is hidden in print", () => {
    expect(html).toMatch(/<section[^>]*print:hidden[^>]*>[\s\S]*Zgłoś brakujące hasło/);
  });
});

describe("/slownik filter", () => {
  const html = renderToStaticMarkup(<Page />);

  it("has a labelled filter input and keeps the full list in the HTML", () => {
    expect(html).toMatch(/<label[^>]*for="[^"]+"[^>]*>Szukaj hasła/);
    expect(html).toContain('type="search"');
    expect(html).toContain("Półmaraton");
    expect(html).toContain("Ściana maratońska");
  });

  it("shows aliases as visible text", () => {
    expect(html).toContain("Także:");
    expect(html).toMatch(/Także:[^<]*bonk/);
    expect(html).toMatch(/Także:[^<]*personal best/);
  });
});

describe("/slownik structured data", () => {
  const html = renderToStaticMarkup(<Page />);

  it("has a DefinedTermSet with one DefinedTerm per glossary entry, and a breadcrumb", () => {
    expect(html).toContain('"@type":"DefinedTermSet"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html.split('"@type":"DefinedTerm"').length - 1).toBe(GLOSSARY.length);
  });
});
