import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "./Card";
import { CARD_LINK, CARD_LINKED, INLINE_LINK, TAB_PRESSED } from "./card-link";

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

describe("INLINE_LINK", () => {
  it("keeps the touch-target and link styling classes in one place", () => {
    expect(INLINE_LINK).toContain("min-h-10");
    expect(INLINE_LINK).toContain("pointer-coarse:min-h-11");
    expect(INLINE_LINK).toContain("text-accent underline");
  });
});

describe("pressed feedback", () => {
  it("tints linked cards and nav tabs on touch only", () => {
    expect(CARD_LINKED).toContain("pointer-coarse:has-[a:active]:bg-lane");
    expect(TAB_PRESSED).toContain("pointer-coarse:active:");
  });
});
