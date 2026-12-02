import { DistanceInTimePage, distanceInTimeMetadata } from "@/components/calc/DistanceInTimePage";

export const metadata = distanceInTimeMetadata(100);

export default function Page() {
  return <DistanceInTimePage minutes={100} />;
}
