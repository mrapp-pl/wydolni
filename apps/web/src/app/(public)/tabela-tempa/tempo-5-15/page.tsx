import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(315);

export default function Page() {
  return <PacePage paceSecPerKm={315} />;
}
