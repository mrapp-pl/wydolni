import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(270);

export default function Page() {
  return <PacePage paceSecPerKm={270} />;
}
