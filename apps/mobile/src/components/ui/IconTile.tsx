import { View } from "react-native";
import { radius, type Domain } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { Icon, type IconName } from "./Icon";

/** Icon on the soft colour of its area (move, food, body, rest) or neutral. Decoration: the name always stands next to it. */
export function IconTile({ icon, domain, size = 36 }: { icon: IconName; domain?: Domain; size?: number }) {
  const { c } = useAppTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: radius.control, alignItems: "center", justifyContent: "center", backgroundColor: domain ? c[`${domain}Soft`] : c.lane }}
    >
      <Icon name={icon} size={Math.round(size * 0.56)} color={domain ? c[domain] : c.ink} />
    </View>
  );
}
