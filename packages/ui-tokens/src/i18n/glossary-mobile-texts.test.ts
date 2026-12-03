import { describe, expect, it } from "vitest";
import { t, tp } from "./index";

// The mobile glossary screen (apps/mobile/src/components/glossary/GlossaryList.tsx) reuses the web glossary texts.
const KEYS = ["name", "filterLabel", "filterEmpty", "alsoKnownAs"] as const;

describe("mobile glossary texts", () => {
  it.each(KEYS)("has a non-empty text for %s", (key) => {
    const text = t(`calc.glossary.${key}`);
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toBe(`calc.glossary.${key}`);
  });

  it("pluralises the result count", () => {
    expect(tp("calc.glossary.filterCount", 1)).toBe("1 hasło");
    expect(tp("calc.glossary.filterCount", 3)).toBe("3 hasła");
    expect(tp("calc.glossary.filterCount", 113)).toBe("113 haseł");
  });
});
