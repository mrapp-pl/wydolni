import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(235);

export default function Page() {
  return <PacePage paceSecPerKm={235} />;
}
