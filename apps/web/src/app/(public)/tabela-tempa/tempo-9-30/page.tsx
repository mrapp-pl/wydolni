import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(570);

export default function Page() {
  return <PacePage paceSecPerKm={570} />;
}
