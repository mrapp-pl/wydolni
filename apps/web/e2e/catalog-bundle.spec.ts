import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";

// The build output of /sitemap.xml (rendered at request time) must carry the city files itself: only the files listed in
// its trace reach the server. No page is opened here, so a local server that can see `content/` cannot hide a loss.
test("the files deployed with /sitemap.xml contain every city page", () => {
  const trace = join(__dirname, "../.next/server/app/sitemap.xml/route.js.nft.json");
  const { files } = JSON.parse(readFileSync(trace, "utf8")) as { files: string[] };
  const code = files.filter((f) => /server\/chunks\/.*\.js$|^\.\.\/\.\.\/chunks\/.*\.js$/.test(f)).map((f) => readFileSync(join(dirname(trace), f), "utf8")).join("\n");
  const cities = readdirSync(join(__dirname, "../../../content/miasta")).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
  expect(cities.length).toBeGreaterThanOrEqual(55);
  expect(cities.filter((slug) => !code.includes(`content/miasta/${slug}.json`))).toEqual([]);
});
