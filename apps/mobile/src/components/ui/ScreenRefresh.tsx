import type { ComponentProps } from "react";
import { RefreshControl } from "react-native";
import { useAppTheme } from "@/theme";

type ScreenRefreshProps = Omit<ComponentProps<typeof RefreshControl>, "refreshing" | "onRefresh"> & {
  refreshing: boolean;
  onRefresh: () => void | Promise<void>;
};

/**
 * Pull-to-refresh w kolorach motywu (jasny/ciemny); do `<Screen refreshControl={…}>`.
 * Przekazuje dalej `children` i `style`: na Androidzie (i w react-native-web) ScrollView klonuje ten element
 * i wkłada SIEBIE jako jego dziecko — bez przekazania cały ekran z danymi byłby pusty (#2142).
 */
export function ScreenRefresh({ refreshing, onRefresh, ...rest }: ScreenRefreshProps) {
  const { c } = useAppTheme();
  return (
    <RefreshControl
      {...rest}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      tintColor={c.accent}
      colors={[c.accent]}
      progressBackgroundColor={c.surface}
    />
  );
}
