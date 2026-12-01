import { describe, expect, it } from "vitest";
import { calcFaq, faqJsonLd } from "./faq";
import { CALCULATORS } from "./registry";

describe("calcFaq", () => {
  it.each(CALCULATORS.map((c) => c.id))("%s ma 3 pytania z niepustymi odpowiedziami", (id) => {
    const items = calcFaq(id);
    expect(items).toHaveLength(3);
    for (const f of items) {
      expect(f.q.trim().length).toBeGreaterThan(5);
      expect(f.a.trim().length).toBeGreaterThan(5);
      expect(f.q).not.toMatch(/calc\.faq/);
      expect(f.a).not.toMatch(/calc\.faq|\{\w+\}/);
    }
  });

  it("faqJsonLd odwzorowuje widoczne pytania i odpowiedzi", () => {
    const items = calcFaq("pace");
    const ld = faqJsonLd(items);
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity.map((m) => [m.name, m.acceptedAnswer.text])).toEqual(items.map((i) => [i.q, i.a]));
  });
});

describe("calcFaq: kalorie w biegu (#679)", () => {
  it("odpowiedź podaje 0,9 kcal/kg/km i nie obiecuje wzoru z tempa", () => {
    const a = calcFaq("runKcal")[0]!.a;
    expect(a).toContain("0,9 kcal");
    expect(a).not.toMatch(/z tempa|wzorem ACSM/);
  });
});
