import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import type { DayData, DayModel, Repos } from "./model";
import { SettingsCard } from "./SettingsCard";
import { WaterCard } from "./WaterCard";

const session = vi.hoisted(() => ({ editable: false }));
vi.mock("@/lib/account", () => ({ useWaterTargetEditable: () => session.editable }));
afterEach(() => void (session.editable = false));

const form = () => renderToStaticMarkup(<SettingsCard settings={null} profile={null} day="2026-12-28" repos={{} as Repos} onSaved={() => undefined} />);
const water = () =>
  renderToStaticMarkup(
    <WaterCard
      data={{ day: "2026-12-28", waterMl: 0, waterStrip: [] } as unknown as DayData}
      model={{ weightKg: 76, waterTargetMl: 2500, waterMlPerKg: 33 } as unknown as DayModel}
      repos={{} as Repos}
      onSaved={() => undefined}
    />,
  );
vi.mock("./WaterStrip", () => ({ WaterStrip: () => null }));

describe("the water target", () => {
  it("is not asked for with an account, and nothing says that it can be changed", () => {
    expect(form()).toContain(t("nutrition.settings.weight"));
    expect(form()).not.toContain(t("nutrition.water.setting"));
    expect(water()).toContain("33 ml/kg");
    expect(water()).not.toContain(t("nutrition.water.goalChange"));
  });

  it("can be chosen without an account", () => {
    session.editable = true;
    expect(form()).toContain(t("nutrition.water.setting"));
    expect(water()).toContain(t("nutrition.water.goalChange"));
  });
});
