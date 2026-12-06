import { useEffect, useState } from "react";
import { Animated, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import { borderWidth, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { useReduceMotion } from "./useReduceMotion";

/** Dekoracyjny blok zastępczy o stałym rozmiarze (nic nie skacze, gdy dojdzie treść). Pulsuje, chyba że „ogranicz ruch”. */
export function SkeletonBlock({
  width = "100%",
  height = 16,
  rounded = radius.control,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useAppTheme();
  const reduceMotion = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, opacity]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: rounded, backgroundColor: c.line, opacity }, style]}
    />
  );
}

/** Karta zastępcza; `rows` dodaje paski wierszy listy w środku. */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  const { c } = useAppTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        backgroundColor: c.surface,
        borderColor: c.line,
        borderWidth: borderWidth.hairline,
        borderRadius: radius.card,
        padding: space.lg,
        gap: space.md,
      }}
    >
      <SkeletonBlock width="40%" height={20} />
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonBlock key={i} width={i % 2 ? "66%" : "100%"} />
      ))}
    </View>
  );
}
