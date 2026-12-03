import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(600);

export default function Page() {
  return <PacePage paceSecPerKm={600} />;
}
