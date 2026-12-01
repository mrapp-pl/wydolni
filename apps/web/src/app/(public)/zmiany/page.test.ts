import { describe, expect, it } from "vitest";
import { metadata } from "./page";

describe("/zmiany — metadane", () => {
  it("ma canonical, obraz udostępniania w OG i Twitterze oraz kanał RSS", () => {
    expect(String(metadata.alternates?.canonical)).toBe("https://www.wydolni.pl/zmiany");
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
    expect(metadata.openGraph?.images).toBeTruthy();
    expect(JSON.stringify(metadata.alternates?.types)).toContain("/zmiany/rss.xml");
  });
});
