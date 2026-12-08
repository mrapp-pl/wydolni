import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatePage } from "./StatePage";

describe("StatePage", () => {
  it("renders one h1, the lead, actions and the track-lane motif", () => {
    const html = renderToStaticMarkup(<StatePage title="Brak sieci" lead="Spróbuj później." actions={<a href="/app">Wróć</a>} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Brak sieci");
    expect(html).toContain("Spróbuj później.");
    expect(html).toContain('href="/app"');
    expect(html).toContain("<svg");
    expect(html).not.toContain("role=");
  });

  it("hides the decorative mark from assistive tech and announces errors", () => {
    const html = renderToStaticMarkup(<StatePage alert mark="404" title="Nie ma takiej strony" />);
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/<p aria-hidden="true"[^>]*>404<\/p>/);
  });

  it("renders extra children under the actions", () => {
    const html = renderToStaticMarkup(
      <StatePage title="T" actions={<button>A</button>}>
        <nav>więcej</nav>
      </StatePage>,
    );
    expect(html.indexOf("<button")).toBeLessThan(html.indexOf("<nav"));
  });
});
