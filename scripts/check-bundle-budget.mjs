// Budżet rozmiaru paczek JS/CSS (gzip) na stronę publiczną — uruchamiany po `pnpm --filter @wydolni/web build`.
// Czyta wyrenderowane HTML-e z `.next/server/app`, zbiera unikalne pliki `/_next/static/*.js|css` i sumuje ich gzip.
// Progi dobrane do stanu z 30.11.2026 (+~12% zapasu): chronią przed skokiem, nie wymuszają optymalizacji.
// Przekroczenie = czerwony krok CI — popraw paczkę albo uzasadnij podniesienie progu w PR.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

/** Progi w bajtach gzip. Pierwsza pasująca reguła wygrywa; `js` = suma JS strony, `css` = suma CSS. */
export const BUDGETS = [
  { name: "kalkulatory, narzędzia i widżety (interaktywne)", match: /^\/((kalkulatory|narzedzia|embed)\/[^/]+|odznaka|postanowienie|plany\/od-zera-do-5-km|starty\/[^/]+)$/, js: 390_000, css: 14_000 },
  { name: "strony z formularzami i katalogiem", match: /^\/(katalog|plan-na-cel|rejestracja|logowanie)(\/|$)/, js: 420_000, css: 14_000 },
  { name: "strony treści (domyślne)", match: /^\//, js: 245_000, css: 14_000 },
];

/** Strony poza zakresem budżetu publicznego: aplikacja po zalogowaniu, panel, wnętrza Next. */
const SKIP = /^\/(app|admin|witaj|offline|_not-found|_global-error)(\/|$)/;

export function budgetFor(route) {
  return BUDGETS.find((b) => b.match.test(route));
}

export function assetsOf(html) {
  return [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))];
}

export function measure(html, readAsset) {
  let js = 0;
  let css = 0;
  for (const a of assetsOf(html)) {
    const size = zlib.gzipSync(readAsset(a)).length;
    if (a.endsWith(".js")) js += size;
    else css += size;
  }
  return { js, css };
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

export function check(nextDir) {
  const appDir = path.join(nextDir, "server", "app");
  const rows = [];
  for (const file of walk(appDir).filter((f) => f.endsWith(".html"))) {
    let route = "/" + path.relative(appDir, file).replace(/\.html$/, "").replace(/\\/g, "/");
    route = route.replace(/\/index$/, "") || "/";
    if (SKIP.test(route) || route.includes("[")) continue;
    const m = measure(fs.readFileSync(file, "utf8"), (a) => fs.readFileSync(path.join(nextDir, a.replace(/^\/_next\//, ""))));
    const b = budgetFor(route);
    rows.push({ route, ...m, budget: b, over: m.js > b.js || m.css > b.css });
  }
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rows = check(process.argv[2] ?? "apps/web/.next");
  if (rows.length < 20) {
    console.error(`Za mało stron (${rows.length}) — czy build się wykonał?`);
    process.exit(1);
  }
  const kb = (n) => (n / 1000).toFixed(0);
  const over = rows.filter((r) => r.over);
  for (const r of over) console.error(`PRZEKROCZONO ${r.route}: JS ${kb(r.js)}/${kb(r.budget.js)} KB, CSS ${kb(r.css)}/${kb(r.budget.css)} KB (${r.budget.name})`);
  console.log(`Budżet paczek: ${rows.length} stron, największy JS ${kb(Math.max(...rows.map((r) => r.js)))} KB gzip, przekroczeń: ${over.length}`);
  process.exit(over.length ? 1 : 0);
}
