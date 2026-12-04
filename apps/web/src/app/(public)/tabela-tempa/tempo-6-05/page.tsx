import { PacePage, pacePageMetadata } from "@/components/calc/PacePage";

export const metadata = pacePageMetadata(365);

export default function Page() {
  return <PacePage paceSecPerKm={365} />;
}
