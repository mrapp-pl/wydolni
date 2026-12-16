// Odczyt arkusza .xlsx (np. plan trenera) bez zależności: ZIP z central directory, deflate przez platformowe
// `DecompressionStream` (przeglądarki i Node 18+), XML małym parserem tekstowym. Zwraca siatkę tekstu i komentarze komórek.
// Plik nigdy nie jest wykonywany ani wysyłany; limity rozmiaru chronią przed „zip bombą”.

export interface ReadSheet {
  name: string;
  grid: string[][];
  /** komentarze komórek: adres A1 → tekst */
  comments: Map<string, string>;
}

const MAX_ENTRY_BYTES = 20 * 1024 * 1024;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_ENTRY_BYTES) {
      await reader.cancel();
      throw new Error("Plik w archiwum jest zbyt duży");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export interface ZipReadOptions {
  /** Which entries to extract (default: the XML parts of a workbook). */
  match?: (name: string) => boolean;
  /** Archive size limit (default 10 MB, enough for a workbook). */
  maxFileBytes?: number;
  /** Limit on the sum of extracted entries (default: no extra limit beyond the per-entry one). */
  maxTotalBytes?: number;
}

const XLSX_PART = (name: string) => /\.(xml|rels)$/i.test(name);

/** Wpisy ZIP (kompresja 0 lub 8) jako tekst UTF-8: ścieżka → treść. Tylko wpisy spełniające `match`. */
export async function readZipEntries(bytes: Uint8Array, options: ZipReadOptions = {}): Promise<Map<string, string>> {
  const match = options.match ?? XLSX_PART;
  if (bytes.length > (options.maxFileBytes ?? MAX_FILE_BYTES)) throw new Error("Plik jest zbyt duży");
  let total = 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("To nie jest plik .xlsx");
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true);
  // ZIP64 (very large archives) is not supported: the caller asks the user to unzip and pick the files.
  if (count === 0xffff || pos === 0xffffffff) throw new Error("Archiwum ZIP64 nie jest obsługiwane");
  const decoder = new TextDecoder();
  const out = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error("Uszkodzone archiwum");
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const local = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;
    if (!match(name)) continue;
    if (local + 30 > bytes.length) throw new Error("Uszkodzone archiwum");
    const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const raw = bytes.subarray(dataStart, dataStart + compSize);
    if (method === 0 && raw.length > MAX_ENTRY_BYTES) throw new Error("Plik w archiwum jest zbyt duży");
    const data = method === 0 ? raw : method === 8 ? await inflateRaw(raw) : null;
    if (data === null) throw new Error("Nieobsługiwana kompresja");
    total += data.length;
    if (options.maxTotalBytes !== undefined && total > options.maxTotalBytes) throw new Error("Archiwum jest zbyt duże");
    out.set(name, decoder.decode(data));
  }
  return out;
}

const decodeXml = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[e.toLowerCase()] ?? "";
  });

/** Tekst z elementów <t> (z pominięciem podglądu fonetycznego <rPh>). */
function textOf(xml: string): string {
  const clean = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let out = "";
  for (const m of clean.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) out += decodeXml(m[1] ?? "");
  return out;
}

function columnIndex(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return m?.[1] !== undefined ? decodeXml(m[1]) : null;
}

function parseSheet(xml: string, shared: readonly string[]): string[][] {
  const grid: string[][] = [];
  for (const cell of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const tag = cell[1] ?? "";
    const ref = /^([A-Za-z]{1,3})(\d{1,6})$/.exec(attr(tag, "r") ?? "");
    if (!ref) continue;
    const row = Number(ref[2]) - 1;
    const col = columnIndex(ref[1]!);
    if (row > 5000 || col > 200) continue;
    const body = cell[2] ?? "";
    const type = attr(tag, "t");
    let value = "";
    if (type === "s") value = shared[Number(/<v>(\d+)<\/v>/.exec(body)?.[1])] ?? "";
    else if (type === "inlineStr") value = textOf(body);
    else value = decodeXml(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "");
    // Number cells from some exporters (Google Sheets) come as `3.0` — the sheet shows 3, so read it as typed.
    if ((type === null || type === "n") && /^-?\d+\.0+$/.test(value)) value = value.replace(/\.0+$/, "");
    if (value === "") continue;
    const r = (grid[row] ??= []);
    for (let i = r.length; i < col; i++) r[i] = "";
    r[col] = value;
  }
  for (let i = 0; i < grid.length; i++) grid[i] ??= [];
  return grid;
}

/**
 * New Excel keeps a threaded comment's legacy copy as `[Threaded comment] Your version of Excel… Comment: <text> Reply: <text>`.
 * Keep only what people wrote: the comment and its replies, one per line.
 */
export function cleanThreadedComment(text: string): string {
  if (!/^\s*\[Threaded comment\]/i.test(text)) return text;
  const start = text.search(/^\s*Comment:\s*$/im);
  if (start === -1) return text;
  return text
    .slice(start)
    .split(/^\s*(?:Comment|Reply):\s*$/im)
    .map((part) => part.split("\n").map((line) => line.trim()).filter((line) => line !== "").join(" "))
    .filter((part) => part !== "")
    .join("\n");
}

function parseComments(xml: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const c of xml.matchAll(/<comment\b([^>]*)>([\s\S]*?)<\/comment>/g)) {
    const ref = attr(c[1] ?? "", "ref");
    const text = cleanThreadedComment(textOf(c[2] ?? "").trim());
    if (ref && text !== "") out.set(ref.toUpperCase(), text);
  }
  return out;
}

const resolvePath = (base: string, target: string): string => {
  if (target.startsWith("/")) return target.slice(1);
  const parts = base.split("/").slice(0, -1);
  for (const seg of target.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
};

function relationships(xml: string | undefined, from: string): Map<string, { type: string; path: string }> {
  const out = new Map<string, { type: string; path: string }>();
  for (const m of (xml ?? "").matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = attr(m[1] ?? "", "Id");
    const target = attr(m[1] ?? "", "Target");
    if (id && target) out.set(id, { type: attr(m[1] ?? "", "Type") ?? "", path: resolvePath(from, target) });
  }
  return out;
}

/** Wszystkie arkusze skoroszytu: nazwa, siatka tekstu i komentarze komórek. */
export async function readXlsx(bytes: Uint8Array): Promise<ReadSheet[]> {
  const files = await readZipEntries(bytes);
  const book = files.get("xl/workbook.xml");
  if (!book) throw new Error("To nie jest plik .xlsx");
  const shared: string[] = [];
  for (const si of (files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)) shared.push(textOf(si[1] ?? ""));
  const rels = relationships(files.get("xl/_rels/workbook.xml.rels"), "xl/workbook.xml");
  const sheets: ReadSheet[] = [];
  for (const s of book.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const rid = attr(s[1] ?? "", "r:id");
    const path = rid ? rels.get(rid)?.path : undefined;
    const xml = path ? files.get(path) : undefined;
    if (!path || xml === undefined) continue;
    const comments = new Map<string, string>();
    const sheetRels = relationships(files.get(path.replace(/([^/]+)$/, "_rels/$1.rels")), path);
    for (const rel of sheetRels.values()) {
      if (rel.type.endsWith("/comments")) for (const [k, v] of parseComments(files.get(rel.path) ?? "")) comments.set(k, v);
    }
    sheets.push({ name: attr(s[1] ?? "", "name") ?? "", grid: parseSheet(xml, shared), comments });
  }
  return sheets;
}
