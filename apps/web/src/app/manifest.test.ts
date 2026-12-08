import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("manifest PWA", () => {
  const m = manifest();

  it("ma stabilny id w zakresie aplikacji (aktualizacja nie dubluje instalacji)", () => {
    expect(m.id).toBe("/app");
    expect(m.start_url).toBe("/app");
    expect(m.scope).toBe("/");
  });

  it("blokuje orientację na pionową (telefon w kieszeni/na ramieniu)", () => {
    expect(m.orientation).toBe("any");
  });

  it("skróty prowadzą do istniejących tras w zakresie aplikacji, bez duplikatów", () => {
    const urls = (m.shortcuts ?? []).map((s) => s.url);
    expect(urls).toEqual(["/app", "/app/zywienie", "/app/plan", "/app/dziennik"]);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u.startsWith("/")).toBe(true);
  });

  it("ma ikonę maskable", () => {
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
  });
});
