import { Switch, type SwitchProps } from "react-native";
import { useAppTheme } from "@/theme";

type AppSwitchProps = Omit<SwitchProps, "trackColor" | "ios_backgroundColor">;

/** Shared switch: the off track uses `lineStrong` (3:1 against surface and bg, WCAG 1.4.11). */
export function AppSwitch(props: AppSwitchProps) {
  const { c } = useAppTheme();
  return <Switch {...props} trackColor={{ true: c.accent, false: c.lineStrong }} ios_backgroundColor={c.lineStrong} />;
}
