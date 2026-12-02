import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import EmbedPacePage from "./page";

const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) } as PageProps<"/embed/kalkulator-tempa">;

/** The footer link of the embeddable pace calculator. */
const link = renderToStaticMarkup(<EmbedPacePage {...props} />).match(/<a [^>]*target="_blank"[^>]*>.*?<\/a>/)?.[0] ?? "";

describe("embed pace calculator footer link", () => {
  it("is present", () => {
    expect(link).not.toBe("");
  });
  it("has no aria-label, so its name is the visible text (WCAG 2.5.3)", () => {
    expect(link).not.toContain("aria-label");
    expect(link).toContain(t("embed.footer"));
  });
  it("announces the new tab to screen readers", () => {
    expect(link).toContain(`<span class="sr-only"> ${t("common.newTab")}</span>`);
  });
  it("has a 44 px minimum tap area", () => {
    expect(link).toContain("min-h-11");
  });
});
