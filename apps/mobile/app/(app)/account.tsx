import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useState } from "react";
import { Button, Muted, Panel, ScrollScreen, Title } from "@/components/ui";
import { API_BASE_URL } from "@/lib/config";
import { LOCALES, LOCALE_LABELS, useLocale, useT } from "@/lib/i18n/locale";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function AccountScreen() {
  const { me, roles, signOut } = useSession();
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <ScrollScreen>
      <Title>{t("patient.accountTitle")}</Title>
      <Panel>
        <Text style={{ fontWeight: "600", color: colors.ink }}>
          {me?.user.name}
        </Text>
        <Text style={{ color: colors.muted }}>{me?.user.email}</Text>
        <Muted>
          {t("patient.roles")}: {roles.join(", ")}
        </Muted>
        {roles.includes("PATIENT") ? (
          <Muted>{t("common.patientsAlwaysFree")}</Muted>
        ) : null}
        <Muted>API: {API_BASE_URL}</Muted>
      </Panel>

      <Panel>
        <Text style={{ fontWeight: "600", color: colors.ink, marginBottom: 8 }}>
          {t("patient.language")}
        </Text>
        <Muted>{t("patient.languageHint")}</Muted>
        <View style={{ gap: 8, marginTop: 8 }}>
          {LOCALES.map((code) => {
            const active = code === locale;
            return (
              <Pressable
                key={code}
                onPress={() => void setLocale(code)}
                style={{
                  minHeight: 48,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : "#fff",
                  paddingHorizontal: 14,
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.ink, fontSize: 16 }}>
                  {LOCALE_LABELS[code].native}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Panel>

      {(roles.includes("CLINIC_OWNER") ||
        roles.includes("CLINIC_STAFF") ||
        roles.includes("SUPER_ADMIN")) && (
        <Panel>
          <Muted>
            Clinic OPD is available in the Clinic tab. Super Admin tools (jobs,
            DLT, plans) remain on the Docbook web app.
          </Muted>
          <Button
            label="Open clinic queue"
            variant="ghost"
            onPress={() => router.push("/(app)/clinic-queue")}
          />
        </Panel>
      )}
      <Button
        label={t("patient.signOut")}
        variant="danger"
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
