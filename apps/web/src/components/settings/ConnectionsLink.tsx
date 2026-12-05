import { t } from "@wydolni/ui-tokens/i18n";
import { ListLink } from "@/components/ui/ListLink";

/** Entry to the Connections list from Settings: the list itself is its own screen, so Settings stays short. */
export function ConnectionsLink() {
  return <ListLink href="/app/polaczenia">{t("settings.connections.link")}<span className="block text-sm font-normal text-muted">{t("settings.connections.linkLead")}</span></ListLink>;
}
