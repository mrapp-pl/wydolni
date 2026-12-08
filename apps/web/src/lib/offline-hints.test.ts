import { describe, expect, it } from "vitest";
import { cachedHints } from "./offline-hints";

const hints = [
  { href: "/app/zywienie", label: "Jedzenie" },
  { href: "/app/plan", label: "Plan" },
  { href: "/app/dziennik", label: "Dziennik" },
];

describe("cachedHints", () => {
  it("zostawia tylko skróty z kopią w pamięci, w tej samej kolejności", async () => {
    const out = await cachedHints(hints, async (h) => h !== "/app/plan");
    expect(out.map((h) => h.label)).toEqual(["Jedzenie", "Dziennik"]);
  });

  it("zwraca pustą listę, gdy nic nie jest w pamięci", async () => {
    expect(await cachedHints(hints, async () => false)).toEqual([]);
  });

  it("przy błędzie sprawdzenia zostawia wszystkie skróty", async () => {
    const out = await cachedHints(hints, async () => {
      throw new Error("Cache API niedostępne");
    });
    expect(out).toEqual(hints);
  });
});
