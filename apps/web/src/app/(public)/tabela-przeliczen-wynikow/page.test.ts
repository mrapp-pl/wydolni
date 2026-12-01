import { describe, expect, it } from "vitest";
import { metadata } from "./page";

describe("/tabela-przeliczen-wynikow: metadane", () => {
  it("ma obraz Open Graph i kanoniczny adres", () => {
    const og = metadata.openGraph as { images?: { url: string }[] } | undefined;
    expect(og?.images?.length).toBeGreaterThan(0);
    expect(String(metadata.alternates?.canonical)).toContain("/tabela-przeliczen-wynikow");
  });
});

describe("/tabela-przeliczen-wynikow: opis", () => {
  it("opis nie przekracza 160 znaków i wspomina półmaraton → maraton", () => {
    const d = String(metadata.description);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(d).toContain("półmaraton");
  });
});
