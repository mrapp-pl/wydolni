import { LegalDocumentPage, legalMetadata } from "@/components/legal/LegalDocumentPage";

// SSG: treść z docs/legal przy budowie (lib/legal.ts).
export const metadata = legalMetadata("community_rules");

export default function CommunityRulesPage() {
  return <LegalDocumentPage id="community_rules" />;
}
