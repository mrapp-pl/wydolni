import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(495);

export default function Page() {
  return <PacePage paceSecPerKm={495} />;
}
