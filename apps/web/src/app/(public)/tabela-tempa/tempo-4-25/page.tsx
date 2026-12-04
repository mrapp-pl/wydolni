import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(265);

export default function Page() {
  return <PacePage paceSecPerKm={265} />;
}
