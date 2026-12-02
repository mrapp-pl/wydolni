import { ToolNextSteps } from "@/components/site/ToolNextSteps";

/** Wspólny dół wszystkich narzędzi: „Co dalej?” (nie pojawia się na samym /narzedzia). */
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolNextSteps />
    </>
  );
}
