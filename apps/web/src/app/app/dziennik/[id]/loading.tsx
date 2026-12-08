import { PanelSkeleton } from "@/components/ui/Skeleton";

// Loading shell for this panel detail route (shared PanelSkeleton, no layout jump).
export default function Loading() {
  return <PanelSkeleton variant="cards" />;
}
