import type { Metadata } from "next";
import { TrackTimePage, trackTimeMetadata } from "@/components/calc/TrackTimePage";

export const generateMetadata = (): Metadata => trackTimeMetadata(10000);

export default function Page() {
  return <TrackTimePage distanceM={10000} />;
}
