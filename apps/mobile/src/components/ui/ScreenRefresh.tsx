import { RefreshControl, type RefreshControlProps } from "react-native";
import { useAppTheme } from "@/theme";

type Props = Omit<RefreshControlProps, "refreshing" | "onRefresh"> & { refreshing: boolean; onRefresh: () => void | Promise<void> };

/**
 * Pull-to-refresh w kolorach motywu (jasny/ciemny); do `<Screen refreshControl={…}>`.
 * Pozostałe propsy (`style`, `children`) idą dalej: na Androidzie i w react-native-web `ScrollView` klonuje kontrolkę
 * i wkłada siebie jako jej dziecko — bez przekazania dzieci ekran byłby pusty.
 */
export function ScreenRefresh({ refreshing, onRefresh, ...rest }: Props) {
  const { c } = useAppTheme();
  return <RefreshControl {...rest} refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={c.accent} colors={[c.accent]} progressBackgroundColor={c.surface} />;
}
