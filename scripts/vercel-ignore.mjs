// Vercel "Ignored Build Step": pomija wdrożenie produkcji, gdy od ostatniego wdrożenia
// zmieniły się wyłącznie dokumenty i testy (limit ok. 100 wdrożeń dziennie na darmowym planie).
// Kody wyjścia Vercela: 0 = pomiń budowanie, 1 = buduj. W razie wątpliwości zawsze budujemy.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/** Ścieżki, których zmiana nie wpływa na działającą aplikację. */
const SKIPPABLE = [
  /^docs\//,
  /^agents\//,
  /^\.github\//,
  /^scripts\//,
  /(^|\/)__tests__\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  // Dokumenty Markdown w repo — ale nie treści aplikacji (wpisy bloga w content/).
  /^(?!content\/).*\.md$/,
];

/** true, gdy każda zmieniona ścieżka jest dokumentem lub testem (i lista nie jest pusta). */
export function onlyDocsAndTests(files) {
  const list = files.map((f) => f.trim()).filter(Boolean);
  if (list.length === 0) return false;
  return list.every((f) => SKIPPABLE.some((re) => re.test(f)));
}

/** Najkrótszy odstęp między wdrożeniami produkcji (decyzja właściciela 3.12.2026: limit miejsca i wdrożeń na darmowym planie). */
export const MIN_PRODUCTION_GAP_SECONDS = 2 * 60 * 60;

/** Dopisek w opisie commita, który wymusza wdrożenie mimo odstępu (np. pilna poprawka). */
export const FORCE_DEPLOY_MARK = "[deploy now]";

/**
 * true = pomiń budowanie. Produkcja (`main`) jest pomijana, gdy od ostatniego wdrożenia zmieniły się tylko dokumenty
 * i testy albo gdy ostatnie wdrożenie było mniej niż 2 h temu — kolejne wdrożenie po tym czasie zabierze wszystkie
 * zmiany naraz. W razie wątpliwości (brak danych, błąd gita) zawsze budujemy.
 */
export function shouldSkipBuild({ ref, previousSha, changedFiles, previousCommitTime = null, now = null, commitMessage = "" }) {
  if (ref !== "main") return false; // reguła dotyczy tylko produkcji
  if (!previousSha) return false;
  if (!changedFiles) return false;
  if (onlyDocsAndTests(changedFiles)) return true;
  if (commitMessage.includes(FORCE_DEPLOY_MARK)) return false;
  if (previousCommitTime === null || now === null) return false;
  return now - previousCommitTime < MIN_PRODUCTION_GAP_SECONDS;
}

function commitTime(sha) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%ct", sha], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const n = Number(out);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function changedSince(previousSha) {
  try {
    const out = execFileSync("git", ["diff", "--name-only", `${previousSha}..HEAD`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out.split("\n");
  } catch {
    return null; // np. płytki klon bez poprzedniego commita — budujemy
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const previousSha = process.env.VERCEL_GIT_PREVIOUS_SHA ?? "";
  const ref = process.env.VERCEL_GIT_COMMIT_REF ?? "";
  const changedFiles = previousSha ? changedSince(previousSha) : null;
  const skip = shouldSkipBuild({
    ref,
    previousSha,
    changedFiles,
    previousCommitTime: previousSha ? commitTime(previousSha) : null,
    now: Math.floor(Date.now() / 1000),
    commitMessage: process.env.VERCEL_GIT_COMMIT_MESSAGE ?? "",
  });
  console.log(skip ? "Pomijam wdrożenie (tylko dokumenty/testy albo mniej niż 2 h od poprzedniego)." : "Buduję.");
  process.exit(skip ? 0 : 1);
}
