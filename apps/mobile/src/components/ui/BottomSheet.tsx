import type { ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Accessible label of the dimmed area that closes the sheet on tap. */
  closeLabel: string;
  children: ReactNode;
  minHeight?: number;
  /** Accessible name of the dialog (screen readers announce it on open); sheets without a visible title may omit it. */
  title?: string;
}

/**
 * Shared bottom sheet: content stays above the gesture bar (bottom safe area), scrolls when taller than ~85% of the
 * screen (large text, landscape, small phones) and is announced as a modal dialog by screen readers.
 */
export function BottomSheet({ visible, onClose, closeLabel, children, minHeight, title }: BottomSheetProps) {
  const { c } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={{ flex: 1, minHeight: layout.touch, backgroundColor: "rgba(0,0,0,0.4)" }} />
        <View
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={{ backgroundColor: c.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, maxHeight: height * 0.85, minHeight }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ padding: space.lg, paddingBottom: space.lg + insets.bottom, gap: space.md }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
