import { describe, expect, it } from "vitest";
import { articleJsonLd } from "./seo";

describe("articleJsonLd", () => {
  const a = articleJsonLd({ headline: "H", description: "D", path: "/poradniki/x", datePublished: "2026-01-01", dateModified: "2026-02-01" });

  it("has the keys Google needs for Article rich results", () => {
    expect(a["@type"]).toBe("Article");
    expect(a.url).toMatch(/^https:\/\/.+\/poradniki\/x$/);
    expect(a.mainEntityOfPage).toBe(a.url);
    expect(a.image[0]).toMatch(/^https:\/\//);
    expect(a.author.name).toBeTruthy();
    expect(a.isAccessibleForFree).toBe(true);
    expect(a.datePublished).toBe("2026-01-01");
    expect(a.dateModified).toBe("2026-02-01");
  });

  it("has no ratings or offers", () => {
    expect(JSON.stringify(a)).not.toMatch(/aggregateRating|offers|review/);
  });
});
