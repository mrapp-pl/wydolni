import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "./i18n";

// The phone readiness card shows the same "last hard session" line as the web card (#2187).
const root = join(__dirname, "../../../apps/mobile/src");
const card = readFileSync(join(root, "components/plan/ReadinessCard.tsx"), "utf8");
const today = readFileSync(join(root, "app/(tabs)/index.tsx"), "utf8");

describe("phone last hard session line (#2187)", () => {
  it("the line comes from core and is passed to the card", () => {
    expect(today).toContain('from "@wydolni/core/last-hard-session"');
    expect(today).toContain("lastHard={data.lastHard}");
    expect(card).toContain("lastHardLine(lastHard)");
  });
  it("sessions are read only with the health consent, like the card itself", () => {
    expect(today).toMatch(/health \? repos\.plan\.recentSessions/);
  });
  it("texts exist for today, yesterday and a weekday", () => {
    const p = { hours: 36, minutes: 60, weekday: "wtorek" };
    expect(t("dashboard.readiness.lastHard.today", p)).toContain("36 h");
    expect(t("dashboard.readiness.lastHard.yesterday", p)).toContain("wczoraj");
    expect(t("dashboard.readiness.lastHard.weekday", p)).toContain("wtorek");
  });
});
