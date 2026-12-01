import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256HexBytes } from "./sha256";

describe("sha256HexBytes", () => {
  it("zgadza się z implementacją Node na granicach bloków (padding)", () => {
    for (const length of [0, 1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000]) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 31 + 7) % 256);
      expect(sha256HexBytes(bytes)).toBe(createHash("sha256").update(bytes).digest("hex"));
    }
  });

  it("zwraca 64 małe znaki hex", () => {
    expect(sha256HexBytes(new Uint8Array([1, 2, 3]))).toMatch(/^[0-9a-f]{64}$/);
  });
});
