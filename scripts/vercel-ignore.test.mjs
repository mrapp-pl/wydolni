import { test } from "node:test";
import assert from "node:assert/strict";
import { onlyDocsAndTests, shouldSkipBuild } from "./vercel-ignore.mjs";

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
