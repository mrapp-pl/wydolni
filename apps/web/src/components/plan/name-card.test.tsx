// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProfileRepo } from "@wydolni/data/profile";
import { getStore } from "@/lib/data";
import { seriousViolations } from "@/test/axe";
import { NameCard } from "./NameCard";
import { profileName } from "./profile-name-schema";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const profile = () => createProfileRepo(getStore());
let host: HTMLElement;

async function mount() {
  host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<NameCard />));
  await act(async () => new Promise((done) => setTimeout(done, 0)));
  return host.querySelector("input")!;
}
async function saveAs(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => host.querySelector("button")!.click());
  await act(async () => new Promise((done) => setTimeout(done, 0)));
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  document.body.innerHTML = "";
});

describe("profileName", () => {
  it("trims, turns empty into no name and holds the column's 80 characters", () => {
    expect(profileName.parse("  Ola ")).toBe("Ola");
    expect(profileName.parse("   ")).toBeNull();
    expect(profileName.parse("ż".repeat(80))).toHaveLength(80);
    expect(profileName.safeParse("👟".repeat(80)).success).toBe(true);
    expect(profileName.safeParse("a".repeat(81)).success).toBe(false);
  });
});

describe("NameCard", () => {
  it("saves only the name, says who sees it, and an empty field removes it", async () => {
    await profile().save({ birthYear: 1990, level: "B", ageConfirmed: true });
    const input = await mount();
    expect(host.textContent).toContain("Zobaczy je tylko trener lub podopieczny połączony z Twoim kontem");
    await saveAs(input, "  Ola ");
    expect(host.querySelector("[role=status]")?.textContent).toBe("Zapisano.");
    expect(input.value).toBe("Ola");
    expect(await profile().get()).toMatchObject({ display_name: "Ola", birth_year: 1990, level: "B" });
    await saveAs(input, " ");
    expect((await profile().get())?.display_name).toBeNull();
  });

  it("shows the saved name; a name that is too long is refused with a message", async () => {
    await profile().save({ displayName: "Marek" });
    const input = await mount();
    expect(input.value).toBe("Marek");
    await saveAs(input, "a".repeat(81));
    expect(host.querySelector("[role=alert]")?.textContent).toBe("Za długie: najwyżej 80 znaków.");
    expect((await profile().get())?.display_name).toBe("Marek");
    expect(await seriousViolations(<NameCard />)).toEqual([]);
  });
});
