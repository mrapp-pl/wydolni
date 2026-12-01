import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Zapadka obrazów na poziomie źródeł (działa w `pnpm test`, bez builda): rozmiary i formaty plików w `public/`
// oraz znaczniki <img> w kodzie (alt, width/height przeciw przeskokom układu, lazy-loading).
const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MAX_PUBLIC_IMAGE_BYTES = 60_000; // największy dziś: icon-512.png ≈ 17 KB
const MAX_PUBLIC_TOTAL_BYTES = 200_000;

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

describe("obrazy w public/", () => {
  const images = walk(path.join(WEB, "public")).filter((f) => /\.(png|jpe?g|gif|bmp|webp|avif|svg|ico)$/i.test(f));

  it("tylko formaty skompresowane (PNG/WebP/AVIF/SVG/ICO), bez JPEG/GIF/BMP", () => {
    expect(images.filter((f) => /\.(jpe?g|gif|bmp)$/i.test(f)).map((f) => path.basename(f))).toEqual([]);
  });

  it(`pojedynczy obraz ≤ ${MAX_PUBLIC_IMAGE_BYTES} B, razem ≤ ${MAX_PUBLIC_TOTAL_BYTES} B`, () => {
    const sizes = images.map((f) => ({ name: path.basename(f), bytes: fs.statSync(f).size }));
    expect(sizes.filter((s) => s.bytes > MAX_PUBLIC_IMAGE_BYTES)).toEqual([]);
    expect(sizes.reduce((a, s) => a + s.bytes, 0)).toBeLessThanOrEqual(MAX_PUBLIC_TOTAL_BYTES);
  });
});

describe("znaczniki <img> w kodzie", () => {
  const files = walk(path.join(WEB, "src")).filter((f) => /\.tsx$/.test(f) && !/\.test\./.test(f));
  // Wyjątek: podgląd lokalnego pliku (blob: z `previewUrl`, stały rozmiar z CSS) — nie zasób strony, lazy/width nic nie dają.
  const tags = files
    .flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/<img\b[\s\S]*?\/?>/g)].map((m) => ({ file: path.relative(WEB, f), tag: m[0] })))
    .filter((t) => !/src=\{[\w.]*previewUrl\}/.test(t.tag));
  const bad = (re: RegExp) => tags.filter((t) => !re.test(t.tag)).map((t) => t.file);

  it("test nie jest pusty tylko dlatego, że regex nic nie łapie", () => {
    expect(bad(/\balt=/)).toEqual([]);
    expect("<img src={x} />".match(/<img\b[\s\S]*?\/?>/)).not.toBeNull();
  });
  it("mają alt", () => expect(bad(/\balt=/)).toEqual([]));
  it("mają width i height (bez skoku układu)", () => expect(bad(/\bwidth=[\s\S]*\bheight=|\bheight=[\s\S]*\bwidth=/)).toEqual([]));
  it('mają loading="lazy" albo fetchPriority="high" (obraz nad zgięciem)', () => expect(bad(/loading="lazy"|fetchPriority="high"/)).toEqual([]));
});
