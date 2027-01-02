import { Text, View } from "react-native";
import { linkifyComment } from "@wydolni/core/activity-comments";
import { radius, space } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { Icon } from "@/components/ui/Icon";
import { openExternal } from "@/lib/openExternal";
import { useAppTheme } from "@/theme";

const AVATAR = 36;

/** Round mark of the coach: the first letter of the name, or the icon when the coach gave none. Decoration. */
export function CoachAvatar({ name, size = AVATAR }: { name?: string | null; size?: number }) {
  const { c } = useAppTheme();
  const letter = name?.trim().charAt(0).toLocaleUpperCase("pl");
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: c.move }}
    >
      {letter ? (
        <AppText variant={size > AVATAR ? "title" : "label"} tone="onAccent" accessibilityRole="none" maxFontSizeMultiplier={1.2}>
          {letter}
        </AppText>
      ) : (
        <Icon name="coach" size={Math.round(size * 0.5)} color={c.onAccent} />
      )}
    </View>
  );
}

/** Message text; only https links can be tapped. */
function Body({ text }: { text: string }) {
  return (
    <AppText>
      {linkifyComment(text).map((part, i) =>
        part.kind === "link" ? (
          <Text key={i} accessibilityRole="link" style={{ textDecorationLine: "underline" }} onPress={() => void openExternal(part.href)}>
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </AppText>
  );
}

/** The coach's words on the left with their mark. */
export function CoachBubble({ text, author, meta, name, fresh }: { text: string; author: string; meta?: string; name?: string | null; fresh?: string }) {
  const { c } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm, paddingRight: space.xl }}>
      <CoachAvatar name={name} />
      <View style={{ flexShrink: 1, gap: 2, backgroundColor: c.moveSoft, borderRadius: radius.sheet, borderBottomLeftRadius: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm }}>
        <AppText variant="caption" tone="muted">
          {[author, meta, fresh].filter(Boolean).join(" · ")}
        </AppText>
        <Body text={text} />
      </View>
    </View>
  );
}

/** The athlete's own words on the right. */
export function OwnBubble({ text, author, meta }: { text: string; author: string; meta?: string }) {
  const { c } = useAppTheme();
  return (
    <View style={{ alignItems: "flex-end", paddingLeft: AVATAR + space.xl }}>
      <View style={{ gap: 2, backgroundColor: c.lane, borderRadius: radius.sheet, borderBottomRightRadius: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm }}>
        <AppText variant="caption" tone="muted">
          {[author, meta].filter(Boolean).join(" · ")}
        </AppText>
        <Body text={text} />
      </View>
    </View>
  );
}
