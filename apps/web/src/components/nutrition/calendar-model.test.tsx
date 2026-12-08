// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { memoryStore } from "@wydolni/data/store";
import { useMonthData } from "./calendar-model";
import type { Repos } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Repos whose first read fails and later reads return an empty log. */
function flakyRepos(): Repos {
  let fail = true;
  const rows = () => (fail ? Promise.reject(new Error("storage unavailable")) : Promise.resolve([]));
  return {
    store: memoryStore(),
    nutrition: {
      mealsBetween: rows,
      nutritionDaysBetween: rows,
      planDaysBetween: rows,
      activitiesBetween: rows,
      getSettings: () => Promise.resolve(null),
      profileBody: () => Promise.resolve(null),
      // the first month load fails; stop failing once it has been reported
      stopFailing: () => {
        fail = false;
      },
    },
    wellness: { range: () => Promise.resolve([]) },
  } as unknown as Repos;
}

function Probe({ repos }: { repos: Repos }) {
  const { data, error, retry } = useMonthData(repos, "2026-12-01", false, "2026-12-06");
  return (
    <div>
      <span id="state">{error ? "error" : data ? "ready" : "loading"}</span>
      <button onClick={retry}>retry</button>
    </div>
  );
}

describe("useMonthData failure handling (#1363)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("reports an error instead of loading forever, and loads after retry", async () => {
    const repos = flakyRepos();
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<Probe repos={repos} />));
    expect(host.querySelector("#state")?.textContent).toBe("error");

    (repos.nutrition as unknown as { stopFailing: () => void }).stopFailing();
    await act(async () => host.querySelector("button")!.click());
    expect(host.querySelector("#state")?.textContent).toBe("ready");
  });
});
