import { describe, expect, it } from "vitest";
import { returningTargets } from "./returning";

const from = (data: Record<string, string>) => (key: string) => data[key] ?? null;

describe("returningTargets", () => {
  it("pusty magazyn = nowy użytkownik", () => {
    expect(returningTargets(from({}))).toEqual({ plan: false, journal: false });
  });
  it("plan i dziennik wykrywane po niepustych kolekcjach", () => {
    expect(returningTargets(from({ "wydolni:v1:plan_days": '[{"id":"a"}]' }))).toEqual({ plan: true, journal: false });
    expect(returningTargets(from({ "wydolni:v1:activities": '[{"id":"a"}]' }))).toEqual({ plan: false, journal: true });
  });
  it("pusta tablica, śmieci i wyjątek odczytu nie liczą się jako dane", () => {
    expect(returningTargets(from({ "wydolni:v1:plan_days": "[]", "wydolni:v1:activities": "{oops" }))).toEqual({ plan: false, journal: false });
    expect(
      returningTargets(() => {
        throw new Error("zablokowany storage");
      }),
    ).toEqual({ plan: false, journal: false });
  });
});
