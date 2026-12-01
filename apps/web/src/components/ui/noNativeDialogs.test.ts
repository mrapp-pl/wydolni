import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

describe("natywne okna przeglądarki", () => {
  it("nie używamy window.confirm/alert — zamiast tego ConfirmDialog (działa też w zainstalowanej aplikacji)", () => {
    const root = join(__dirname, "..", "..");
    const offenders = sources(root).filter((file) => /window\.(confirm|alert)\(/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
