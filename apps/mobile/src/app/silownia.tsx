import { useLocalSearchParams } from "expo-router";
import { AthleteSessionScreen } from "@/components/strength/AthleteSession";
import { StrengthModuleGate } from "@/components/strength/ModuleGate";

export default function StrengthScreen() {
  const { dzien, plan } = useLocalSearchParams<{ dzien?: string; plan?: string }>();
  // `dzien=YYYY-MM-DD` from the calendar day sheet: open the session planned for that day.
  const day = typeof dzien === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dzien) ? dzien : null;
  return (
    <StrengthModuleGate>
      <AthleteSessionScreen day={day} opened={typeof plan === "string" ? plan : null} />
    </StrengthModuleGate>
  );
}
