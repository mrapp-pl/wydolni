import { LegalDocumentPage, legalMetadata } from "@/components/legal/LegalDocumentPage";

// SSG: treść z docs/legal przy budowie (lib/legal.ts).
export const metadata = legalMetadata("health_disclaimer");

export default function HealthDisclaimerPage() {
  return <LegalDocumentPage id="health_disclaimer" />;
}
