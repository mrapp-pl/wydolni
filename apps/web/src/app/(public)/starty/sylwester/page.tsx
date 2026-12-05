import { SeasonRacesPage, seasonMetadata } from "@/components/race/SeasonRacesPage";

export const generateMetadata = () => seasonMetadata("sylwester");

export default function Page() {
  return <SeasonRacesPage id="sylwester" />;
}
