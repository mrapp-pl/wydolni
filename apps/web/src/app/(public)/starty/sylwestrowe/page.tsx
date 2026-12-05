import { SeasonRacesPage, seasonMetadata } from "@/components/race/SeasonRacesPage";

export const generateMetadata = () => seasonMetadata("sylwestrowe");

export default function Page() {
  return <SeasonRacesPage id="sylwestrowe" />;
}
