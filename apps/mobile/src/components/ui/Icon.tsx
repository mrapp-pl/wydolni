import { SymbolView } from "expo-symbols";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";

type SymbolName = Extract<ComponentProps<typeof SymbolView>["name"], { ios?: unknown }>;

// Te same znaczenia co w apps/web/src/components/ui/Icon.tsx: SF Symbols na iOS, Material Symbols na Androidzie.
const symbols = {
  today: { ios: "sun.max", android: "light_mode", web: "light_mode" },
  plan: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  calendar: { ios: "calendar.badge.clock", android: "event", web: "event" },
  journal: { ios: "book.closed", android: "menu_book", web: "menu_book" },
  races: { ios: "flag", android: "flag", web: "flag" },
  more: { ios: "ellipsis", android: "more_horiz", web: "more_horiz" },
  nutrition: { ios: "fork.knife", android: "restaurant", web: "restaurant" },
  shoes: { ios: "shoe", android: "steps", web: "steps" },
  calculators: { ios: "plus.forwardslash.minus", android: "calculate", web: "calculate" },
  catalog: { ios: "list.bullet.rectangle", android: "list_alt", web: "list_alt" },
  profile: { ios: "person", android: "person", web: "person" },
  settings: { ios: "slider.horizontal.3", android: "tune", web: "tune" },
  goals: { ios: "target", android: "track_changes", web: "track_changes" },
  trends: { ios: "chart.line.uptrend.xyaxis", android: "show_chart", web: "show_chart" },
  check: { ios: "checkmark", android: "check", web: "check" },
  chevronRight: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  documents: { ios: "doc.text", android: "description", web: "description" },
  star: { ios: "star", android: "star", web: "star" },
  starFilled: { ios: "star.fill", android: "star", web: "star" },
  water: { ios: "drop", android: "water_drop", web: "water_drop" },
  info: { ios: "info.circle", android: "info", web: "info" },
  watch: { ios: "applewatch", android: "watch", web: "watch" },
  strength: { ios: "dumbbell", android: "fitness_center", web: "fitness_center" },
  search: { ios: "magnifyingglass", android: "search", web: "search" },
  barcode: { ios: "barcode.viewfinder", android: "barcode_scanner", web: "barcode_scanner" },
  plus: { ios: "plus", android: "add", web: "add" },
  copy: { ios: "doc.on.doc", android: "content_copy", web: "content_copy" },
  list: { ios: "list.bullet", android: "list", web: "list" },
  edit: { ios: "pencil", android: "edit", web: "edit" },
  coach: { ios: "bubble.left.and.bubble.right", android: "forum", web: "forum" },
  run: { ios: "figure.run", android: "directions_run", web: "directions_run" },
  steps: { ios: "figure.walk", android: "steps", web: "steps" },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof symbols;

export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: ColorValue }) {
  return <SymbolView name={symbols[name]} size={size} tintColor={color} />;
}
