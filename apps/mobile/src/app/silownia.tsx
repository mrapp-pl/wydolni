import { useLocalSearchParams } from "expo-router";
import { AthleteSessionScreen } from "@/components/strength/AthleteSession";

export default function StrengthScreen() {
  const { dzien } = useLocalSearchParams<{ dzien?: string }>();
  // `dzien=YYYY-MM-DD` from the calendar day sheet: open the session planned for that day.
  const day = typeof dzien === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dzien) ? dzien : null;
  return <AthleteSessionScreen day={day} />;
}
