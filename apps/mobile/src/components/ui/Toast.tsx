import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { initialToastState, toastReducer, type ToastInput } from "@wydolni/core/toast";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { useReduceMotion } from "./useReduceMotion";

/**
 * Wysokość paska zakładek pod toastem. Mierzy ją `MeasuredTabBar` razem ze strefą bezpieczną (0 na ekranach
 * poza zakładkami, rośnie przy dużej czcionce), więc toast leży tuż nad paskiem albo nad dolnym marginesem.
 */
const TabInsetContext = createContext<(height: number) => void>(() => undefined);

export function useReportTabBarHeight(): (height: number) => void {
  return useContext(TabInsetContext);
}

export interface ToastApi {
  /** Pokazuje toast; z `onUndo` pojawia się przycisk „Cofnij” (wywołanie zamyka toast). */
  show: (toast: ToastInput & { onUndo?: () => void }) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => undefined });

/** Jeden wspólny toast aplikacji: komunikat + opcjonalne „Cofnij”, czytnik ekranu go ogłasza, ruch respektuje systemowe ograniczenie. */
export function useToast(): ToastApi {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { c } = useAppTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [state, dispatch] = useReducer(toastReducer, initialToastState);
  const undoRef = useRef<(() => void) | undefined>(undefined);
  const [opacity] = useState(() => new Animated.Value(0));
  const [tabBarHeight, setTabBarHeight] = useState(0);
  const screenReaderRef = useRef(false);
  const toast = state.current;

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (alive) screenReaderRef.current = on;
    });
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", (on) => {
      screenReaderRef.current = on;
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const show = useCallback((input: ToastInput & { onUndo?: () => void }) => {
    undoRef.current = input.onUndo;
    dispatch({ type: "show", toast: input, screenReader: screenReaderRef.current });
  }, []);
  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  useEffect(() => {
    if (!toast) return;
    // Ogłoszenie dla czytnika ekranu (iOS i Android); sam kolor ani ruch niczego nie niosą.
    AccessibilityInfo.announceForAccessibility(toast.message);
    if (reduceMotion) opacity.setValue(1);
    else Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    const timer = setTimeout(() => dispatch({ type: "dismiss", id: toast.id }), toast.durationMs);
    return () => clearTimeout(timer);
  }, [toast, opacity, reduceMotion]);

  return (
    <ToastContext.Provider value={api}>
      <TabInsetContext.Provider value={setTabBarHeight}>{children}</TabInsetContext.Provider>
      {toast ? (
        <Animated.View
          key={toast.id}
          pointerEvents="box-none"
          accessibilityLiveRegion="polite"
          style={{ position: "absolute", left: space.lg, right: space.lg, bottom: Math.max(insets.bottom, tabBarHeight) + space.md, opacity, alignItems: "center" }}
        >
          <View
            style={{
              maxWidth: layout.prose,
              width: "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: space.md,
              backgroundColor: c.ink,
              borderRadius: radius.card,
              paddingLeft: space.lg,
              paddingRight: toast.undoLabel ? space.xs : space.lg,
              paddingVertical: space.xs,
              minHeight: layout.touch,
              ...(Platform.OS === "android" ? { elevation: 0 } : null),
            }}
          >
            <View style={{ flex: 1, paddingVertical: space.sm }}>
              <AppText variant="body" style={{ color: c.bg }}>
                {toast.message}
              </AppText>
            </View>
            {toast.undoLabel ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={toast.undoLabel}
                onPress={() => {
                  const undo = undoRef.current;
                  undoRef.current = undefined;
                  dispatch({ type: "dismiss", id: toast.id });
                  undo?.();
                }}
                style={({ pressed }) => ({
                  minHeight: layout.touch,
                  minWidth: layout.touch,
                  justifyContent: "center",
                  paddingHorizontal: space.md,
                  borderRadius: radius.pill,
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <AppText variant="label" style={{ color: c.bg, textDecorationLine: "underline" }}>
                  {toast.undoLabel}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}
