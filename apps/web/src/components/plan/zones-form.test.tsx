// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const save = vi.fn<(input: unknown) => Promise<unknown>>();
vi.mock("./data", () => ({ repos: () => ({ zones: { save }, profile: { save } }) }));

import { ZonesForm } from "./ProfileView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(current: Parameters<typeof ZonesForm>[0]["current"]) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ZonesForm current={current} today="2026-11-30" onSaved={() => {}} />));
  return host;
}

describe("ZonesForm — uproszczony start (#1055)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    save.mockReset();
  });

  it("pusta historia: „Bez wyniku”, bez pola czasu, pola badania zwinięte, HRmax i LTHR mają opisy", async () => {
    const host = await mount(null);
    expect(host.querySelector<HTMLSelectElement>("select")!.value).toBe("none");
    expect(host.textContent).not.toContain("Wynik bazowy — czas");
    const details = host.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details.textContent).toContain("LT1");
    expect(details.textContent).toContain("LT2");
    expect(host.textContent).toContain("Najwyższe tętno, jakie osiągasz");
    expect(host.textContent).toContain("Tętno, przy którym wysiłek");
  });
});
