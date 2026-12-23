// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";
import { useClimbHint } from "./useClimbHint";
import { WeekClimb } from "./WeekClimb";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const run = (id: string, date: string, gain: number | null, sport = "run") =>
  ({ id, local_date: date, sport, source: "fit", distance_m: 10_000, elevation_gain_m: gain }) as unknown as ActivityRow;
const usual = ["01", "02", "03", "04", "05"].map((d) => run(`u${d}`, `2026-11-${d}`, 60));

function Hint({ repo, activity }: { repo: { list: () => Promise<ActivityRow[]> }; activity: ActivityRow | null }) {
  return <p>{useClimbHint(repo, activity) ?? "none"}</p>;
}

async function hint(activity: ActivityRow | null, list: () => Promise<ActivityRow[]>) {
  const host = document.createElement("div");
  document.body.append(host);
  const repo = { list };
  await act(async () => createRoot(host).render(<Hint repo={repo} activity={activity} />));
  return host.textContent!.replaceAll("\u00a0", " ");
}

describe("climb line on the run detail (#2218, #2227)", () => {
  const history = () => Promise.resolve(usual);
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows climb per km, and the usual value only when the run clearly differs", async () => {
    expect(await hint(run("x", "2026-12-01", 70), history)).toBe("7 m w górę na km");
    expect(await hint(run("x", "2026-12-01", 180), history)).toBe("18 m w górę na km, na podobnym dystansie zwykle ok. 6");
  });

  it("shows nothing without height data and keeps the plain line when the history cannot be read", async () => {
    expect(await hint(null, history)).toBe("none");
    expect(await hint(run("x", "2026-12-01", null), history)).toBe("none");
    expect(await hint(run("x", "2026-12-01", 0), history)).toBe("none");
    expect(await hint(run("x", "2026-12-01", 180, "treadmill"), history)).toBe("none");
    expect(await hint(run("x", "2026-12-01", 180), () => Promise.reject(new Error("offline")))).toBe("18 m w górę na km");
  });
});

describe("weekly climb in the journal week header (#2211)", () => {
  const html = (items: ActivityRow[]) => renderToStaticMarkup(<WeekClimb items={items} />).replaceAll("\u00a0", " ");

  it("shows the sum with a spoken version", () => {
    const out = html([run("a", "2026-12-01", 400), run("b", "2026-12-02", 240)]);
    expect(out).toContain("↗ 640 m");
    expect(out).toContain('class="sr-only">640 m w górę<');
  });
  it("says 'min.' when an outdoor run has no height data and nothing when none has", () => {
    expect(html([run("a", "2026-12-01", 400), run("b", "2026-12-02", null)])).toContain("↗ min. 400 m");
    expect(html([run("a", "2026-12-01", null)])).toBe("");
  });
});
