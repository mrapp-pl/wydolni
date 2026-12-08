import { RefreshControl } from "react-native";
import { useAppTheme } from "@/theme";

/** Pull-to-refresh w kolorach motywu (jasny/ciemny); do `<Screen refreshControl={…}>`. */
export function ScreenRefresh({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void | Promise<void> }) {
  const { c } = useAppTheme();
  return <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={c.accent} colors={[c.accent]} progressBackgroundColor={c.surface} />;
}
