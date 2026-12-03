import { SeasonRacesPage, seasonMetadata } from "@/components/race/SeasonRacesPage";

export const generateMetadata = () => seasonMetadata("majowka");

export default function Page() {
  return <SeasonRacesPage id="majowka" />;
}
