import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { HubHeader } from "./HubHeader";
import { PageHeader } from "./PageHeader";
import { ALLOWED_GAP_STEPS, H1_CLASS, LEAD_CLASS, PAGE_STACK } from "./layout";

const APP_DIR = join(__dirname, "../../app");

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return name === "page.tsx" ? [path] : [];
  });
}

describe("layout helpers", () => {
  it("keeps the page rhythm at 24 px and the lead at md", () => {
    expect(PAGE_STACK).toContain("gap-6");
    expect(LEAD_CLASS).toContain("text-md");
    expect(LEAD_CLASS).not.toContain("text-lg");
    expect(H1_CLASS).toContain("text-xl");
  });

  it("allows only gap steps from the spacing scale", () => {
    expect(ALLOWED_GAP_STEPS.map((s) => Number(s) * 4)).toEqual([4, 8, 12, 16, 24, 32, 48]);
  });

  it("page templates use only allowed gap steps", () => {
    const allowed = new Set<string>(ALLOWED_GAP_STEPS);
    const offenders: string[] = [];
    for (const file of pageFiles(APP_DIR)) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/\bgap-(?:[xy]-)?(\d+(?:\.\d+)?)\b/g)) {
        if (!allowed.has(m[1] as string)) offenders.push(`${file.replace(APP_DIR, "app")}: ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("HubHeader", () => {
  it("renders H1, lead, action and search slot", () => {
    const html = renderToStaticMarkup(
      createElement(HubHeader, {
        title: "Poradniki",
        lead: "Krótko",
        action: createElement("button", null, "Dodaj"),
        search: createElement("input", { "aria-label": "Szukaj" }),
      }),
    );
    expect(html).toContain("<h1");
    expect(html).toContain("Poradniki");
    expect(html).toContain("text-md");
    expect(html).toContain("Dodaj");
    expect(html).toContain('aria-label="Szukaj"');
  });

  it("PageHeader renders the same header without a search slot", () => {
    const html = renderToStaticMarkup(createElement(PageHeader, { title: "Plan" }));
    expect(html).toContain("<h1");
    expect(html).not.toContain("<input");
  });
});

describe("H1 role", () => {
  it("every <h1> in web sources uses H1_CLASS (embed, poster and the shared header excepted)", () => {
    const SRC = join(__dirname, "../..");
    const exempt = ["embed/", "dla-klubow/plakat/", ".test."];
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return walk(path);
        return path.endsWith(".tsx") ? [path] : [];
      });
    const offenders = walk(SRC)
      .filter((f) => !exempt.some((e) => f.includes(e)))
      .filter((f) => /<h1 className="/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(SRC, "src"));
    expect(offenders).toEqual([]);
  });
});
