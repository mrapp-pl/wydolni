import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256Hex, utf8Bytes } from "./hash";

const node = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

describe("sha256Hex", () => {
  it("wektory testowe NIST", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("polskie znaki, emoji i granice bloków jak node:crypto", () => {
    const samples = [
      "Zgoda na przetwarzanie danych o zdrowiu — tętno, HRV, sen, waga.",
      "zażółć gęślą jaźń 🏃‍♀️",
      "a".repeat(55),
      "a".repeat(56),
      "a".repeat(64),
      "ą".repeat(1000),
    ];
    for (const text of samples) expect(sha256Hex(text)).toBe(node(text));
  });

  it("UTF-8 bez TextEncoder", () => {
    expect([...utf8Bytes("ł€😀")]).toEqual([...Buffer.from("ł€😀", "utf8")]);
    expect([...utf8Bytes("\ud800")]).toEqual([0xef, 0xbf, 0xbd]);
  });
});

describe("hash re-export", () => {
  it("shares one SHA-256 implementation with ./sha256", async () => {
    const sha = await import("./sha256");
    expect(sha.sha256Hex).toBe(sha256Hex);
    expect(sha.utf8Bytes).toBe(utf8Bytes);
  });
});
