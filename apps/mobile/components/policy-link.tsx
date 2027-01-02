import * as WebBrowser from "expo-web-browser";
import { LinkButton } from "@/components/ui";
import { API_BASE_URL } from "@/lib/config";
import { useT } from "@/lib/i18n/locale";

/** Opens the public privacy policy. Both stores ask that the app itself links to it. */
export function PrivacyPolicyLink() {
  const t = useT();
  return <LinkButton label={t("home.privacyPolicy")} onPress={() => void WebBrowser.openBrowserAsync(`${API_BASE_URL}/privacy`)} />;
}
