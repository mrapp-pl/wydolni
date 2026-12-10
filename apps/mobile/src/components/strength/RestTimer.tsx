import { useEffect, useState } from "react";
import { View } from "react-native";
import { formatClockS, restRemainingS } from "@wydolni/core/strength-athlete";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { useAppTheme } from "@/theme";

/**
 * Rest timer counted against a fixed end time (not by ticking down), so it stays right after the screen locks
 * or the app sleeps. The end clock time is shown as well, as a fallback when ticks are paused.
 */
export function RestTimer({ endsAt, onAdd, onClose }: { endsAt: number; onAdd: () => void; onClose: () => void }) {
  const { c } = useAppTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const left = restRemainingS(endsAt, now);
  const clock = new Date(endsAt).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ gap: space.sm, padding: space.lg, borderRadius: radius.card, backgroundColor: left === 0 ? c.okSoft : c.accentSoft }}
    >
      <AppText variant="caption" tone="muted">
        {t("strengthAthlete.rest.title")}
      </AppText>
      <AppText variant="numberLarge">{left === 0 ? t("strengthAthlete.rest.done") : formatClockS(left)}</AppText>
      <AppText variant="caption" tone="muted">
        {left === 0 ? "" : t("strengthAthlete.rest.endsAt", { clock })}
      </AppText>
      <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
        <Button variant="secondary" label={t("strengthAthlete.rest.add")} accessibilityLabel={t("strengthAthlete.rest.addA11y")} onPress={onAdd} />
        <Button variant="ghost" label={t("strengthAthlete.rest.skip")} onPress={onClose} />
      </View>
    </View>
  );
}
