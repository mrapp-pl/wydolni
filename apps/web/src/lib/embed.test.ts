import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { embedHeaders, isEmbedPath } from "./embed";
import { securityHeaders } from "./security-headers";

const find = (headers: { key: string; value: string }[], key: string) => headers.find((h) => h.key === key)?.value;

describe("isEmbedPath", () => {
  it("rozpoznaje tylko /embed i /embed/*", () => {
    expect(isEmbedPath("/embed")).toBe(true);
    expect(isEmbedPath("/embed/kalkulator-tempa")).toBe(true);
    expect(isEmbedPath("/embedded")).toBe(false);
    expect(isEmbedPath("/app/embed")).toBe(false);
    expect(isEmbedPath("/")).toBe(false);
  });
});

describe("nagłówki ramek", () => {
  it("embed jest osadzalny, a reszta serwisu nie", () => {
    expect(find(embedHeaders({ indexing: true }), "Content-Security-Policy")).toContain("frame-ancestors *");
    expect(find(embedHeaders({ indexing: true }), "X-Frame-Options")).toBeUndefined();
    expect(find(securityHeaders({ indexing: true }), "Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(find(securityHeaders({ indexing: true }), "X-Frame-Options")).toBe("DENY");
  });

  it("zachowuje pozostałe zabezpieczenia i fail-closed noindex", () => {
    expect(find(embedHeaders({ indexing: false }), "X-Robots-Tag")).toBe("noindex, nofollow");
    expect(find(embedHeaders({ indexing: true }), "X-Robots-Tag")).toBeUndefined();
    expect(find(embedHeaders({ indexing: true }), "X-Content-Type-Options")).toBe("nosniff");
  });

  it("konfiguracja Next: reguła ogólna wyklucza /embed, osobna reguła go obejmuje", async () => {
    const rules = await nextConfig.headers!();
    const site = rules.find((r) => r.source.startsWith("/(("))!;
    const embed = rules.find((r) => r.source === "/embed/:path*")!;
    expect(site).toBeDefined();
    expect(embed).toBeDefined();
    const re = new RegExp(`^${site.source.replace(/:path\*/g, ".*")}$`);
    expect(re.test("/embed/kalkulator-tempa")).toBe(false);
    expect(re.test("/embed")).toBe(false);
    expect(re.test("/")).toBe(true);
    expect(re.test("/app/plan")).toBe(true);
    expect(re.test("/embedded")).toBe(true);
    expect(find(embed.headers, "Content-Security-Policy")).toContain("frame-ancestors *");
  });
});
