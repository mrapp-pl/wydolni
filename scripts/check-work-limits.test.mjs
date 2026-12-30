import assert from "node:assert/strict";
import { test } from "node:test";
import { closedScreens, countFeatures, FIRST_LIMITED_PR, isFeature, isScreen, MAX_FEATURES } from "./check-work-limits.mjs";

const TODAY = "apps/web/src/components/dashboard/DashboardScreen.tsx";
const PLAN = "apps/web/src/components/plan/PlanView.tsx";
const counts = new Map([[TODAY, MAX_FEATURES], [PLAN, MAX_FEATURES - 1]]);
const pr = (over) => closedScreens({ title: "feat(web): one more line", number: FIRST_LIMITED_PR, files: [TODAY, PLAN], counts, ...over });

test("screens are pages and components, not tests, shared controls or core", () => {
  assert.ok(isScreen(TODAY));
  assert.ok(isScreen("apps/mobile/src/app/(tabs)/index.tsx"));
  assert.ok(isScreen("apps/web/src/app/app/plan/page.tsx"));
  for (const f of ["apps/web/src/components/ui/Button.tsx", "apps/web/src/components/plan/PlanView.test.tsx", "packages/core/src/pace.ts", "apps/web/src/app/blog/page.tsx"]) assert.ok(!isScreen(f), f);
});

test("only feature titles count", () => {
  for (const t of ["feat: a", "feat(web): a", "feat(web,core)!: a"]) assert.ok(isFeature(t), t);
  for (const t of ["fix(web): a", "features: a", "docs: feat: a"]) assert.ok(!isFeature(t), t);
});

test("counts feature commits per screen and skips the rest", () => {
  const log = ["@@feat(web): a", "", TODAY, "packages/core/src/pace.ts", "@@fix(web): b", "", TODAY, "@@feat: c", "", TODAY, PLAN].join("\n");
  assert.deepEqual([...countFeatures(log)], [[TODAY, 2], [PLAN, 1]]);
});

test("a feature on a full screen is stopped, the other screen passes", () => {
  assert.deepEqual(pr({}), [{ file: TODAY, count: MAX_FEATURES }]);
  assert.deepEqual(pr({ files: [PLAN] }), []);
});

test("fixes, requests of the owner and older PRs pass", () => {
  assert.deepEqual(pr({ title: "fix(web): total is wrong" }), []);
  assert.deepEqual(pr({ title: "feat(web): one more line [owner]" }), []);
  assert.deepEqual(pr({ number: FIRST_LIMITED_PR - 1 }), []);
});
