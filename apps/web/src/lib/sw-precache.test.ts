import { describe, expect, it } from "vitest";
import { staticAssetUrls } from "./sw-precache";

const O = "https://wydolni.test";

describe("staticAssetUrls", () => {
  it("zostawia tylko własne pliki /_next/static, bez duplikatów i obcych adresów", () => {
    const urls = staticAssetUrls(
      [`${O}/_next/static/chunks/a.js`, `${O}/_next/static/chunks/a.js`, "https://cdn.test/_next/static/x.js", `${O}/api/x`, "nie-adres", `${O}/_next/static/media/f.woff2`],
      O,
    );
    expect(urls).toEqual([`${O}/_next/static/chunks/a.js`, `${O}/_next/static/media/f.woff2`]);
  });

  it("respektuje limit", () => {
    const names = Array.from({ length: 100 }, (_, i) => `${O}/_next/static/c-${i}.js`);
    expect(staticAssetUrls(names, O, 5)).toHaveLength(5);
  });
});
