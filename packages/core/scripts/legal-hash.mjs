// Aktualizuje `sha256` w rejestrze Dokumentów (src/legal-documents.ts) na podstawie plików docs/legal/*.md.
// Uruchom po każdej zmianie treści Dokumentu: `pnpm --filter @wydolni/core legal:hash`.
// Hash = SHA-256 treści po normalizacji (bez BOM, końce linii LF) — tak samo jak legalDocumentHash().
// Wersji i statusu skrypt nie zmienia: to decyzja właścicieli (wpis ręczny w rejestrze).

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const registryUrl = new URL("../src/legal-documents.ts", import.meta.url);
const legalDir = new URL("../../../docs/legal/", import.meta.url);

let source = readFileSync(registryUrl, "utf8");
const entry = /file: "([^"]+\.md)",([\s\S]*?)sha256: "([0-9a-f]{64})"/g;
let changed = 0;
source = source.replace(entry, (match, file, middle, oldHash) => {
  const text = readFileSync(new URL(file, legalDir), "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const hash = createHash("sha256").update(text, "utf8").digest("hex");
  if (hash !== oldHash) {
    changed++;
    console.log(`${file}: ${hash}`);
  }
  return `file: "${file}",${middle}sha256: "${hash}"`;
});
writeFileSync(registryUrl, source);
console.log(changed ? `Zaktualizowano ${changed} hash(e).` : "Hashe aktualne.");
