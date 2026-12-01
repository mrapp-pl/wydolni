import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "./Card";
import { CARD_LINK, CARD_LINKED } from "./card-link";

describe("card-link", () => {
  it("rozciąga jedyny link karty na całą kartę (cel dotyku ≥ 24 px)", () => {
    const html = renderToStaticMarkup(
      <Card as="div" className={CARD_LINKED}>
        <h2>
          <a href="/x" className={CARD_LINK}>
            Tytuł
          </a>
        </h2>
      </Card>,
    );
    expect(html).toContain("relative");
    expect(html).toContain("after:absolute");
    expect(html).toContain("after:inset-0");
    expect(html.match(/<a /g)).toHaveLength(1);
  });
});
