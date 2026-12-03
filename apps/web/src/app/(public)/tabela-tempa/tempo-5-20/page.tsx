import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(320);

export default function Page() {
  return <PacePage paceSecPerKm={320} />;
}
