import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { ApiClientError } from "@docbook/api-client";
import { Button, ErrorText, Field, Muted, Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { API_BASE_URL } from "@/lib/config";
import { useT } from "@/lib/i18n/locale";
import { useSession } from "@/lib/session";
import { colors, hues } from "@/lib/theme";

/** Photo (cropped square in the picker), then email and mobile number with their verified marks. */
export function AccountIdentity() {
  const { me, refresh } = useSession();
  const t = useT();
  const [cookie, setCookie] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void Promise.resolve(authClient.getCookie?.() ?? "").then((c) => setCookie(c ?? ""), () => setCookie(""));
  }, []);
  if (!me) return null;
  const { user } = me;
  const doctor = Boolean(me.doctorProfileId);
  const own = user.image?.startsWith("/");
  const source =
    user.image && cookie !== null
      ? { uri: own ? `${API_BASE_URL}${user.image}` : user.image, headers: own && cookie ? { cookie } : undefined }
      : null;

  async function change(run: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await run();
      await refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t("patient.contactFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    const file = res.canceled ? null : res.assets[0];
    if (!file) return;
    const form = new FormData();
    // React Native sends a { uri, name, type } part as the file.
    form.append("file", { uri: file.uri, name: file.fileName ?? "photo.jpg", type: file.mimeType ?? "image/jpeg" } as unknown as Blob);
    await change(() => api.setMyPhoto(form, doctor));
  }

  return (
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {source ? (
          <Image source={source} accessibilityLabel="Profile photo" style={{ width: 72, height: 72, borderRadius: 36 }} />
        ) : (
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: hues.mint.soft }}>
            <Text style={{ fontSize: 26, fontWeight: "700", color: hues.mint.ink }}>{user.name.trim().slice(0, 1).toUpperCase() || "?"}</Text>
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontWeight: "700", fontSize: 18, color: colors.ink }}>{user.name}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
            <Button label={user.image ? "Change photo" : "Add photo"} variant="ghost" compact loading={busy} onPress={() => void pick()} />
            {user.image ? (
              <Button label="Remove" variant="ghost" compact disabled={busy} onPress={() => void change(() => api.removeMyPhoto(Boolean(user.image?.startsWith("/api/v1/doctors/"))))} />
            ) : null}
          </View>
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
      <ContactLine kind="email" value={user.emailIsPlaceholder ? null : user.email} verified={user.emailVerified} />
      <ContactLine kind="phone" value={user.phone} verified={user.phoneVerified} />
    </Panel>
  );
}

function ContactLine({ kind, value, verified }: { kind: "email" | "phone"; value: string | null; verified: boolean }) {
  const { refresh } = useSession();
  const t = useT();
  const [step, setStep] = useState<"view" | "edit" | "code">("view");
  const [draft, setDraft] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phone = kind === "phone";
  const tone = phone ? hues.mint : hues.sky;
  const label = t(phone ? "patient.mobileNumber" : "patient.emailAddress");

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t("patient.contactFailed"));
    } finally {
      setBusy(false);
    }
  }
  const send = (to: string) =>
    run(async () => {
      const res = await api.requestContactCode(kind, to);
      setSentTo(res[kind] ?? to);
      setCode("");
      setStep("code");
    });

  return (
    <View style={{ flexDirection: "row", gap: 12, paddingTop: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: tone.soft }}>
        <Ionicons name={phone ? "phone-portrait-outline" : "mail-outline"} size={20} color={tone.ink} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Muted>{label}</Muted>
        {step === "view" ? (
          <>
            <Text style={{ color: value ? colors.ink : colors.muted, fontSize: 16 }}>{value ?? t("patient.contactNone")}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              {value ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Ionicons name={verified ? "checkmark-circle" : "alert-circle-outline"} size={16} color={verified ? hues.mint.ink : hues.amber.ink} />
                  <Text style={{ color: verified ? hues.mint.ink : hues.amber.ink, fontSize: 13, fontWeight: "600" }}>
                    {t(verified ? "patient.contactVerified" : "patient.contactUnverified")}
                  </Text>
                </View>
              ) : null}
              {value && !verified ? <Button label={t("patient.contactVerify")} variant="ghost" compact loading={busy} onPress={() => void send(value)} /> : null}
              {phone || !value ? (
                <Button
                  label={t(value ? "patient.contactChange" : "patient.contactAdd")}
                  variant="ghost"
                  compact
                  onPress={() => {
                    setDraft("");
                    setError(null);
                    setStep("edit");
                  }}
                />
              ) : null}
            </View>
          </>
        ) : (
          <>
            {step === "code" ? <Muted>{t("patient.contactCodeSent", { to: sentTo })}</Muted> : null}
            {step === "edit" ? (
              <Field
                key="edit"
                autoCapitalize="none"
                keyboardType={phone ? "phone-pad" : "email-address"}
                autoComplete={phone ? "tel" : "email"}
                accessibilityLabel={label}
                placeholder={label}
                value={draft}
                onChangeText={setDraft}
              />
            ) : (
              <Field
                key="code"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={6}
                accessibilityLabel={t("patient.contactCode")}
                placeholder={t("patient.contactCode")}
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, ""))}
              />
            )}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button
                label={t(step === "edit" ? "patient.contactSendCode" : "patient.contactVerify")}
                compact
                loading={busy}
                disabled={step === "edit" ? draft.trim().length < 5 : code.length !== 6}
                onPress={() =>
                  void (step === "edit"
                    ? send(draft.trim())
                    : run(async () => {
                        await api.confirmContact(kind, sentTo, code);
                        setStep("view");
                        await refresh();
                      }))
                }
              />
              <Button label={t("common.cancel")} variant="ghost" compact disabled={busy} onPress={() => { setError(null); setStep("view"); }} />
            </View>
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </View>
    </View>
  );
}
