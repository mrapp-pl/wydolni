import { describe, expect, it } from "vitest";
import { ownFoodFromLabel } from "@wydolni/core/own-food";
import { createNutritionRepo } from "./nutrition";
import { memoryStore } from "./store";

describe("foodByBarcode (#2163)", () => {
  it("an own product saved from a label is found by its code on the next scan, without the network", async () => {
    const repo = createNutritionRepo(memoryStore());
    const label = ownFoodFromLabel({ name: "Baton owsiany", basis: "portion", portion: "40", kcal: "168", barcode: "036000291452" });
    if (!label.ok) throw new Error("fixture");
    const saved = await repo.addFood(label.values);
    expect(saved.barcode).toBe("0036000291452");
    // The scanner may read the same product as UPC-A (12 digits) or EAN-13 (13 digits).
    expect((await repo.foodByBarcode("036000291452"))?.id).toBe(saved.id);
    expect((await repo.foodByBarcode("0036000291452"))?.id).toBe(saved.id);
    expect(await repo.foodByBarcode("5901234123457")).toBeNull();
    expect(await repo.foodByBarcode("not a code")).toBeNull();
  });
});
