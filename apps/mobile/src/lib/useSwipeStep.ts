import { useMemo } from "react";
import { PanResponder } from "react-native";
import { isHorizontalDrag, swipeStep } from "@wydolni/core/calendar-nav";

/**
 * Horizontal swipe -> -1 / +1 step (e.g. previous / next day). Only a clearly horizontal drag is claimed, so vertical
 * scrolling and taps on inputs and buttons are unaffected. Pass a stable `onStep` (useCallback). Spread `panHandlers` on a plain View around the content.
 */
export function useSwipeStep(onStep: (dir: -1 | 1) => void) {
  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => isHorizontalDrag(g.dx, g.dy),
        onPanResponderRelease: (_e, g) => {
          const dir = swipeStep(g.dx, g.dy);
          if (dir !== 0) onStep(dir);
        },
      }).panHandlers,
    [onStep],
  );
}
