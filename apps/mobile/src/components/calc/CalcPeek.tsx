import { createContext, type ComponentRef, type RefObject, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { BigNumber } from "@/components/ui/BigNumber";
import { useAppTheme } from "@/theme";

// Phone counterpart of the web `ResultPeek`: while the headline result is below the visible area (typically with the
// keyboard open), a slim bar keeps the number in sight and scrolls to the full result on tap. The bar is a duplicate:
// the result card stays the source of truth and is the only live region.

type ViewNode = ComponentRef<typeof View>;
type ScrollNode = ComponentRef<typeof ScrollView>;

export type Peek = { label: string; value: string; unit?: string };
type Publish = (peek: Peek | null, node: ViewNode | null) => void;

export const CalcPeekContext = createContext<Publish | null>(null);

/** `ResultHero` calls this to tell the frame what the headline number is (and where it sits on screen). */
export function useCalcPeekPublish(): Publish | null {
  return useContext(CalcPeekContext);
}

/** Slack under the hero before the bar is considered necessary: the bar itself plus a little air. */
const BAR_RESERVE = layout.touch + space.xl;

type ScrollProps = { ref: RefObject<ScrollNode | null>; onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void; scrollEventThrottle: number };

/** Wraps a calculator screen. `children` receives the props to spread on the scrolling `Screen`. */
export function CalcPeekFrame({ children }: { children: (scroll: ScrollProps) => ReactNode }) {
  const { c } = useAppTheme();
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ScrollNode>(null);
  const scrollY = useRef(0);
  const heroNode = useRef<ViewNode | null>(null);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [below, setBelow] = useState(false);

  const measure = useCallback(() => {
    const node = heroNode.current;
    if (!node) {
      setBelow(false);
      return;
    }
    node.measureInWindow((_x, y, _w, h) => {
      // Visible, or already scrolled past (above the screen): no bar. Only "hero still below the fold" shows it.
      setBelow(h > 0 && y > windowHeight - BAR_RESERVE);
    });
  }, [windowHeight]);

  const publish = useCallback<Publish>(
    (next, node) => {
      heroNode.current = node;
      setPeek((prev) => (prev?.value === next?.value && prev?.label === next?.label && prev?.unit === next?.unit ? prev : next));
      if (node) requestAnimationFrame(measure);
      else setBelow(false);
    },
    [measure],
  );

  useEffect(() => {
    const subs = (["keyboardDidShow", "keyboardDidHide"] as const).map((e) => Keyboard.addListener(e, () => requestAnimationFrame(measure)));
    return () => subs.forEach((s) => s.remove());
  }, [measure]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = e.nativeEvent.contentOffset.y;
      measure();
    },
    [measure],
  );

  const show = () => {
    Keyboard.dismiss();
    heroNode.current?.measureInWindow((_x, y) => {
      scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + y - space.xl * 2), animated: true });
    });
  };

  return (
    <CalcPeekContext.Provider value={publish}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {children({ ref: scrollRef, onScroll, scrollEventThrottle: 100 })}
        {peek && below ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: space.md,
              paddingHorizontal: space.lg,
              paddingVertical: space.sm,
              backgroundColor: c.surface,
              borderTopWidth: borderWidth.hairline,
              borderTopColor: c.line,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <AppText variant="caption" tone="muted" numberOfLines={1}>
                {peek.label}
              </AppText>
              <BigNumber value={peek.value} unit={peek.unit} size="tile" />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={show}
              style={({ pressed }) => ({
                minHeight: layout.touch,
                justifyContent: "center",
                paddingHorizontal: space.xl,
                borderRadius: radius.pill,
                backgroundColor: c.accent,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <AppText variant="label" style={{ color: c.onAccent }}>
                {t("calc.common.peekShow")}
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </CalcPeekContext.Provider>
  );
}
