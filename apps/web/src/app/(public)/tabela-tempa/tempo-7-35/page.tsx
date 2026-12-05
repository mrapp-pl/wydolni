import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(455);

export default function Page() {
  return <PacePage paceSecPerKm={455} />;
}
