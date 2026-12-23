import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Formularze i klawiatura na stronach z sitemap: nazwy pól i przycisków, cele dotykowe (WCAG 2.2 SC 2.5.8),
// kolejność Tab, komunikaty błędów i Enter w polu kalkulatora. Bez sieci i bez kont.
// Skip-link i widoczny fokus sprawdzają a11y.spec.ts i a11y-states.spec.ts — tu bez dubli.

/** Znane, REALNE braki — każdy wpis ma komentarz TODO i czeka na zgłoszenie; test dalej pilnuje reszty.
 *  Format klucza: "ścieżka|kontrola", kontrola = pola | nazwy | cele | tab. */
const KNOWN = new Set<string>([
  // TODO: (puste) — dopisz wpis z komentarzem, gdy test wykryje realny błąd
]);

const variants = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];

async function sitemapPaths(request: APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
  expect(paths.length).toBeGreaterThan(10);
  return paths;
}

type Audit = { fields: string[]; names: string[]; targets: string[] };

/** Jedno przejście po stronie: pola (nazwa, id), przyciski/linki (nazwa), cele dotykowe. */
async function audit(page: Page): Promise<Audit> {
  return page.evaluate(() => {
    const visible = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || el.closest("[aria-hidden='true'], [hidden], [inert]")) return false;
      // Zawartość zamkniętego <details> (menu na telefonie) nie jest widoczna, choć Chromium daje jej wymiary.
      const closed = el.closest("details:not([open])");
      return !closed || (el.tagName === "SUMMARY" && el.parentElement === closed);
    };
    const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    const name = (el: Element): string => {
      const by = el.getAttribute("aria-labelledby");
      if (by) {
        const t = by.split(/\s+/).map((id) => text(document.getElementById(id))).join(" ").trim();
        if (t) return t;
      }
      const al = el.getAttribute("aria-label")?.trim();
      if (al) return al;
      const labels = (el as HTMLInputElement).labels;
      if (labels && labels.length) {
        const t = [...labels].map((l) => text(l)).join(" ").trim();
        if (t) return t;
      }
      const own = text(el) || (el as HTMLInputElement).value?.trim() || "";
      if (own && !(el instanceof HTMLSelectElement) && !(el instanceof HTMLTextAreaElement)) return own;
      const img = el.querySelector("img[alt], svg title, [role='img'][aria-label]");
      if (img) return (img.getAttribute("alt") ?? img.getAttribute("aria-label") ?? text(img)).trim();
      return el.getAttribute("title")?.trim() ?? "";
    };
    const sel = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.getAttribute("name") ? `[name=${el.getAttribute("name")}]` : ""}${text(el) ? ` "${text(el).slice(0, 25)}"` : ""}`;
    const size = (el: Element) => `${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`;
    const out: Audit = { fields: [], names: [], targets: [] };

    const fields = [...document.querySelectorAll("input, select, textarea")].filter(
      (el) => !["hidden", "submit", "button", "reset", "image"].includes((el as HTMLInputElement).type) && visible(el),
    );
    const ids = new Map<string, number>();
    for (const el of document.querySelectorAll("[id]")) ids.set(el.id, (ids.get(el.id) ?? 0) + 1);
    for (const el of fields) {
      if (!name(el)) out.fields.push(`bez nazwy: ${sel(el)}`);
      if (el.id && (ids.get(el.id) ?? 0) > 1) out.fields.push(`duplikat id: ${sel(el)}`);
    }

    for (const el of document.querySelectorAll("button, a[href], [role='button'], [role='link']")) {
      if (visible(el) && !name(el)) out.names.push(`pusta nazwa: ${sel(el)}`);
    }

    // Cele dotykowe: przyciski, pola i linki w nawigacji (nav/header/footer) — linki w ciągłym tekście wyłączone.
    const small = (box: Element) => {
      const r = box.getBoundingClientRect();
      return r.width < 23.5 || r.height < 23.5;
    };
    const isToggle = (f: Element) => ["checkbox", "radio"].includes((f as HTMLInputElement).type);
    const candidates: Element[] = [
      ...document.querySelectorAll("button, [role='button'], summary"),
      ...fields.filter((f) => !isToggle(f)),
      ...document.querySelectorAll("nav a[href], header a[href], footer a[href]"),
    ];
    // Wyjątek odstępu z SC 2.5.8: mały cel jest OK, gdy koło 24 px wokół jego środka nie dotyka innego celu.
    const others = [...document.querySelectorAll("a[href], button, [role='button'], summary, input, select, textarea")].filter(visible);
    const crowded = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      return others.some((o) => {
        if (o === el || o.contains(el) || el.contains(o)) return false;
        const b = o.getBoundingClientRect();
        const dx = Math.max(b.left - cx, 0, cx - b.right);
        const dy = Math.max(b.top - cy, 0, cy - b.bottom);
        return Math.hypot(dx, dy) < 12;
      });
    };
    for (const el of new Set(candidates)) {
      if (visible(el) && small(el) && crowded(el)) out.targets.push(`${sel(el)} ${size(el)}`);
    }
    for (const el of fields.filter(isToggle)) {
      const box = (el as HTMLInputElement).labels?.[0] ?? el;
      if (small(el) && small(box)) out.targets.push(`${sel(el)} ${size(el)}`);
    }
    return out;
  });
}

for (const v of variants) {
  test.describe(`formularze i klawiatura (${v.name})`, () => {
    test.use({ viewport: v.viewport });

    test("strony z sitemap: nazwy pól i przycisków, unikalne id, cele dotykowe", async ({ context, request }) => {
      test.setTimeout(150_000);
      const problems: string[] = [];
      const queue = await sitemapPaths(request);
      // Only reads the markup of several hundred pages, so four plain pages share the list: no wait for the handlers, and
      // one after another they no longer fit the time limit on a busy machine.
      const scan = async () => {
        const page = await context.newPage();
        for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
          await page.goto(path, { waitUntil: "load" });
          const a = await audit(page);
          const checks: [string, string[]][] = [
            ["pola", a.fields],
            ["nazwy", a.names],
            ...(v.name === "telefon" ? ([["cele", a.targets]] as [string, string[]][]) : []),
          ];
          for (const [kind, list] of checks) {
            if (list.length && !KNOWN.has(`${path}|${kind}`)) problems.push(`${path} [${kind}]: ${list.slice(0, 4).join(" ; ")}`);
          }
        }
      };
      await Promise.all(Array.from({ length: 4 }, scan));
      expect(problems, problems.join("\n")).toEqual([]);
    });

    test("Tab na stronach z kalkulatorami: fokus wędruje i nie trafia na ukryte elementy", async ({ page, request }) => {
      test.setTimeout(150_000);
      const problems: string[] = [];
      const paths = (await sitemapPaths(request)).filter((p) => p.startsWith("/kalkulatory/") || p.startsWith("/narzedzia/"));
      expect(paths.length).toBeGreaterThan(3);
      for (const path of paths) {
        if (KNOWN.has(`${path}|tab`)) continue;
        await page.goto(path, { waitUntil: "load" });
        const seen: string[] = [];
        for (let i = 0; i < 25; i++) {
          await page.keyboard.press("Tab");
          const info = await page.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body) return { id: "body", bad: "" };
            const cs = getComputedStyle(el);
            const bad = cs.display === "none" ? "display:none" : cs.visibility === "hidden" ? "visibility:hidden" : el.closest("[aria-hidden='true']") ? "aria-hidden" : "";
            const idx = [...document.querySelectorAll(el.tagName)].indexOf(el);
            return { id: `${el.tagName}#${el.id}:${idx}:${(el.textContent ?? "").trim().slice(0, 20)}`, bad };
          });
          if (info.bad) problems.push(`${path}: fokus na ukrytym elemencie (${info.bad}) ${info.id}`);
          seen.push(info.id);
        }
        if (new Set(seen).size < 5) problems.push(`${path}: pułapka klawiatury? tylko ${new Set(seen).size} różnych elementów w 25 Tabach`);
        for (let i = 0; i + 5 < seen.length; i++) {
          if (new Set(seen.slice(i, i + 6)).size === 1) {
            problems.push(`${path}: fokus utknął na ${seen[i]}`);
            break;
          }
        }
      }
      expect(problems, problems.join("\n")).toEqual([]);
    });

    test("kalkulator tempa: błędny czas daje komunikat w regionie alert/aria-live", async ({ page }) => {
      await page.goto("/kalkulatory/tempo-czas-dystans");
      await page.getByPlaceholder("np. 49:30").fill("abc");
      const live = page.locator("main [role='alert'], main [aria-live='polite'], main [aria-live='assertive'], main [role='status']");
      await expect(live.filter({ hasText: /\S/ }).first()).toBeVisible();
    });

    test("kalkulator tempa: Enter w polu nie przeładowuje strony ani nie dopisuje parametrów", async ({ page }) => {
      await page.goto("/kalkulatory/tempo-czas-dystans");
      const before = page.url();
      // Znacznik w oknie ginie przy przeładowaniu dokumentu (nawigacja w tej samej stronie go nie rusza).
      await page.evaluate(() => {
        (window as unknown as { __noReload: boolean }).__noReload = true;
      });
      const field = page.getByPlaceholder("np. 49:30");
      await field.fill("50:00");
      await field.press("Enter");
      await page.waitForTimeout(500);
      expect(page.url()).toBe(before);
      expect(page.url()).not.toContain("?");
      expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload), "dokument przeładowany po Enter").toBe(true);
      await expect(field).toHaveValue("50:00");
    });
  });
}
