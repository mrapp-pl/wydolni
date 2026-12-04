import type { Metadata } from "next";
import { TrackTimePage, trackTimeMetadata } from "@/components/calc/TrackTimePage";

export const generateMetadata = (): Metadata => trackTimeMetadata(3200);

export default function Page() {
  return <TrackTimePage distanceM={3200} />;
}
