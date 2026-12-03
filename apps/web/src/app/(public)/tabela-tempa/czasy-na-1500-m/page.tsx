import type { Metadata } from "next";
import { TrackTimePage, trackTimeMetadata } from "@/components/calc/TrackTimePage";

export const generateMetadata = (): Metadata => trackTimeMetadata(1500);

export default function Page() {
  return <TrackTimePage distanceM={1500} />;
}
