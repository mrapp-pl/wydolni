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

/** true = pomiń budowanie. */
export function shouldSkipBuild({ ref, previousSha, changedFiles }) {
  if (ref !== "main") return false; // reguła dotyczy tylko produkcji
  if (!previousSha) return false;
  if (!changedFiles) return false;
  return onlyDocsAndTests(changedFiles);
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
  const skip = shouldSkipBuild({ ref, previousSha, changedFiles });
  console.log(skip ? "Tylko dokumenty/testy — pomijam wdrożenie." : "Zmiana w aplikacji — buduję.");
  process.exit(skip ? 0 : 1);
}
