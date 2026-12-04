import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(660);

export default function Page() {
  return <PacePage paceSecPerKm={660} />;
}
