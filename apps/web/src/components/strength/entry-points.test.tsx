// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { AppModule } from "@wydolni/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// #2052: every web strength entry point follows the module choice. The choice and the plan data are faked;
// only the visibility rule (`isModuleOn` from core) and what each component renders are under test.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = vi.hoisted(() => ({ modules: null as AppModule[] | null, data: null as unknown }));

vi.mock("@/lib/modules", () => ({ useModules: () => state.modules }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@/components/plan/data", () => ({ useLocalData: () => ({ data: state.data, reload: () => undefined }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { StrengthDayLinks } = await import("./StrengthDayLinks");
const { StrengthTodayCard } = await import("./StrengthTodayCard");
const { StrengthModuleHint } = await import("./StrengthModuleHint");

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  state.modules = null;
  state.data = null;
});

function render(node: React.ReactNode): HTMLDivElement {
  act(() => root.render(node));
  return host;
}

const strengthHrefs = (el: HTMLElement) =>
  [...el.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "").filter((h) => h.startsWith("/app/silownia") || h.startsWith("/app/trener/silowy"));

const daySessions = [{ week: 1, label: "A", done: false }];
const todayData = { title: "Siła zimą", session: { week: 1, label: "A", plannedOn: "2026-12-16" }, progress: null, today: "2026-12-16", empty: false, sessions: [], runPlan: [] };

describe("calendar day sheet links (StrengthDayLinks)", () => {
  it("module on: one link per session of that day", () => {
    state.modules = ["running", "strength"];
    state.data = daySessions;
    expect(strengthHrefs(render(<StrengthDayLinks day="2026-12-16" />))).toEqual(["/app/silownia?dzien=2026-12-16"]);
  });

  it("module off or never chosen: no link even when the day has a session", () => {
    state.data = daySessions;
    state.modules = ["running", "nutrition"];
    expect(strengthHrefs(render(<StrengthDayLinks day="2026-12-16" />))).toEqual([]);
    state.modules = null;
    expect(strengthHrefs(render(<StrengthDayLinks day="2026-12-16" />))).toEqual([]);
  });
});

describe("Today card (StrengthTodayCard)", () => {
  it("module on with a plan: links to the athlete screen", () => {
    state.modules = ["strength"];
    state.data = todayData;
    expect(strengthHrefs(render(<StrengthTodayCard />))).toEqual(["/app/silownia"]);
  });

  it("module on without a plan: the empty state with a way to the editor, not an error", () => {
    state.modules = ["strength"];
    state.data = { title: "", session: null, progress: null, today: "2026-12-16", empty: true, sessions: [], runPlan: [] };
    const el = render(<StrengthTodayCard />);
    expect(strengthHrefs(el)).toEqual(["/app/trener/silowy"]);
    expect(el.textContent).toContain("Napisz plan");
  });

  it("module off: no card at all", () => {
    state.modules = ["running", "nutrition", "coach"];
    state.data = todayData;
    expect(render(<StrengthTodayCard />).innerHTML).toBe("");
  });
});

describe("direct URL hint (StrengthModuleHint)", () => {
  it("explicit choice without strength: says it is off and links to settings", () => {
    state.modules = ["running"];
    const el = render(<StrengthModuleHint />);
    expect(el.textContent).toContain("Moduł „Siłownia” jest wyłączony");
    expect([...el.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["/app/ustawienia"]);
  });

  it("strength on, or no choice read yet: no hint", () => {
    state.modules = ["strength"];
    expect(render(<StrengthModuleHint />).innerHTML).toBe("");
    state.modules = null;
    expect(render(<StrengthModuleHint />).innerHTML).toBe("");
  });
});
