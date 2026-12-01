import { t } from "@wydolni/ui-tokens/i18n";
import { Segmented, SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import type { ThemeChoice } from "@/lib/theme";

export function ThemeSection({ value, onChange }: { value: ThemeChoice; onChange: (choice: ThemeChoice) => void }) {
  return (
    <Card aria-labelledby="settings-theme" className="flex flex-col gap-4">
      <div id="settings-theme">
        <SectionTitle>{t("settings.theme.title")}</SectionTitle>
      </div>
      <Segmented
        label={t("settings.theme.label")}
        value={value}
        options={[
          { value: "system", label: t("settings.theme.system") },
          { value: "light", label: t("settings.theme.light") },
          { value: "dark", label: t("settings.theme.dark") },
        ]}
        onChange={onChange}
      />
      <p className="text-sm text-muted">{t("settings.theme.lead")}</p>
    </Card>
  );
}
