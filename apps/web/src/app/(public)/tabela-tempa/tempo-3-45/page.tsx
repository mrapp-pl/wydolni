import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(225);

export default function Page() {
  return <PacePage paceSecPerKm={225} />;
}
