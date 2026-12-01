import { useLocalSearchParams } from "expo-router";
import { ActivityDetailScreen } from "@/components/journal/ActivityDetailScreen";

/** Szczegóły treningu z dziennika (poza zakładkami — nagłówek i powrót daje główny Stack). */
export default function ActivityDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ActivityDetailScreen id={id} />;
}
