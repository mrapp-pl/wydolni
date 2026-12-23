import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Repos } from "./model";
import { SettingsCard } from "./SettingsCard";

const account = vi.hoisted(() => ({ status: "signedIn" }));
vi.mock("@/lib/account", () => ({ useAccount: () => account }));
afterEach(() => void (account.status = "signedIn"));

const form = () => renderToStaticMarkup(<SettingsCard settings={null} profile={null} day="2026-12-28" repos={{} as Repos} onSaved={() => undefined} />);

it.each(["signedIn", "loading"])("does not ask for the water target when the account is %s: it cannot be saved there", (status) => {
  account.status = status;
  expect(form()).toContain(t("nutrition.settings.weight"));
  expect(form()).not.toContain(t("nutrition.water.setting"));
});

it.each(["signedOut", "disabled"])("asks for it when the account is %s", (status) => {
  account.status = status;
  expect(form()).toContain(t("nutrition.water.setting"));
});
