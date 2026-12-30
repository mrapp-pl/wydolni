// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProfileRepo } from "@wydolni/data/profile";
import { getStore } from "@/lib/data";
import { isNameMissing, NameHint } from "./NameHint";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let status = "signedIn";
vi.mock("@/lib/account", () => ({ useAccount: () => ({ status }) }));

async function text() {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<NameHint />));
  await act(async () => new Promise((done) => setTimeout(done, 0)));
  return { text: host.textContent, href: host.querySelector("a")?.getAttribute("href") };
}

beforeEach(() => {
  status = "signedIn";
  window.localStorage.clear();
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("NameHint", () => {
  it("a profile without a name: one line with the way to the field", async () => {
    await createProfileRepo(getStore()).save({ birthYear: 1990, ageConfirmed: true });
    expect(await text()).toEqual({ text: "Druga osoba nie zobaczy Twojego imienia, bo nie ma go w Profilu. Dodaj imię", href: "/app/profil" });
  });

  it("nothing with a name, without a profile or signed out", async () => {
    expect(await isNameMissing()).toBe(false);
    await createProfileRepo(getStore()).save({ displayName: "Ola" });
    expect((await text()).text).toBe("");
    await createProfileRepo(getStore()).save({ displayName: null });
    status = "signedOut";
    expect((await text()).text).toBe("");
  });
});
