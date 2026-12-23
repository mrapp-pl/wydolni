import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Repos } from "./model";
import { SettingsCard } from "./SettingsCard";

const account = vi.hoisted(() => ({ status: "signedIn" }));
vi.mock("@/lib/account", () => ({ useAccount: () => account }));
afterEach(() => void (account.status = "signedIn"));

const form = () => renderToStaticMarkup(<SettingsCard settings={null} profile={null} day="2026-12-28" repos={{} as Repos} onSaved={() => undefined} />);

it("tells a signed-in user that the water target stays on this device", () => {
  expect(form()).toContain(t("nutrition.water.settingDeviceOnly"));
});

it.each(["signedOut", "disabled", "loading"])("says nothing about it when the account is %s", (status) => {
  account.status = status;
  expect(form()).not.toContain(t("nutrition.water.settingDeviceOnly"));
});
