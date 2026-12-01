// pnpm --filter @wydolni/agents check <plik.md | slug> [--fetch] [--refresh] [--json]
// --fetch: pobiera brakujące źródła (robots.txt + TDM), liczy odcisk n-gramów w pamięci i zapisuje tylko skróty.
// Kod wyjścia 1, gdy bramki mają błędy (fail-closed).

import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { checkDraft, formatReport } from "../check";
import { parsePost } from "../content";
import { warsawDate } from "../date";
import { makeFingerprint, type Fingerprint } from "../fingerprint";
import { htmlToText } from "../html";
import { createPoliteFetcher } from "../http";
import { contentPaths, inboxTitles, loadFingerprint, postFile, saveFingerprint } from "../repo";
import { blockedHosts, loadSources, portalHosts } from "../sources";
import { parseArgs } from "./args";

const { flags, positional } = parseArgs(process.argv.slice(2));
const target = positional[0];
if (!target) {
  console.error("Użycie: check <plik.md | slug> [--fetch] [--refresh] [--json]");
  process.exit(2);
}

const paths = contentPaths();
const initCwd = process.env.INIT_CWD ?? process.cwd();
const file = target.endsWith(".md") ? (isAbsolute(target) ? target : resolve(initCwd, target)) : postFile(paths.drafts, target);
if (!existsSync(file)) {
  console.error(`Nie ma pliku: ${file}`);
  process.exit(2);
}

const text = readFileSync(file, "utf8");
const sources = loadSources();
const parsed = parsePost(text);
const fingerprints: Fingerprint[] = [];

if (parsed.ok) {
  const fetcher = createPoliteFetcher({
    userAgent: sources.userAgent,
    robotsToken: sources.robotsToken,
    blockedHosts: blockedHosts(sources),
  });
  for (const source of parsed.post.frontmatter.sources) {
    let fp = flags.refresh === true ? null : loadFingerprint(source.url, paths);
    if (!fp && (flags.fetch === true || flags.refresh === true)) {
      const res = await fetcher.get(source.url);
      if (res.ok) {
        const plain = res.contentType.includes("html") ? htmlToText(res.body) : res.body;
        fp = makeFingerprint(source.url, plain, warsawDate());
        saveFingerprint(fp, paths);
        if (flags.json !== true) console.log(`  odcisk: ${source.name} (${fp.hashes.length} n-gramów)`);
      } else if (flags.json !== true) {
        console.log(`  pominięto: ${source.name} — ${res.reason}`);
      }
    }
    if (fp) fingerprints.push(fp);
  }
}

const report = checkDraft(text, {
  fingerprints,
  sourceTitles: inboxTitles(paths),
  portalHosts: portalHosts(sources),
});

if (flags.json === true) console.log(JSON.stringify(report, null, 2));
else console.log(`\nKontrola: ${file}\n\n${formatReport(report)}`);
process.exit(report.ok ? 0 : 1);
