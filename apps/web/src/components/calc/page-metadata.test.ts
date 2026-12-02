import { afterEach, describe, expect, it, vi } from "vitest";
import { generateMetadata as calcMetadata } from "@/app/(public)/kalkulatory/[slug]/page";
import { metadata as homeMetadata } from "@/app/(public)/page";
import sitemap from "@/app/sitemap";
import { siteUrl } from "@/lib/blog";
import { absoluteUrl, OG_IMAGE, pageMetadata, siteBaseUrl } from "./seo";

afterEach(() => vi.unstubAllEnvs());

describe("pageMetadata", () => {
  const m = pageMetadata({ title: "Tytuł", description: "Opis", path: "/kalkulatory/x" });

  it("daje canonical, Open Graph i Twitter z obrazem", () => {
    expect(m.alternates?.canonical).toBe(absoluteUrl("/kalkulatory/x"));
    expect(m.openGraph?.images).toEqual([OG_IMAGE]);
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "Tytuł", description: "Opis", images: [OG_IMAGE] });
  });

  it("artykuł dostaje publishedTime, strona zwykła nie", () => {
    const a = pageMetadata({ title: "T", description: "O", path: "/blog/a", type: "article", publishedTime: "2026-12-01" });
    expect(a.openGraph).toMatchObject({ type: "article", publishedTime: "2026-12-01" });
    expect(m.openGraph).not.toHaveProperty("publishedTime");
  });

  it("strona główna ma twitter:image, a kalkulator bierze obraz z własnego opengraph-image", async () => {
    expect(homeMetadata.twitter).toMatchObject({ images: [OG_IMAGE] });
    const calc = await calcMetadata({ params: Promise.resolve({ slug: "tempo-czas-dystans" }) } as never);
    expect(calc.openGraph).not.toHaveProperty("images");
    expect(calc.twitter).not.toHaveProperty("images");
  });
});

describe("jedno źródło adresu witryny", () => {
  it("siteUrl() bloga i absoluteUrl() to ten sam adres, także gdy ustawiono tylko jedną zmienną", () => {
    expect(siteUrl()).toBe(siteBaseUrl());
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("SITE_URL", "https://podglad.example///");
    expect(siteBaseUrl()).toBe("https://podglad.example");
    expect(siteUrl()).toBe("https://podglad.example");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://pub.example/");
    expect(siteUrl()).toBe("https://pub.example");
  });

  it("domyślnie adres z sitemap zaczyna się od tego samego origin co canonical bloga", () => {
    expect(new URL(sitemap()[0]!.url).origin).toBe(new URL(`${siteUrl()}/blog`).origin);
  });
});
