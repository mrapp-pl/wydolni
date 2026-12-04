// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { Columns, type ColumnDatum } from "./charts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const columns: ColumnDatum[] = [
  { key: "mon", label: "pon.", value: 5, tip: "pon.: 5 km" },
  { key: "tue", label: "wt.", value: null, tip: "wt.: brak zapisu" },
];

async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<Columns domain="move" columns={columns} />));
  return { host, done: async () => { await act(async () => root.unmount()); host.remove(); } };
}

describe("Columns — dotyk", () => {
  it("dotknięcie kolumny pokazuje jej opis w regionie status, ponowne dotknięcie go chowa", async () => {
    const { host, done } = await mount();
    const status = host.querySelector('[role="status"]');
    expect(status?.textContent).toBe("");
    const items = host.querySelectorAll("ul")[0]!.querySelectorAll("button");
    await act(async () => items[0]!.click());
    expect(status?.textContent).toBe("pon.: 5 km");
    await act(async () => items[1]!.click());
    expect(status?.textContent).toBe("wt.: brak zapisu");
    await act(async () => items[1]!.click());
    expect(status?.textContent).toBe("");
    await done();
  });

  it("dotknięcie poza wykresem i Escape zamykają wybór", async () => {
    const { host, done } = await mount();
    const status = host.querySelector('[role="status"]');
    const first = host.querySelectorAll("ul")[0]!.querySelectorAll("button")[0]!;
    await act(async () => first.click());
    await act(async () => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(status?.textContent).toBe("");
    await act(async () => first.click());
    await act(async () => { first.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(status?.textContent).toBe("");
    await done();
  });

  it("każda kolumna to przycisk z nazwą i stanem aria-pressed", async () => {
    const { host, done } = await mount();
    const buttons = host.querySelectorAll("ul")[0]!.querySelectorAll("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0]!.getAttribute("type")).toBe("button");
    expect(buttons[0]!.getAttribute("aria-label")).toBe("pon.: 5 km");
    expect(buttons[0]!.getAttribute("aria-pressed")).toBe("false");
    await act(async () => buttons[0]!.click());
    expect(buttons[0]!.getAttribute("aria-pressed")).toBe("true");
    expect(buttons[1]!.getAttribute("aria-pressed")).toBe("false");
    await done();
  });
});
