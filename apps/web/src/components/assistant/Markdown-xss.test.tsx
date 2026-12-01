import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HTML_PAYLOADS, LIVE_EVENT_ATTR } from "@/lib/xss-payloads";
import { Markdown } from "./Markdown";

// Odpowiedź modelu jest niezaufana (może powtórzyć tekst z wklejonych notatek): ma być tekstem, nie HTML-em.
describe("Markdown asystenta: ładunki XSS", () => {
  it.each(HTML_PAYLOADS.map((p) => [p] as const))("%s zostaje tekstem w akapicie, nagłówku, liście i tabeli", (payload) => {
    const md = `${payload}\n\n# ${payload}\n\n- ${payload}\n\n**${payload}** \`${payload}\`\n\n| a | b |\n|---|---|\n| ${payload} | x |`;
    const html = renderToStaticMarkup(<Markdown text={md} />);
    expect(html).not.toMatch(/<(script|img|svg|iframe)\b/i);
    expect(html).not.toMatch(LIVE_EVENT_ATTR);
    expect(html).toContain("&lt;");
  });

  it("linki Markdown nie powstają (brak <a>), więc javascript: nie ma gdzie trafić", () => {
    const html = renderToStaticMarkup(<Markdown text={'[klik](javascript:alert(1))\n\n<a href="javascript:alert(1)">x</a>'} />);
    expect(html).not.toMatch(/<a\b/i);
    expect(html).not.toMatch(/<[^>]*href=/i);
  });
});
