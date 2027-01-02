import { useMemo, useState } from "react";
import { Link, Redirect, router, useLocalSearchParams } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { ApiClientError } from "@docbook/api-client";
import {
  clampIndianMobileInput,
  isValidIndianMobile,
} from "@docbook/validation";
import { DocbookLogo } from "@/components/docbook-logo";
import { PrivacyPolicyLink } from "@/components/policy-link";
import { Button, ErrorText, Field, Muted, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { safeReturnPath } from "@/lib/return-path";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useT } from "@/lib/i18n/locale";

const STEPS = ["name", "contact", "password"] as const;
type Step = (typeof STEPS)[number];

export default function RegisterScreen() {
  const { me, completeSignIn, loading } = useSession();
  const params = useLocalSearchParams<{ next?: string; phone?: string }>();
  const next = safeReturnPath(params.next) ?? "/(app)";
  const t = useT();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(clampIndianMobileInput(params.phone ?? ""));
  const [password, setPassword] = useState("");
  const [needed, setNeeded] = useState({ email: false, phone: false });
  const [codes, setCodes] = useState({ email: "", phone: "" });
  const [debug, setDebug] = useState<string | null>(null);
  const [sentFor, setSentFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stepIndex = STEPS.indexOf(step);
  const progress = useMemo(
    () => ((stepIndex + 1) / STEPS.length) * 100,
    [stepIndex],
  );

  if (!loading && me) return <Redirect href={next} />;

  async function onSubmit() {
    setBusy(true);
    setError(null);
    try {
      await api.registerWithCodes({
        name: name.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(needed.email ? { emailCode: codes.email } : {}),
        ...(needed.phone ? { phoneCode: codes.phone } : {}),
      });
      const result = await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(result.error.message ?? "Registration failed.");
        return;
      }
      await completeSignIn();
      router.replace(next);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Registration failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "docbook://",
      });
      if (result.error) {
        setError(
          result.error.message ??
            "Google sign-in is unavailable. Check GOOGLE_CLIENT_* on the API.",
        );
        return;
      }
      await completeSignIn();
      router.replace(next);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google sign-in failed. Use email or phone OTP instead.",
      );
    } finally {
      setBusy(false);
    }
  }

  function nextFromName() {
    if (name.trim().length < 2) {
      setError(t("auth.enterFullName"));
      return;
    }
    setError(null);
    setStep("contact");
  }

  function nextFromContact() {
    if (!email.trim().includes("@")) {
      setError(t("auth.enterValidEmail"));
      return;
    }
    const trimmedPhone = phone.trim();
    if (trimmedPhone && !isValidIndianMobile(trimmedPhone)) {
      setError(t("auth.enterValidPhone"));
      return;
    }
    setError(null);
    if (sentFor === `${email.trim()}|${trimmedPhone}`) setStep("password");
    else void sendCodes();
  }

  async function sendCodes(again = false) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const to = { email: email.trim(), phone: phone.trim() };
      const res = await api.requestSignUpCodes({ email: to.email, ...(to.phone ? { phone: to.phone } : {}) });
      setNeeded(res.needed);
      setCodes({ email: "", phone: "" });
      setDebug([res.debugEmailCode, res.debugPhoneCode].filter(Boolean).join(" · ") || null);
      setSentFor(`${to.email}|${to.phone}`);
      if (again) setNotice(t("auth.codesSentAgain"));
      setStep("password");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t("patient.contactFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen style={{ padding: 0 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            padding: 20,
            paddingBottom: 40,
            gap: 12,
          }}
        >
          <View style={{ alignItems: "flex-start", marginBottom: 4 }}>
            <DocbookLogo size={56} />
          </View>
          <Title>{t("auth.createFreeAccount")}</Title>
          <Muted>{t("common.patientsAlwaysFree")}</Muted>

          <View
            style={{
              height: 6,
              borderRadius: 999,
              backgroundColor: colors.border,
              overflow: "hidden",
              marginTop: 8,
            }}
          >
            <View
              style={{
                width: `${progress}%`,
                height: "100%",
                backgroundColor: colors.primary,
              }}
            />
          </View>
          <Muted>
            {t("auth.stepOf", {
              current: stepIndex + 1,
              total: STEPS.length,
            })}
          </Muted>

          {step === "name" ? (
            <>
              <Field
                placeholder={t("auth.fullName")}
                value={name}
                onChangeText={setName}
                autoComplete="name"
                returnKeyType="next"
                onSubmitEditing={nextFromName}
                style={{ minHeight: 52, fontSize: 17 }}
              />
              <ErrorText>{error}</ErrorText>
              <Button label={t("common.continue")} onPress={nextFromName} />
              <Button
                label={t("auth.continueGoogle")}
                variant="ghost"
                onPress={() => void onGoogle()}
                loading={busy}
              />
            </>
          ) : null}

          {step === "contact" ? (
            <>
              <Field
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                placeholder={t("auth.email")}
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
                style={{ minHeight: 52, fontSize: 17 }}
              />
              <Field
                autoCapitalize="none"
                keyboardType="phone-pad"
                autoComplete="tel"
                placeholder={t("auth.phoneOptional")}
                maxLength={16}
                value={phone}
                onChangeText={(v) => setPhone(clampIndianMobileInput(v))}
                returnKeyType="done"
                onSubmitEditing={nextFromContact}
                style={{ minHeight: 52, fontSize: 17 }}
              />
              <ErrorText>{error}</ErrorText>
              <Button label={t("common.continue")} onPress={nextFromContact} loading={busy} />
              <Pressable
                onPress={() => setStep("name")}
                hitSlop={12}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text style={{ color: colors.primary, fontSize: 16 }}>
                  {t("common.back")}
                </Text>
              </Pressable>
            </>
          ) : null}

          {step === "password" ? (
            <>
              {needed.email || needed.phone ? (
                <>
                  <Muted>
                    {t("auth.codesHint", { to: [needed.email && email.trim(), needed.phone && phone.trim()].filter(Boolean).join(", ") })}
                  </Muted>
                  {(["email", "phone"] as const)
                    .filter((k) => needed[k])
                    .map((k) => (
                      <Field
                        key={k}
                        keyboardType="number-pad"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder={t(k === "email" ? "auth.emailCode" : "auth.mobileCode")}
                        accessibilityLabel={t(k === "email" ? "auth.emailCode" : "auth.mobileCode")}
                        value={codes[k]}
                        onChangeText={(v) => setCodes((c) => ({ ...c, [k]: v.replace(/\D/g, "") }))}
                        style={{ minHeight: 52, fontSize: 17 }}
                      />
                    ))}
                  {debug ? <Muted>Dev codes: {debug}</Muted> : null}
                  {notice ? <Muted>{notice}</Muted> : null}
                  <Button label={t("auth.resendCodes")} variant="ghost" compact onPress={() => void sendCodes(true)} disabled={busy} />
                </>
              ) : null}
              <Field
                secureTextEntry
                autoComplete="new-password"
                placeholder={t("auth.password")}
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (password.length >= 8) void onSubmit();
                }}
                style={{ minHeight: 52, fontSize: 17 }}
              />
              <Muted>{t("auth.passwordHint")}</Muted>
              <ErrorText>{error}</ErrorText>
              <Button
                label={t("auth.createFreeAccount")}
                onPress={() => void onSubmit()}
                loading={busy}
                disabled={password.length < 8 || (needed.email && codes.email.length !== 6) || (needed.phone && codes.phone.length !== 6)}
              />
              <Pressable
                onPress={() => setStep("contact")}
                hitSlop={12}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text style={{ color: colors.primary, fontSize: 16 }}>
                  {t("common.back")}
                </Text>
              </Pressable>
            </>
          ) : null}

          <Link
            href={
              params.next
                ? `/(auth)/login?next=${encodeURIComponent(params.next)}`
                : "/(auth)/login"
            }
            style={{ color: colors.primary, marginTop: 8, fontSize: 16 }}
          >
            {t("auth.alreadyHaveAccount")}
          </Link>
          <PrivacyPolicyLink />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
