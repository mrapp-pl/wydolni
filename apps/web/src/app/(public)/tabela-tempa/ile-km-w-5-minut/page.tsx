import { DistanceInTimePage, distanceInTimeMetadata } from "@/components/calc/DistanceInTimePage";

export const metadata = distanceInTimeMetadata(5);

export default function Page() {
  return <DistanceInTimePage minutes={5} />;
}
