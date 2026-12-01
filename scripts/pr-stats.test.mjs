import assert from "node:assert/strict";
import { test } from "node:test";
import { lastDays, prStats, renderStats, warsawDay } from "./pr-stats.mjs";

test("dzień liczony w Europe/Warsaw", () => {
  assert.equal(warsawDay("2026-11-28T23:30:00Z"), "2026-11-29");
  assert.equal(warsawDay("2026-07-01T21:59:00Z"), "2026-07-01");
  assert.equal(warsawDay("2026-07-01T22:00:00Z"), "2026-07-02");
});

test("ostatnie dni przez granicę miesiąca", () => {
  assert.deepEqual(lastDays("2026-12-02", 4), ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
});

test("liczby łącznie i dziennie", () => {
  const prs = [
    { createdAt: "2026-11-28T10:00:00Z", mergedAt: "2026-11-29T09:00:00Z", state: "MERGED" },
    { createdAt: "2026-11-29T10:00:00Z", mergedAt: null, state: "OPEN" },
    { createdAt: "2026-11-29T11:00:00Z", mergedAt: null, state: "CLOSED" },
    { createdAt: "2026-10-01T10:00:00Z", mergedAt: "2026-10-01T12:00:00Z", state: "MERGED" },
  ];
  const stats = prStats(prs, "2026-11-29", 3);
  assert.deepEqual(
    { total: stats.total, merged: stats.merged, open: stats.open, closed: stats.closed },
    { total: 4, merged: 2, open: 1, closed: 1 },
  );
  assert.deepEqual(stats.daily, [
    { day: "2026-11-27", opened: 0, merged: 0 },
    { day: "2026-11-28", opened: 1, merged: 0 },
    { day: "2026-11-29", opened: 2, merged: 1 },
  ]);
  const md = renderStats(stats, "2026-11-29");
  assert.match(md, /\| 4 \| 2 \| 1 \| 1 \|/);
  assert.match(md, /\| 2026-11-29 \| 2 \| 1 \|/);
});
