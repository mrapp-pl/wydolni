// Work limits (agents/ZASADY.md, "Stop rules"): stops the team from polishing the same screen over and over.
// A `feat` PR may not touch a screen that already got MAX_FEATURES feature changes within WINDOW_DAYS.
// Fixes, tests, refactors and requests of the owner ("[owner]" in the PR title) pass.
// Local use before starting work: node scripts/check-work-limits.mjs --list
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const WINDOW_DAYS = 14;
export const MAX_FEATURES = 3;
export const OWNER_MARK = "[owner]";
/** PRs opened before the limits existed are judged by the reviewer alone. */
export const FIRST_LIMITED_PR = 2461;

const SCREEN = /^(apps\/web\/src\/(components\/(?!ui\/)|app\/app\/)|apps\/mobile\/src\/(app\/|components\/(?!ui\/))).*\.tsx$/;
const FEATURE = /^feat(\([^)]*\))?!?:/;

export const isScreen = (path) => SCREEN.test(path) && !/\.(test|spec)\.tsx$/.test(path);
export const isFeature = (title) => FEATURE.test(title.trim());

/** `git log --name-only --format=@@%s` → number of feature changes per screen. */
export function countFeatures(log) {
  const counts = new Map();
  let feature = false;
  for (const line of log.split("\n")) {
    if (line.startsWith("@@")) feature = isFeature(line.slice(2));
    else if (feature && isScreen(line)) counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return counts;
}

/** Screens of this PR that are closed for new features, most changed first. */
export function closedScreens({ title, number, files, counts }) {
  if (!isFeature(title) || title.includes(OWNER_MARK)) return [];
  if (number !== null && number < FIRST_LIMITED_PR) return [];
  return files
    .filter((f) => isScreen(f) && (counts.get(f) ?? 0) >= MAX_FEATURES)
    .map((file) => ({ file, count: counts.get(file) }))
    .sort((a, b) => b.count - a.count || a.file.localeCompare(b.file));
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

function main() {
  const log = git("log", "origin/main", "--first-parent", `--since=${WINDOW_DAYS} days ago`, "--name-only", "--format=@@%s");
  const counts = countFeatures(log);

  if (process.argv.includes("--list")) {
    const closed = [...counts].filter(([, n]) => n >= MAX_FEATURES).sort((a, b) => b[1] - a[1]);
    console.log(`Closed for new features (${MAX_FEATURES} or more in ${WINDOW_DAYS} days): ${closed.length}`);
    for (const [file, n] of closed) console.log(`${String(n).padStart(3)}  ${file}`);
    return;
  }

  const title = process.env.PR_TITLE ?? "";
  if (title === "") return console.log("Work limits: no PR title, nothing to check.");
  const number = process.env.PR_NUMBER ? Number(process.env.PR_NUMBER) : null;
  const files = git("diff", "--name-only", "origin/main...HEAD").split("\n").filter(Boolean);
  const closed = closedScreens({ title, number, files, counts });
  if (closed.length === 0) return console.log("Work limits: OK.");
  console.error(`These screens already got ${MAX_FEATURES} or more features in the last ${WINDOW_DAYS} days:`);
  for (const { file, count } of closed) console.error(`  ${count}  ${file}`);
  console.error(`Take something else, or wait. Only a request of the owner passes ("${OWNER_MARK}" in the title, with their words in the description).`);
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
