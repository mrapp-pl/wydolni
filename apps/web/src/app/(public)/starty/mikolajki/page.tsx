import { SeasonRacesPage, seasonMetadata } from "@/components/race/SeasonRacesPage";

export const generateMetadata = () => seasonMetadata("mikolajki");

export default function Page() {
  return <SeasonRacesPage id="mikolajki" />;
}
