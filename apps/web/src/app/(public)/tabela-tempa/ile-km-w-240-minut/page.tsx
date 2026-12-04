import { DistanceInTimePage, distanceInTimeMetadata } from "@/components/calc/DistanceInTimePage";

export const metadata = distanceInTimeMetadata(240);

export default function Page() {
  return <DistanceInTimePage minutes={240} />;
}
