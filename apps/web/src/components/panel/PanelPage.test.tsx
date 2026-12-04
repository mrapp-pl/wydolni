import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/plan/BackToMore", () => ({ BackToMore: () => createElement("a", { "data-testid": "back" }, "back") }));

import { PanelPage } from "./PanelPage";

const PANEL_DIR = join(__dirname, "../../app/app");

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return name === "page.tsx" ? [path] : [];
  });
}

/** Screens allowed to render their own header (none: nutrition and journal call PanelPage from their client screen). */
const OWN_HEADER: string[] = [];

describe("PanelPage", () => {
  it("renders one H1, the lead and the screen on the panel rhythm", () => {
    const html = renderToStaticMarkup(
      <PanelPage title="Buty" lead="Twoje pary">
        <p>ekran</p>
      </PanelPage>,
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Buty");
    expect(html).toContain("Twoje pary");
    expect(html).toContain("ekran");
    expect(html).toContain("gap-4");
    expect(html).not.toContain("data-testid=\"back\"");
  });

  it("shows the back link only when asked and the route line only with a motif", () => {
    const withBack = renderToStaticMarkup(<PanelPage title="A" backToMore motif={3}>
        {null}
      </PanelPage>);
    expect(withBack).toContain("data-testid=\"back\"");
    expect(withBack).toContain("<svg");
    expect(renderToStaticMarkup(<PanelPage title="A">{null}</PanelPage>)).not.toContain("<svg");
  });

  it("detail screens get a back link and a rich meta line, still one H1", () => {
    const html = renderToStaticMarkup(
      <PanelPage title="Bieg" back={{ href: "/app/dziennik", label: "Dziennik" }} meta={<span data-testid="meta">12 km</span>}>
        {null}
      </PanelPage>,
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('href="/app/dziennik"');
    expect(html).toContain("Dziennik");
    expect(html).toContain("12 km");
  });

  it("every panel screen with a header goes through PanelPage (no page-local header/back link)", () => {
    const offenders = pageFiles(PANEL_DIR).filter((file) => {
      const src = readFileSync(file, "utf8");
      return /<PageHeader\b|<HubHeader\b|<BackToMore\b|<h1\b/.test(src);
    });
    expect(offenders.map((f) => f.replace(PANEL_DIR, "app/app")).filter((f) => !OWN_HEADER.includes(f))).toEqual([]);
  });
});
