import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { localDay } from "@wydolni/core/local-day";
import type { RecoveryMealNote } from "@wydolni/core/recovery-meal";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { TextLink } from "@/components/ui/TextLink";
import { Note, fmt } from "./parts";

const keyOf = (day: string) => `wydolni.recoveryNote.dismissed.${day}`;

/** One neutral line after a long or hard session: carbs and protein logged in the next hours. Dismissible per day; past days state facts only. */
export function RecoveryNoteLine({ note, day }: { note: RecoveryMealNote; day: string }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(keyOf(day))
      .then((v) => alive && setHidden(v === "1"))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [day]);
  if (hidden) return null;
  const known = (n: RecoveryMealNote["carbs"]) => (n.loggedG === null ? t("nutrition.recoveryNote.unknown") : fmt(n.loggedG, 0));
  const hints = note.hints.map((h) => t(h === "carbs" ? "nutrition.recoveryNote.hintCarbs" : "nutrition.recoveryNote.hintProtein")).join(" i ");
  // A past day (back-filled meals with typed times) states the facts only: there is nothing left to add.
  const past = day < localDay();
  const text = t(note.status === "low" ? (past ? "nutrition.recoveryNote.lowPast" : "nutrition.recoveryNote.low") : "nutrition.recoveryNote.ok", {
    carbs: known(note.carbs),
    protein: known(note.protein),
    carbsTarget: fmt(note.carbs.targetG, 0),
    proteinTarget: fmt(note.protein.targetG, 0),
    hints,
  });
  return (
    <View style={{ gap: space.xs }}>
      <Note text={text} />
      <TextLink
        label={t(past ? "nutrition.recoveryNote.dismissPast" : "nutrition.recoveryNote.dismiss")}
        variant="label"
        onPress={() => {
          setHidden(true);
          AsyncStorage.setItem(keyOf(day), "1").catch(() => undefined);
        }}
      />
    </View>
  );
}
