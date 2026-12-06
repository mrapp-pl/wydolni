import { PanelSkeleton } from "@/components/ui/Skeleton";

// Loading shell for this panel screen (shared PanelSkeleton, no layout jump).
export default function Loading() {
  return <PanelSkeleton variant="calendar" />;
}
