import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// RFC 9116: security.txt musi mieć Contact i Expires (nie później niż rok od dziś). Test pada, gdy plik wygaśnie
// albo zostanie zbyt odległa data — wtedy ktoś musi świadomie odnowić kontakt.
const text = readFileSync(fileURLToPath(new URL("../../public/.well-known/security.txt", import.meta.url)), "utf8");
const field = (name: string) => new RegExp(`^${name}: (.+)$`, "m").exec(text)?.[1];

describe("/.well-known/security.txt", () => {
  it("ma kontakt mailto: albo https:", () => {
    expect(field("Contact")).toMatch(/^(mailto:[^\s@]+@[^\s@]+|https:\/\/\S+)$/);
  });

  it("ma datę ważności w przyszłości (≥ 30 dni) i nie dalej niż rok", () => {
    const expires = Date.parse(field("Expires") ?? "");
    expect(Number.isNaN(expires)).toBe(false);
    expect(expires).toBeGreaterThan(Date.now() + 30 * 86_400_000);
    expect(expires).toBeLessThan(Date.now() + 366 * 86_400_000);
  });

  it("canonical wskazuje na produkcyjną domenę", () => {
    expect(field("Canonical")).toBe("https://www.wydolni.pl/.well-known/security.txt");
  });
});
