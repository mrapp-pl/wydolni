import { SeasonRacesPage, seasonMetadata } from "@/components/race/SeasonRacesPage";

export const generateMetadata = () => seasonMetadata("11-listopada");

export default function Page() {
  return <SeasonRacesPage id="11-listopada" />;
}
