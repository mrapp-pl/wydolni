import { test } from "node:test";
import assert from "node:assert/strict";
import { onlyDocsAndTests, shouldSkipBuild, MIN_PRODUCTION_GAP_SECONDS, FORCE_DEPLOY_MARK } from "./vercel-ignore.mjs";

test("dokumenty i testy są pomijane", () => {
  assert.equal(onlyDocsAndTests(["docs/plan.md", "README.md", "agents/ZASADY.md"]), true);
  assert.equal(onlyDocsAndTests(["packages/core/src/pace.test.ts", ".github/workflows/ci.yml"]), true);
  assert.equal(onlyDocsAndTests(["apps/web/src/__tests__/a.ts", "scripts/pr-stats.mjs"]), true);
});

test("kod aplikacji, konfiguracja i treści bloga wdrażają się", () => {
  assert.equal(onlyDocsAndTests(["apps/web/src/app/page.tsx"]), false);
  assert.equal(onlyDocsAndTests(["docs/a.md", "packages/core/src/pace.ts"]), false);
  assert.equal(onlyDocsAndTests(["content/blog/wpis.md"]), false);
  assert.equal(onlyDocsAndTests(["apps/web/vercel.json"]), false);
  assert.equal(onlyDocsAndTests(["pnpm-lock.yaml"]), false);
});

test("pusta lista nie pomija", () => {
  assert.equal(onlyDocsAndTests([]), false);
  assert.equal(onlyDocsAndTests(["", "\n"]), false);
});

test("shouldSkipBuild: brak poprzedniego SHA, błąd gita lub inna gałąź → buduj", () => {
  const docs = ["docs/a.md"];
  assert.equal(shouldSkipBuild({ ref: "main", previousSha: "abc", changedFiles: docs }), true);
  assert.equal(shouldSkipBuild({ ref: "main", previousSha: "", changedFiles: docs }), false);
  assert.equal(shouldSkipBuild({ ref: "main", previousSha: "abc", changedFiles: null }), false);
  assert.equal(shouldSkipBuild({ ref: "claude/x", previousSha: "abc", changedFiles: docs }), false);
});

test("shouldSkipBuild: produkcja najwyżej co 2 h", () => {
  const app = ["apps/web/src/app/page.tsx"];
  const base = { ref: "main", previousSha: "abc", changedFiles: app };
  const t0 = 1_800_000_000;
  assert.equal(shouldSkipBuild({ ...base, previousCommitTime: t0, now: t0 + 30 * 60 }), true);
  assert.equal(shouldSkipBuild({ ...base, previousCommitTime: t0, now: t0 + MIN_PRODUCTION_GAP_SECONDS }), false);
  assert.equal(shouldSkipBuild({ ...base, previousCommitTime: t0, now: t0 + 30 * 60, commitMessage: `fix: x ${FORCE_DEPLOY_MARK}` }), false);
  // brak danych o czasie → budujemy
  assert.equal(shouldSkipBuild({ ...base, previousCommitTime: null, now: t0 }), false);
  // gałęzie inne niż main bez zmian reguły
  assert.equal(shouldSkipBuild({ ...base, ref: "agent/x", previousCommitTime: t0, now: t0 + 60 }), false);
});
