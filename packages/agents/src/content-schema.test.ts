import { describe, expect, it } from "vitest";
import { postFrontmatterSchema, postStatusSchema } from "./content";

const valid = {
  title: "Przegląd tygodnia testowy",
  slug: "przeglad-tygodnia",
  date: "2026-11-02",
  author: "Redakcja Wydolni",
  summary: "Rekord trasy w fikcyjnym mieście i nowy model buta — fakty z linkami do źródeł.",
  sources: [{ name: "Organizator", url: "https://organizator.example.org/wyniki", accessed: "2026-11-02" }],
  ai_assisted: true,
  status: "draft",
};

const errorsOf = (patch: Record<string, unknown>) => {
  const result = postFrontmatterSchema.safeParse({ ...valid, ...patch });
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
};

describe("postFrontmatterSchema", () => {
  it("przyjmuje poprawny wpis i uzupełnia pola recenzji wartością null", () => {
    const result = postFrontmatterSchema.parse(valid);
    expect(result.reviewed_by).toBeNull();
    expect(result.reviewed_at).toBeNull();
    expect(result.rejection_note).toBeUndefined();
  });

  it.each([
    ["Zły Slug", "slug"],
    ["ąę-polskie", "slug"],
    ["podwójny--myślnik", "slug"],
    ["-na-początku", "slug"],
  ])("odrzuca slug %s", (slug) => {
    expect(errorsOf({ slug }).join(" ")).toMatch(/slug/);
  });

  it("pilnuje długości tytułu i streszczenia", () => {
    expect(errorsOf({ title: "abc" }).join(" ")).toMatch(/tytuł/);
    expect(errorsOf({ title: "x".repeat(121) }).join(" ")).toMatch(/tytuł/);
    expect(errorsOf({ summary: "za krótkie" }).join(" ")).toMatch(/streszczenie/);
    expect(errorsOf({ summary: "x".repeat(301) }).join(" ")).toMatch(/streszczenie/);
  });

  it("wymaga co najmniej jednego źródła i autora", () => {
    expect(errorsOf({ sources: [] }).join(" ")).toMatch(/źródło/);
    expect(errorsOf({ author: " " }).join(" ")).toMatch(/autor/);
  });

  it("odrzuca datę w złym formacie i nieznany status", () => {
    expect(errorsOf({ date: "02.11.2026" }).length).toBeGreaterThan(0);
    expect(errorsOf({ status: "archived" }).length).toBeGreaterThan(0);
  });

  it("ai_assisted musi być wartością logiczną, nie tekstem", () => {
    expect(errorsOf({ ai_assisted: "true" }).length).toBeGreaterThan(0);
  });
});

describe("postStatusSchema", () => {
  it("zna dokładnie trzy statusy", () => {
    expect(postStatusSchema.options).toEqual(["draft", "rejected", "published"]);
  });
});
