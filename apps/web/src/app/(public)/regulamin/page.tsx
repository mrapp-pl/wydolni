import { LegalDocumentPage, legalMetadata } from "@/components/legal/LegalDocumentPage";

// SSG: treść z docs/legal przy budowie (lib/legal.ts).
export const metadata = legalMetadata("terms");

export default function TermsPage() {
  return <LegalDocumentPage id="terms" />;
}
