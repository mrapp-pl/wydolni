// Generuje packages/core/src/generic-foods.data.ts z USDA FoodData Central SR Legacy (CC0) i mapping.cjs.
// Dane (ok. 6 MB, nie trzymamy ich w repo):
//   https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
// Użycie (z katalogu packages/core, po rozpakowaniu archiwum):
//   node scripts/generic-foods/generate.cjs <katalog z food.csv> src/generic-foods.data.ts
const fs = require("node:fs");
const path = require("node:path");
const mapping = require("./mapping.cjs");

const [dir, out] = process.argv.slice(2);
const NUTRIENTS = { 1008: "kcal", 1003: "proteinG", 1005: "carbsG", 1004: "fatG", 2000: "sugarG", 1079: "fiberG", 1093: "sodiumMg" };

function csvRows(file) {
  const text = fs.readFileSync(path.join(dir, file), "utf8");
  const rows = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line) continue;
    const cells = [];
    const re = /"((?:[^"]|"")*)"(,|$)/g;
    let m;
    while ((m = re.exec(line))) {
      cells.push(m[1].replace(/""/g, '"'));
      if (m[2] === "") break;
    }
    rows.push(cells);
  }
  return rows;
}

const wanted = new Set(mapping.map((m) => String(m[2])));
const desc = new Map(csvRows("food.csv").filter((r) => wanted.has(r[0])).map((r) => [r[0], r[2]]));
const values = new Map();
for (const r of csvRows("food_nutrient.csv")) {
  const [, fdc, nutrient, amount] = r;
  if (!wanted.has(fdc) || !NUTRIENTS[nutrient]) continue;
  if (!values.has(fdc)) values.set(fdc, {});
  values.get(fdc)[NUTRIENTS[nutrient]] = Number(amount);
}
const portions = new Map();
for (const r of csvRows("food_portion.csv")) {
  const fdc = r[1];
  if (!wanted.has(fdc)) continue;
  if (!portions.has(fdc)) portions.set(fdc, []);
  portions.get(fdc).push({ amount: Number(r[3]), text: `${r[5]} ${r[6]}`.trim(), grams: Number(r[7]) });
}

const r1 = (n) => Math.round(n * 10) / 10;
const problems = [];
const items = mapping.map(([code, name, fdc, opts = {}]) => {
  const id = String(fdc);
  const v = values.get(id);
  if (!desc.has(id) || !v) {
    problems.push(`${code}: brak ${fdc} w danych`);
    return null;
  }
  for (const key of ["kcal", "proteinG", "carbsG", "fatG"]) if (typeof v[key] !== "number") problems.push(`${code}: brak ${key}`);
  let pieceG = null;
  let pieceText = null;
  if (opts.piece) {
    const word = new RegExp(`\\b${opts.piece}\\b`, "i");
    const p = (portions.get(id) ?? []).find((row) => word.test(row.text) && row.amount === 1);
    if (p) {
      pieceG = r1(p.grams);
      pieceText = p.text;
    } else problems.push(`${code}: nie znaleziono porcji „${opts.piece}” (${(portions.get(id) ?? []).map((p) => p.text).join(" | ")})`);
  }
  return {
    code,
    name,
    ...(opts.aliases ? { aliases: opts.aliases } : {}),
    kcal: r1(v.kcal ?? 0),
    proteinG: r1(v.proteinG ?? 0),
    carbsG: r1(v.carbsG ?? 0),
    fatG: r1(v.fatG ?? 0),
    sugarG: typeof v.sugarG === "number" ? r1(v.sugarG) : null,
    fiberG: typeof v.fiberG === "number" ? r1(v.fiberG) : null,
    saltG: typeof v.sodiumMg === "number" ? Math.round((v.sodiumMg * 2.5) / 10) / 100 : null,
    pieceG,
    fdcId: fdc,
    _desc: desc.get(id),
    _piece: pieceText,
  };
});

if (problems.length) {
  console.log("PROBLEMY:\n" + problems.join("\n"));
}
const ok = items.filter(Boolean);
const lines = ok.map((i) => {
  const { _desc, _piece, ...rest } = i;
  return `  // ${_desc}${_piece ? ` · sztuka: 1 ${_piece}` : ""}\n  ${JSON.stringify(rest)},`;
});
const header = `// Wygenerowane przez skrypt z USDA FoodData Central, SR Legacy (wydanie 2018-04), domena publiczna (CC0 1.0):
// U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.
// Wartości na 100 g części jadalnej; sól = sód × 2,5. Polskie nazwy i wybór produktów: Wydolni (opis USDA nad wpisem).
// Nie edytuj wartości ręcznie — zmiana produktu = nowy wpis z innym fdcId (wybór: scripts/generic-foods/mapping.cjs, generator: scripts/generic-foods/generate.cjs).

import type { GenericFood } from "./generic-foods";

export const GENERIC_FOODS_DATA: readonly GenericFood[] = [
${lines.join("\n")}
];
`;
fs.writeFileSync(out, header);
console.log(`zapisano ${ok.length} produktów do ${out}`);
for (const i of ok) console.log(`${i.code.padEnd(28)} ${String(i.kcal).padStart(6)} kcal  B ${i.proteinG}  W ${i.carbsG}  T ${i.fatG}  szt ${i.pieceG ?? "-"}`);
