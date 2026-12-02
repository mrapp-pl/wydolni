import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { webApplicationJsonLd } from "./seo";

const PUBLIC = join(__dirname, "../../app/(public)");

describe("webApplicationJsonLd", () => {
  const ld = webApplicationJsonLd({ name: "Tempo", description: "Opis", path: "/kalkulatory/tempo" });

  it("has the required fields", () => {
    expect(ld["@type"]).toBe("WebApplication");
    expect(ld.name).toBe("Tempo");
    expect(ld.description).toBe("Opis");
    expect(ld.url).toMatch(/\/kalkulatory\/tempo$/);
    expect(ld.applicationCategory).toBe("SportsApplication");
    expect(ld.operatingSystem).toBe("Web");
  });

  it("is free: one offer with price 0, no ratings", () => {
    expect(ld.isAccessibleForFree).toBe(true);
    expect(ld.offers).toEqual({ "@type": "Offer", price: "0", priceCurrency: "PLN" });
    expect(JSON.stringify(ld)).not.toMatch(/aggregateRating|review/i);
  });

  it("carries no personal data (only the keys the builder sets)", () => {
    expect(Object.keys(ld).sort()).toEqual(
      ["@type", "applicationCategory", "description", "inLanguage", "isAccessibleForFree", "name", "offers", "operatingSystem", "publisher", "url"],
    );
  });

  it("includes optional fields only when given", () => {
    const full = webApplicationJsonLd({ name: "a", description: "b", path: "/x", alternateName: "c", browserRequirements: "JavaScript" });
    expect(full.alternateName).toBe("c");
    expect(full.browserRequirements).toBe("JavaScript");
  });
});

/** Every calculator, tool and plan-wizard route builds its WebApplication JSON-LD through the shared builder. */
describe("WebApplication JSON-LD guard", () => {
  const dirs = (parent: string) =>
    readdirSync(join(PUBLIC, parent), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => `${parent}/${d.name}/page.tsx`)
      .filter((f) => existsSync(join(PUBLIC, f)))
      // /kalkulatory/trail is a CollectionPage hub (lists calculators), not an application itself.
      .filter((f) => f !== "kalkulatory/trail/page.tsx");
  const pages = [...dirs("narzedzia"), ...dirs("kalkulatory"), "plan-na-cel/page.tsx", "postanowienie/page.tsx"];

  it("covers every tool and calculator route", () => {
    expect(pages.length).toBeGreaterThanOrEqual(19);
  });

  for (const file of pages) {
    it(`${file} uses webApplicationJsonLd, not an inline object`, () => {
      const src = readFileSync(join(PUBLIC, file), "utf8");
      expect(src).toContain("webApplicationJsonLd(");
      expect(src).not.toContain('"@type": "WebApplication"');
    });
  }
});
