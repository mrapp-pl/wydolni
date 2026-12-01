// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
const repo = { get: async () => null, getStream: async () => null };
const noShoes = { shoes: [] };
vi.mock("./useJournal", () => ({
  useActivitiesRepo: () => repo,
  useJournalShoes: () => noShoes,
}));

import { ActivityDetail } from "./ActivityDetail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("ActivityDetail — unknown id", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("has a page heading so the page is not title-less", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ActivityDetail id="nie-ma" />));
    expect(host.querySelector("h1")?.textContent).toBe("Nie znaleziono treningu");
  });
});
