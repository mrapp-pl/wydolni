import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_OPEN_SECTIONS, parseOpenSections, toggleOpenSection, type TrendsSection } from "@wydolni/core/trends-sections";

// Which Trends sections are open on this phone (#2169). A UI preference on the device only, no account data;
// the `wydolni:` prefix puts it under "Usuń wszystkie dane".
const KEY = "wydolni:trendsOpenSections";

export function useOpenTrendsSections(): { open: readonly TrendsSection[]; toggle: (section: TrendsSection) => void } {
  const [open, setOpen] = useState<readonly TrendsSection[]>(DEFAULT_OPEN_SECTIONS);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY).then(
      (raw) => alive && setOpen(parseOpenSections(raw)),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);
  const toggle = useCallback((section: TrendsSection) => {
    setOpen((current) => {
      const next = toggleOpenSection(current, section);
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);
  return { open, toggle };
}
