import type { ComponentProps } from "react";
import { AppText } from "./AppText";

type Props = Omit<ComponentProps<typeof AppText>, "tone" | "accessibilityRole" | "accessibilityLiveRegion">;

/** Komunikat błędu: czytnik ekranu ogłasza go od razu po pojawieniu się (rola alert + region live). */
export function ErrorText(props: Props) {
  return <AppText variant="caption" {...props} tone="bad" accessibilityRole="alert" accessibilityLiveRegion="polite" />;
}
