import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(435);

export default function Page() {
  return <PacePage paceSecPerKm={435} />;
}
