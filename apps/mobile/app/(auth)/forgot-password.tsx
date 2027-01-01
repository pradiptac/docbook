import { useState } from "react";
import { router } from "expo-router";
import { ApiClientError } from "@docbook/api-client";
import { DocbookLogo } from "@/components/docbook-logo";
import { Button, ErrorText, Field, Muted, ScrollScreen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";

/** Forgotten password: who you are, then the code we sent and a new password. */
export default function ForgotPasswordScreen() {
  const t = useT();
  const [login, setLogin] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"who" | "code" | "done">("who");
  const [debug, setDebug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unknown, setUnknown] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    setUnknown(false);
    try {
      if (step === "who") {
        setDebug((await api.requestPasswordReset(login.trim())).debugCode ?? null);
        setStep("code");
      } else {
        await api.resetPassword({ login: login.trim(), code, password });
        setStep("done");
      }
    } catch (err) {
      setUnknown(err instanceof ApiClientError && err.code === "ACCOUNT_NOT_FOUND");
      setError(
        err instanceof ApiClientError
          ? err.code === "ACCOUNT_NOT_FOUND"
            ? t("auth.noAccountYet", { who: login.trim() })
            : err.message
          : t("patient.contactFailed"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollScreen>
      <DocbookLogo />
      <Title>{t("auth.resetTitle")}</Title>
      {step === "done" ? (
        <>
          <Muted>{t("auth.passwordChanged")}</Muted>
          <Button label={t("nav.signIn")} onPress={() => router.replace("/(auth)/login")} />
        </>
      ) : (
        <>
          <Muted>{step === "who" ? t("auth.resetSupport") : t("auth.resetCodeSent", { to: login.trim() })}</Muted>
          {step === "who" ? (
            <Field
              key="who"
              autoCapitalize="none"
              autoComplete="username"
              placeholder={t("auth.emailOrMobile")}
              accessibilityLabel={t("auth.emailOrMobile")}
              maxLength={200}
              value={login}
              onChangeText={setLogin}
            />
          ) : (
            <>
              <Field
                key="code"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                placeholder={t("patient.contactCode")}
                accessibilityLabel={t("patient.contactCode")}
                maxLength={6}
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, ""))}
              />
              {debug ? <Muted>Dev code: {debug}</Muted> : null}
              <Field
                secureTextEntry
                autoComplete="new-password"
                placeholder={t("auth.newPassword")}
                accessibilityLabel={t("auth.newPassword")}
                maxLength={128}
                value={password}
                onChangeText={setPassword}
              />
              <Muted>{t("auth.passwordHint")}</Muted>
            </>
          )}
          <ErrorText>{error}</ErrorText>
          {unknown ? <Button label={t("auth.createOne")} variant="ghost" onPress={() => router.replace("/(auth)/register")} /> : null}
          <Button
            label={t(step === "who" ? "patient.contactSendCode" : "auth.savePassword")}
            loading={busy}
            disabled={step === "who" ? login.trim().length < 5 : code.length !== 6 || password.length < 8}
            onPress={() => void submit()}
          />
          <Button
            label={t("common.back")}
            variant="ghost"
            onPress={() => {
              setError(null);
              if (step === "code") setStep("who");
              else if (router.canGoBack()) router.back();
              else router.replace("/(auth)/login");
            }}
          />
        </>
      )}
    </ScrollScreen>
  );
}
