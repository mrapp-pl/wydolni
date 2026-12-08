import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Field } from "@/components/ui/Field";

describe("Enter key hint on numeric fields", () => {
  it("defaults to next and can be overridden with done on the last field", () => {
    expect(renderToStaticMarkup(<Field label="A" numeric />)).toContain('enterKeyHint="next"');
    expect(renderToStaticMarkup(<Field label="B" numeric enterKeyHint="done" />)).toContain('enterKeyHint="done"');
  });

  it("last field of the wellness and my-foods forms asks for done", () => {
    const wellness = readFileSync(new URL("./WellnessCard.tsx", import.meta.url), "utf8");
    const foods = readFileSync(new URL("./FoodsCard.tsx", import.meta.url), "utf8");
    expect(wellness).toMatch(/enterKeyHint="done"\s+value=\{values\.readiness\}/);
    expect(foods).toMatch(/enterKeyHint="done"\s+value=\{v\.gi\}/);
    expect(foods).toContain('enterKeyHint={i === parsed.length - 1 ? "done" : "next"}');
  });
});
