import { SeasonRacesPage, seasonMetadata } from "@/components/race/SeasonRacesPage";

export const generateMetadata = () => seasonMetadata("mikolajkowe");

export default function Page() {
  return <SeasonRacesPage id="mikolajkowe" />;
}
