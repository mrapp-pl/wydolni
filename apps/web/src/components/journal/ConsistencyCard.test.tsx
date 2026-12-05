// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";
import { ConsistencyCard } from "./ConsistencyCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const row = (local_date: string, source = "file", sport = "run") => ({ local_date, source, sport }) as unknown as ActivityRow;

async function mount(rows: ActivityRow[], today = "2026-12-09") {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ConsistencyCard rows={rows} today={today} />));
  return host;
}

describe("ConsistencyCard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("is hidden with less than two weeks of data", async () => {
    expect((await mount([row("2026-12-08")])).textContent).toBe("");
    expect((await mount([])).textContent).toBe("");
  });

  it("shows current and longest streak", async () => {
    const host = await mount([row("2026-11-24"), row("2026-12-01"), row("2026-12-08")]);
    expect(host.textContent).toContain("3 tygodnie");
    expect(host.textContent).toContain("3 z 12");
  });

  it("shows a neutral sentence after a missed week", async () => {
    const host = await mount([row("2026-11-20"), row("2026-12-08")]);
    expect(host.textContent).toContain("Ostatni tydzień bez biegu");
  });

  it("ignores Strava rows and non-run sports", async () => {
    const host = await mount([row("2026-11-24", "strava"), row("2026-12-01", "file", "ride"), row("2026-12-08")]);
    expect(host.textContent).toBe("");
  });
});
