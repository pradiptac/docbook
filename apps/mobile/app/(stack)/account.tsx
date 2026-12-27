import { router } from "expo-router";
import { Text } from "react-native";
import { useState } from "react";
import { Button, ChipRow, ListRow, Muted, Panel, RowGroup, ScrollScreen, SectionTitle } from "@/components/ui";
import { LOCALES, LOCALE_LABELS, useLocale, useT } from "@/lib/i18n/locale";
import { useSession } from "@/lib/session";
import { useSimpleMode } from "@/lib/simple-mode";
import { ErrorText, ToggleRow } from "@/components/ui";
import { colors } from "@/lib/theme";
import { ThemePicker } from "@/components/theme-picker";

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
  const simple = useSimpleMode();
  const [simpleError, setSimpleError] = useState<string | null>(null);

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

      <SectionTitle>Colour theme</SectionTitle>
      <Muted>Saved to your account, here and on the web.</Muted>
      <ThemePicker />

      {roles.includes("PATIENT") ? (
        <>
          {/* Plan H4: the same Simple mode as on the web, for this account. */}
          <SectionTitle>{t("engage.sTitle")}</SectionTitle>
          <Panel>
            <ToggleRow
              label={t("engage.sTitle")}
              hint={simple.by === "caregiver" && simple.on ? t("engage.sByHelper") : t("engage.sHint")}
              value={simple.on}
              onChange={(v) => {
                setSimpleError(null);
                void simple.setOn(v).catch(() => setSimpleError("Could not change this. Check your connection."));
              }}
            />
            <ErrorText>{simpleError}</ErrorText>
          </Panel>
        </>
      ) : null}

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
