import { DistanceInTimePage, distanceInTimeMetadata } from "@/components/calc/DistanceInTimePage";

export const metadata = distanceInTimeMetadata(120);

export default function Page() {
  return <DistanceInTimePage minutes={120} />;
}
