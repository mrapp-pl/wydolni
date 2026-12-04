import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(335);

export default function Page() {
  return <PacePage paceSecPerKm={335} />;
}
