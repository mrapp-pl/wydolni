import { DistanceInTimePage, distanceInTimeMetadata } from "@/components/calc/DistanceInTimePage";

export const metadata = distanceInTimeMetadata(45);

export default function Page() {
  return <DistanceInTimePage minutes={45} />;
}
