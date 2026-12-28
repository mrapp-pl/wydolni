import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseCityPage } from "@wydolni/core/city-pages";
import sitemap from "@/app/sitemap";
import { fileStem, folderName } from "./catalog-files";
import { readCityPages } from "./city-catalog-files";
import { readRaceCatalog } from "./race-catalog-files";
import { readRecurringRuns } from "./recurring-runs-files";
import { readRouteCatalog } from "./route-catalog-files";
import { readTracks } from "./track-files";

// The deployed functions do not contain `content/`: a reader that opens the folder at request time returned an empty list
// there, and /sitemap.xml lost all city pages without any error. The catalogues are therefore bundled with the code.
const content = join(__dirname, "../../../../content");
const jsonFiles = (folder: string) =>
  readdirSync(join(content, folder), { recursive: true, encoding: "utf8" }).filter((n) => n.endsWith(".json"));

describe("catalogues without the content folder (as on the server)", () => {
  beforeEach(() => vi.stubEnv("WYDOLNI_CONTENT_DIR", join(content, "no-such-folder")));
  afterEach(() => vi.unstubAllEnvs());

  it("the sitemap lists the hub and one page per valid city file", () => {
    const valid = jsonFiles("miasta").filter((n) => {
      const parsed = parseCityPage(JSON.parse(readFileSync(join(content, "miasta", n), "utf8")));
      return parsed.ok && `${parsed.city.slug}.json` === n;
    });
    expect(valid.length).toBeGreaterThanOrEqual(55);
    const paths = sitemap().map((e) => new URL(e.url).pathname);
    expect(paths).toContain("/bieganie");
    expect(paths.filter((p) => p.startsWith("/bieganie/")).sort()).toEqual(valid.map((n) => `/bieganie/${fileStem(n)}`).sort());
  });

  it.each([
    ["miasta", readCityPages],
    ["starty", readRaceCatalog],
    ["trasy", readRouteCatalog],
    ["bieznie", readTracks],
    ["cykliczne", readRecurringRuns],
  ] as const)("content/%s: every JSON file is read (also one put in a subfolder the pattern does not cover)", (folder, read) => {
    expect(read()).toHaveLength(jsonFiles(folder).length);
  });
});

it("path helpers take the file name and its folder", () => {
  expect(fileStem("../../content/bieznie/poznan/stadium.json")).toBe("stadium");
  expect(folderName("../../content/bieznie/poznan/stadium.json")).toBe("poznan");
});
