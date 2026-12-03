import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GLOSSARY, glossarySlug } from "@wydolni/core/glossary";
import { t } from "@wydolni/ui-tokens/i18n";
import GlossaryTermPage from "./page";

describe("/slownik/[slug] breadcrumbs", () => {
  it("shows the visible trail Wydolni › Słownik › term next to the structured one", async () => {
    const entry = GLOSSARY[0];
    const slug = glossarySlug(entry.term);
    const html = renderToStaticMarkup(
      await GlossaryTermPage({ params: Promise.resolve({ slug }) } as Parameters<typeof GlossaryTermPage>[0]),
    );
    expect(html).toContain(`aria-label="${t("calc.common.crumbsLabel")}"`);
    expect(html).toContain('href="/slownik"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("BreadcrumbList");
  });
});
