import { describe, expect, it } from "vitest";
import { genericLineFoods, HOUSEHOLD_GRAMS, MEAL_LINE_MAX_CHARS, MEAL_LINE_MAX_ITEMS, parseMealLine, splitMealLine, stemWord } from "./meal-line";
import type { LineFood } from "./meal-line";
import { POLISH_DISHES } from "./polish-dishes";

const foods = genericLineFoods();
const parse = (s: string, extra: LineFood[] = []) => parseMealLine(s, [...extra, ...foods]);

describe("stemWord", () => {
  it("collapses common Polish forms", () => {
    expect(stemWord("jajka")).toBe(stemWord("jajko"));
    expect(stemWord("jajek")).toBe(stemWord("jajko"));
    expect(stemWord("kromki")).toBe(stemWord("kromka"));
    expect(stemWord("twarogu")).toBe("twarog");
    expect(stemWord("Łyżka")).toBe(stemWord("lyzki"));
  });
});

describe("splitMealLine", () => {
  it("splits on comma, plus, semicolon and 'i'", () => {
    expect(splitMealLine("2 jajka, chleb + masło; jogurt i banan oraz kawa")).toEqual(["2 jajka", "chleb", "masło", "jogurt", "banan", "kawa"]);
  });
  it("returns nothing for blank input", () => {
    expect(splitMealLine("  ,, ")).toEqual([]);
  });
});

describe("parseMealLine", () => {
  it("reads a count of pieces and uses the food's piece weight", () => {
    const [item] = parse("2 jajka").items;
    expect(item?.food?.id).toBe("jajko");
    expect(item?.grams).toBe(100);
    expect(item?.basis).toBe("piece");
    expect(item?.range).toEqual({ low: 80, high: 120 });
  });
  it("treats a typed weight as exact (no range)", () => {
    const [item] = parse("200 g twarogu serek wiejski").items;
    expect(item?.grams).toBe(200);
    expect(item?.range).toBeNull();
    expect(item?.basis).toBe("weight");
    const [glued] = parse("150g ryżu").items;
    expect(glued?.grams).toBe(150);
    expect(glued?.food?.id).toBe("ryz-bialy");
    const [kg] = parse("0,5 kg arbuza").items;
    expect(kg?.grams).toBe(500);
    expect(kg?.food?.id).toBe("arbuz");
  });
  it("understands half a piece", () => {
    const [item] = parse("pół banana").items;
    expect(item?.food?.id).toBe("banan");
    expect(item?.quantity).toBe(0.5);
    expect(item?.grams).toBe(59);
  });
  it("understands household measures", () => {
    const [glass] = parse("szklanka mleka").items;
    expect(glass?.food?.id).toBe("mleko-32");
    expect(glass?.grams).toBe(HOUSEHOLD_GRAMS.glass);
    expect(glass?.basis).toBe("household");
    const [spoons] = parse("2 łyżki oliwy").items;
    expect(spoons?.food?.id).toBe("oliwa");
    expect(spoons?.grams).toBe(30);
    const [half] = parse("pół szklanki mleka").items;
    expect(half?.grams).toBe(125);
  });
  it("uses the slice weight for a slice of bread", () => {
    const [item] = parse("kromka chleba").items;
    expect(item?.unit).toBe("slice");
    expect(item?.grams).toBe(29);
  });
  it("leaves grams empty when the food has no piece weight", () => {
    const [item] = parse("jogurt").items;
    expect(item?.food?.id).toBe("jogurt-naturalny");
    expect(item?.grams).toBeNull();
    expect(item?.basis).toBe("unknown");
  });
  it("parses the whole example line", () => {
    const { items } = parse("2 jajka, kromka chleba i jogurt");
    expect(items.map((i) => i.food?.id)).toEqual(["jajko", "chleb-pszenny", "jogurt-naturalny"]);
  });
  it("keeps unknown words as unmatched text", () => {
    const [item] = parse("2 zxqwv").items;
    expect(item?.food).toBeNull();
    expect(item?.confidence).toBe("none");
    expect(item?.grams).toBeNull();
    expect(item?.quantity).toBe(2);
  });
  it("flags ambiguous and partial matches", () => {
    expect(parse("ser").items[0]?.confidence).toBe("medium");
    expect(parse("banan").items[0]?.confidence).toBe("high");
    expect(parse("banan zxqwv").items[0]?.confidence).toBe("low");
  });
  it("prefers the user's own food on a tie", () => {
    const own: LineFood = { id: "own-1", name: "Mój jogurt", own: true, servingG: 150 };
    const [item] = parse("jogurt", [own]).items;
    expect(item?.food?.id).toBe("own-1");
    expect(item?.grams).toBe(150);
  });
  it("handles empty, huge and odd input without throwing", () => {
    expect(parse("").items).toEqual([]);
    expect(parse("   ").items).toEqual([]);
    const long = parse("banan, ".repeat(100));
    expect(long.items.length).toBeLessThanOrEqual(MEAL_LINE_MAX_ITEMS);
    expect(long.truncated).toBe(true);
    expect(parse("a".repeat(MEAL_LINE_MAX_CHARS * 2)).truncated).toBe(true);
    expect(() => parse("0 jajek, 1/0 banan, -5 g masła, 1e999 g ryżu")).not.toThrow();
    expect(parse("0 g ryżu").items[0]?.grams).toBeNull();
  });
  it("never returns a non-finite or non-positive amount", () => {
    for (const item of parse("0 jajek, 1/0 banan, 99999999999999999999999 g ryżu, g").items) {
      if (item.grams !== null) expect(item.grams).toBeGreaterThan(0);
    }
  });

  describe("trailing quantity", () => {
    const cases: Array<[string, string, number | null, string | null, number | null]> = [
      ["ryż 200 g", "ryz-bialy", 200, "g", 200],
      ["ryż 200g", "ryz-bialy", 200, "g", 200],
      ["chleb 2 kromki", "chleb-pszenny", 2, "slice", null],
      ["jajka 3", "jajko", 3, null, 150],
      ["jajko x2", "jajko", 2, null, 100],
      ["2 x jajko", "jajko", 2, null, 100],
      ["2x jajko", "jajko", 2, null, 100],
    ];
    it.each(cases)("%s", (line, id, quantity, unit, grams) => {
      const [item] = parse(line).items;
      expect(item?.food?.id).toBe(id);
      expect(item?.quantity).toBe(quantity);
      expect(item?.unit).toBe(unit);
      if (grams !== null) expect(item?.grams).toBe(grams);
      expect(item?.query).not.toMatch(/\d|\bx\b/);
    });
    it("keeps the food words clean and does not mistake a milk fat percentage for a quantity", () => {
      expect(parse("jajko x2").items[0]?.query).toBe("jajko");
      expect(parse("2 x jajko").items[0]?.query).toBe("jajko");
      const [milk] = parse("mleko 3,2%").items;
      expect(milk?.quantity).toBeNull();
      expect(milk?.food?.id).toBe("mleko-32");
    });
    it("a household unit without a number keeps its unit", () => {
      const [glass] = parse("szklanka mleka").items;
      expect(glass?.unit).toBe("glass");
    });
  });

  describe("Polish dishes", () => {
    it.each([
      ["pierogi ruskie", "danie-pierogi-ruskie"],
      ["żurek", "danie-zurek"],
      ["bigos", "danie-bigos"],
      ["kotlet schabowy", "danie-kotlet-schabowy"],
      ["naleśniki z serem", "danie-nalesniki-z-serem"],
    ])("%s resolves to the dish", (line, id) => {
      const [item] = parse(line).items;
      expect(item?.food?.id).toBe(id);
      expect(item?.basis).toBe("piece");
      expect(item?.grams).toBeGreaterThan(0);
    });
    it("counts servings of a dish", () => {
      const one = parse("bigos").items[0]?.grams;
      expect(parse("2 porcje bigosu").items[0]?.grams).toBe((one ?? 0) * 2);
    });
    it("every dish name and alias resolves to itself", () => {
      for (const dish of POLISH_DISHES) {
        for (const phrase of [dish.name, ...(dish.aliases ?? [])]) {
          const [item] = parse(phrase).items;
          expect(item?.food?.id, `${phrase} → ${item?.food?.id}`).toBe(dish.code);
        }
      }
    });
  });
});
