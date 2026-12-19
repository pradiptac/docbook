import { router } from "expo-router";
import { Text } from "react-native";
import { useState } from "react";
import { Button, ChipRow, ListRow, Muted, Panel, RowGroup, ScrollScreen, SectionTitle } from "@/components/ui";
import { LOCALES, LOCALE_LABELS, useLocale, useT } from "@/lib/i18n/locale";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

const ROLE_LABEL: Record<string, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  CLINIC_OWNER: "Clinic owner",
  CLINIC_STAFF: "Clinic staff",
  SUPER_ADMIN: "Admin",
};

export default function AccountScreen() {
  const { me, roles, signOut } = useSession();
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <ScrollScreen>
      <Panel>
        <Text style={{ fontWeight: "700", fontSize: 18, color: colors.ink }}>{me?.user.name}</Text>
        <Text style={{ color: colors.muted }}>{me?.user.email}</Text>
        <Muted>{roles.map((r) => ROLE_LABEL[r] ?? r).join(" · ")}</Muted>
        {roles.includes("PATIENT") ? <Muted>{t("common.patientsAlwaysFree")}</Muted> : null}
      </Panel>

      <SectionTitle>{t("patient.language")}</SectionTitle>
      <Muted>{t("patient.languageHint")}</Muted>
      <ChipRow
        wrap
        options={LOCALES.map((code) => ({ value: code, label: LOCALE_LABELS[code].native }))}
        value={locale}
        onChange={(code) => void setLocale(code)}
      />

      <RowGroup title="Settings">
        <ListRow icon="notifications-outline" title="Notifications" subtitle="Push, SMS, WhatsApp, quiet hours" onPress={() => router.push("/notification-settings")} />
        <ListRow icon="people-outline" title="Family members" onPress={() => router.push("/family")} />
        <ListRow icon="id-card-outline" title="ABHA health ID" onPress={() => router.push("/abha")} />
        <ListRow icon="lock-closed-outline" title="Privacy & data" subtitle="Copy or erase your data" onPress={() => router.push("/privacy")} />
      </RowGroup>

      <Button
        label={t("patient.signOut")}
        variant="ghost"
        loading={signingOut}
        onPress={() => {
          void (async () => {
            setSigningOut(true);
            try {
              await signOut();
            } finally {
              setSigningOut(false);
              router.replace("/(auth)/login");
            }
          })();
        }}
      />
    </ScrollScreen>
  );
}
