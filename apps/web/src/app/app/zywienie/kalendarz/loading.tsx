import { PanelSkeleton } from "@/components/ui/Skeleton";

// Loading shell for the nutrition calendar: two weeks of day cells, then the day summary.
export default function Loading() {
  return <PanelSkeleton variant="calendar" />;
}
