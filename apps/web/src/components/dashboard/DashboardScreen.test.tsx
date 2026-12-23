// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MODULES_KEY } from "@wydolni/data/modules";
import { t } from "@wydolni/ui-tokens/i18n";
import { saveModules } from "@/lib/modules";
import { buildTodaySeed, CLOCK, type Moment, type TodayPerson } from "../../../e2e/fixtures/today-seed";
import { DashboardScreen } from "./DashboardScreen";

// The whole Today screen for invented people (#2316): which button is the main one and that it shows once.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const read = vi.hoisted(() => ({ fails: false }));
vi.mock("@/components/strength/data", async (original) => {
  const real = await original<typeof import("@/components/strength/data")>();
  const strengthRepo: typeof real.strengthRepo = () => ({
    ...real.strengthRepo(),
    ...(read.fails ? { listPrograms: () => Promise.reject(new Error("offline")) } : {}),
  });
  return { ...real, strengthRepo };
});

const account = vi.hoisted(() => ({ coaches: false }));
vi.mock("@/lib/coaching", async (original) => ({
  ...(await original<typeof import("@/lib/coaching")>()),
  useCoachesAnyoneOrPending: () => account.coaches,
}));

let root: Root | null = null;

async function open(person: TodayPerson, moment: Moment): Promise<HTMLElement> {
  const entries = await buildTodaySeed(person, moment);
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
  await saveModules(JSON.parse(entries[MODULES_KEY] ?? '["running","nutrition"]')); // the choice is kept in memory between tests
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(CLOCK[moment]) });
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => {
    root = createRoot(host);
    root.render(<DashboardScreen />);
  });
  await vi.waitFor(
    async () => {
      await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
      expect(host.querySelector("h1")).not.toBeNull();
      expect(host.querySelector(".animate-pulse, [aria-busy=true]")).toBeNull();
    },
    { timeout: 8000 },
  );
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  return host;
}

const controls = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>("a, button")];
const labels = (host: HTMLElement, text: string) => controls(host).filter((el) => el.textContent?.trim() === text).length;
const primaries = (host: HTMLElement) => controls(host).filter((el) => el.classList.contains("bg-accent")).map((el) => el.textContent?.trim());

describe("Today screen", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(async () => {
    await act(async () => root?.unmount());
    root = null;
    document.body.innerHTML = "";
    vi.useRealTimers();
    read.fails = false;
    account.coaches = false;
  });

  it("two runs a day: with the first one done and logged, a rest day does not offer to mark the second", async () => {
    const host = await open("two-runs", "morning");
    expect(host.querySelector("[data-testid=readiness-advice]")?.textContent).toContain("zamiast treningu rozważ odpoczynek");
    expect(primaries(host)).toEqual([t("dashboard.focus.adjust")]);
  }, 15_000);

  it("a free running day with strength planned shows its button once", async () => {
    const host = await open("run-strength", "morning");
    expect(primaries(host)).toEqual([t("strength.today.open")]);
    expect(labels(host, t("strength.today.open"))).toBe(1);
    expect(host.querySelector("[data-testid=readiness-advice]")?.textContent).not.toContain("dzień wolny");
  }, 15_000);

  it("the main meal button is not repeated in the food card", async () => {
    const host = await open("coached", "evening");
    expect(primaries(host)).toEqual([t("dashboard.focus.meal")]);
    expect(labels(host, t("dashboard.focus.meal"))).toBe(1);
  }, 15_000);

  it("a new account starts with the first steps, a coach's own empty account does not", async () => {
    const lead = t("dashboard.firstSteps.lead");
    expect((await open("new", "morning")).textContent).toContain(lead);
    await act(async () => root?.unmount());
    account.coaches = true;
    const host = await open("new", "morning");
    expect(host.textContent).not.toContain(lead);
    expect(host.querySelector("h2")?.textContent).toBe(t("dashboard.today.title"));
    expect(host.querySelector("details:not([open]) > summary")).not.toBeNull();
  }, 15_000);

  it("an account with no step left to offer still gets a screen, not only the greeting", async () => {
    const host = await open("new", "morning");
    await act(async () => { await saveModules(["coach"]); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(host.textContent).toContain(t("dashboard.focus.rest"));
  }, 15_000);

  it("strength only: a failed read says so and offers a retry instead of an empty screen", async () => {
    read.fails = true;
    const host = await open("strength", "morning");
    expect(host.querySelector("[role=alert]")?.textContent).toContain(t("common.loadError"));
    expect(labels(host, t("common.retry"))).toBe(1);
    expect(host.textContent).not.toContain(t("dashboard.firstSteps.lead"));
    read.fails = false;
    await act(async () => controls(host).find((el) => el.textContent?.trim() === t("common.retry"))!.click());
    await vi.waitFor(async () => {
      await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
      expect(primaries(host)).toEqual([t("strength.today.open")]);
    });
  }, 15_000);
});
