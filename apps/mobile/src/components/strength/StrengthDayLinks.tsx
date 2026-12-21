import { router } from "expo-router";
import { View } from "react-native";
import { strengthCalendarDays } from "@wydolni/data/strength-calendar";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { Button } from "@/components/ui/Button";
import { store } from "@/lib/data";
import { useModuleOn } from "@/lib/modules";

/** Arkusz dnia w kalendarzu: duży przycisk do każdego treningu siłowego zaplanowanego na ten dzień (otwiera ekran sportowca). */
export function StrengthDayLinks({ day, onOpen }: { day: string; onOpen: () => void }) {
  const { data } = useLocalData(() => strengthCalendarDays(store, day, day), day);
  const { on } = useModuleOn("strength");
  if (!on || !data || data.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      {data.map((s) => (
        <Button
          key={`${s.week}-${s.label}`}
          variant="secondary"
          label={`${t("strength.calendar.openSession", { label: s.label })} · ${s.done ? t("strength.calendar.done") : t("strength.calendar.planned")}`}
          onPress={() => {
            onOpen();
            router.push({ pathname: "/silownia", params: { dzien: day } });
          }}
        />
      ))}
    </View>
  );
}
