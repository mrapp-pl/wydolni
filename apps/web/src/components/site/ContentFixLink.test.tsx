import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let mockPath = "/poradniki/jak-zaczac-biegac";
vi.mock("next/navigation", () => ({ usePathname: () => mockPath }));

import { t } from "@wydolni/ui-tokens/i18n";
import { isContentPath } from "@/lib/feedback-links";
import { ContentFixLink } from "./ContentFixLink";

const texts = { label: t("site.feedback.fixText"), reportLabel: t("site.feedback.reportPage"), newTab: t("site.feedback.newTab") };

describe("ContentFixLink", () => {
  it("pokazuje link na stronie treści, z adresem strony i klasą ukrywającą w druku", () => {
    mockPath = "/poradniki/jak-zaczac-biegac";
    const html = renderToStaticMarkup(<ContentFixLink {...texts} />);
    expect(html).toContain("Popraw ten tekst");
    expect(html).toContain("popraw-tresc.yml");
    expect(html).toContain("print:hidden");
    expect(html).toContain("rel=\"noopener noreferrer\"");
  });

  it("pokazuje „Edytuj na GitHubie” tylko tam, gdzie znany jest plik źródłowy", () => {
    mockPath = "/slownik";
    let html = renderToStaticMarkup(<ContentFixLink {...texts} editLabel="Edytuj na GitHubie" />);
    expect(html).toContain("Edytuj na GitHubie");
    expect(html).toContain("github.com/mrapp-pl/wydolni/edit/main/packages/core/src/glossary.ts");
    expect(html).toContain("min-h-11");
    mockPath = "/blog/x";
    html = renderToStaticMarkup(<ContentFixLink {...texts} editLabel="Edytuj na GitHubie" />);
    expect(html).not.toContain("Edytuj na GitHubie");
  });

  it("na stronach spoza treści pokazuje „Zgłoś błąd na tej stronie” z szablonem błędu i adresem strony", () => {
    for (const p of ["/", "/kalkulatory/tempo", "/narzedzia/stoper-interwalow", "/regulamin", "/tabela-tempa/10-km", "/tempo/maraton-4-00"]) {
      mockPath = p;
      const html = renderToStaticMarkup(<ContentFixLink {...texts} />);
      expect(html).toContain("Zgłoś błąd na tej stronie");
      expect(html).not.toContain("Popraw ten tekst");
      expect(html).toContain("template=blad.yml");
      expect(html).toContain("print:hidden");
      expect(html).toContain("noopener noreferrer");
    }
  });
});

describe("isContentPath", () => {
  it("dopasowuje sekcje i podstrony, nie przedrostki", () => {
    expect(isContentPath("/slownik")).toBe(true);
    expect(isContentPath("/plany/od-zera-do-5-km")).toBe(true);
    expect(isContentPath("/planyx")).toBe(false);
    expect(isContentPath("/blog/")).toBe(true);
  });
});
