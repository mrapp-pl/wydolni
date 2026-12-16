import { StrengthModuleGate } from "@/components/strength/ModuleGate";
import { WeekExecutionScreen } from "@/components/strength/WeekExecution";

export default function StrengthWeekScreen() {
  return (
    <StrengthModuleGate>
      <WeekExecutionScreen />
    </StrengthModuleGate>
  );
}
