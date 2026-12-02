import { describe, expect, it } from "vitest";
import { sha256Hex, utf8Bytes } from "./sha256";

// Known vectors: FIPS 180-4 / NIST examples; the UTF-8 and astral digests were computed with `sha256sum`.
describe("sha256Hex known vectors", () => {
  it("hashes the empty string", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  it('hashes "abc" (single block)', () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("hashes the 448-bit NIST message (padding spills into a second block)", () => {
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("hashes the 896-bit NIST message (two full blocks)", () => {
    expect(
      sha256Hex("abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu"),
    ).toBe("cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1");
  });

  it("hashes one million 'a' characters", () => {
    expect(sha256Hex("a".repeat(1_000_000))).toBe("cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0");
  });

  it("crosses the 64-byte block boundary at 55, 56 and 64 bytes without errors", () => {
    expect(sha256Hex("a".repeat(55))).toBe("9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318");
    expect(sha256Hex("a".repeat(56))).toBe("b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a");
    expect(sha256Hex("a".repeat(64))).toBe("ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb");
  });
});

describe("sha256Hex UTF-8 handling", () => {
  it("hashes Polish diacritics as UTF-8 bytes", async () => {
    const { createHash } = await import("node:crypto");
    const text = "zażółć gęślą jaźń";
    expect(sha256Hex(text)).toBe(createHash("sha256").update(text, "utf8").digest("hex"));
  });

  it("hashes astral characters (surrogate pairs) as 4-byte sequences", async () => {
    const { createHash } = await import("node:crypto");
    const text = "bieg 🏃 maraton";
    expect(Array.from(utf8Bytes("🏃"))).toEqual([0xf0, 0x9f, 0x8f, 0x83]);
    expect(sha256Hex(text)).toBe(createHash("sha256").update(text, "utf8").digest("hex"));
  });

  it("encodes a lone surrogate as U+FFFD", () => {
    expect(Array.from(utf8Bytes("\ud800"))).toEqual([0xef, 0xbf, 0xbd]);
  });

  it("returns 64 lowercase hex characters", () => {
    expect(sha256Hex("zgoda 2026-12-02")).toMatch(/^[0-9a-f]{64}$/);
  });
});
