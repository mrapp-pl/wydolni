import { LegalDocumentPage, legalMetadata } from "@/components/legal/LegalDocumentPage";

// SSG: treść z docs/legal przy budowie (lib/legal.ts).
export const metadata = legalMetadata("privacy_policy");

export default function PrivacyPage() {
  return <LegalDocumentPage id="privacy_policy" />;
}
