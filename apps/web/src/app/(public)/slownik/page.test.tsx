import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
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
