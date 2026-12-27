import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { layout, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

/**
 * Section of a long screen that folds: a 44 pt header row (title + chevron) and its content below when open.
 * The header is one button announced with its expanded/collapsed state; the title grows with the system text size.
 */
export function CollapsibleSection({
  title,
  open,
  onToggle,
  locked = false,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  /** Always open (e.g. the week notes): a plain heading, not a button that does nothing. */
  locked?: boolean;
  children: ReactNode;
}) {
  const { c } = useAppTheme();
  if (locked) {
    return (
      <View style={{ gap: space.md }}>
        <AppText variant="title">{title}</AppText>
        <View style={{ gap: space.lg }}>{children}</View>
      </View>
    );
  }
  return (
    <View style={{ gap: space.md }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: layout.touch,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: space.sm,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <AppText variant="title" style={{ flexShrink: 1 }}>
          {title}
        </AppText>
        <View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
          <Icon name="chevronRight" size={20} color={c.muted} />
        </View>
      </Pressable>
      {open ? <View style={{ gap: space.lg }}>{children}</View> : null}
    </View>
  );
}
