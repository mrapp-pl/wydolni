import { StrengthModuleGate } from "@/components/strength/ModuleGate";
import { ReadyPlansScreen } from "@/components/strength/ReadyPlans";

export default function ReadyStrengthPlansScreen() {
  return (
    <StrengthModuleGate>
      <ReadyPlansScreen />
    </StrengthModuleGate>
  );
}
