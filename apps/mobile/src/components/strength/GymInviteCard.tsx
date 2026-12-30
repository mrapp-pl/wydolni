import { useState, useSyncExternalStore } from "react";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { GYM_INVITE_DISMISS_KEY, modulesWithGym, showGymInvite } from "@wydolni/core/gym-invite";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { View } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { useHasCoach, useStrengthOn } from "@/lib/coaching";
import { saveModules, useModules } from "@/lib/modules";

// "Nie teraz" is one value for the whole app: the tabs stay mounted, so their cards must go together.
let dismissed: boolean | null = null;
const listeners = new Set<() => void>();
const publish = (next: boolean) => {
  dismissed = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (dismissed === null) {
    AsyncStorage.getItem(GYM_INVITE_DISMISS_KEY).then(
      (value) => publish(value === "1"),
      () => publish(false),
    );
  }
  return () => {
    listeners.delete(listener);
  };
};
const current = () => dismissed;

/** Tells a runner that the gym is there and switches it on (#2439). The phone has no ready plans yet, so no promise of them. */
export function GymInviteCard() {
  const { modules, ready } = useModules();
  const strength = useStrengthOn();
  const coached = useHasCoach();
  const said = useSyncExternalStore(subscribe, current, current);
  const [failed, setFailed] = useState(false);
  const known = ready && coached !== null && said !== null;
  if (!showGymInvite({ ready: known, modules, strengthOn: strength.on, coached: coached === true, dismissed: said === true })) return null;
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <AppText variant="title">{t("strength.invite.title")}</AppText>
        <AppText tone="muted">{t("strength.invite.phoneText")}</AppText>
        <Button
          label={t("strength.invite.enable")}
          variant="secondary"
          onPress={() => {
            setFailed(false);
            saveModules(modulesWithGym(modules)).then(
              () => router.navigate("/silownia"),
              () => setFailed(true),
            );
          }}
        />
        <Button
          label={t("strength.invite.later")}
          variant="ghost"
          onPress={() => {
            publish(true);
            AsyncStorage.setItem(GYM_INVITE_DISMISS_KEY, "1").catch(() => undefined);
          }}
        />
        {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      </View>
    </Card>
  );
}
