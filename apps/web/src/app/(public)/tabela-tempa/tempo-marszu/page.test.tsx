import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/tabela-tempa/tempo-marszu (walking and Nordic walking)", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars and mentions Nordic walking", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.title)).toMatch(/nordic walking/i);
  });

  it("shows core-computed rows: 12:00 min/km = 5,0 km/h, 1:00:00 on 5 km, 2:00:00 on 10 km", () => {
    expect(text).toMatch(/12:00\s+5,0\s+1:00:00\s+2:00:00/);
    expect(text).not.toMatch(/:60|NaN|undefined/);
  });

  it("is a scrollable table region, links to the run-walk tool and is in the sitemap", () => {
    expect(html).toContain("<table");
    expect(html).toContain('href="/narzedzia/marszobieg"');
    expect(sitemap().map((e) => new URL(e.url).pathname)).toContain("/tabela-tempa/tempo-marszu");
  });
});
