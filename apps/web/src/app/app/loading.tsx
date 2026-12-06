import { PanelSkeleton } from "@/components/ui/Skeleton";

// Szkielet panelu pokazywany przy wolnym przejściu między zakładkami: stała wysokość bloków, więc bez skoku układu.
export default function Loading() {
  return <PanelSkeleton variant="cards" />;
}
