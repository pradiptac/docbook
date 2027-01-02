import { useState } from "react";
import { Link, Redirect, router, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { ApiClientError } from "@docbook/api-client";
import {
  clampIndianMobileInput,
  toE164IndianMobile,
} from "@docbook/validation";
import { PrivacyPolicyLink } from "@/components/policy-link";
import { DocbookLogo } from "@/components/docbook-logo";
import {
  Button,
  ErrorText,
  Field,
  Muted,
  ScrollScreen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { safeReturnPath } from "@/lib/return-path";
import { useSession } from "@/lib/session";
import { persistSessionToken } from "@/lib/session-cookie";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";

type Mode = "email" | "phone";

export default function LoginScreen() {
  const t = useT();
  const { me, completeSignIn, loading } = useSession();
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeReturnPath(params.next) ?? "/(app)";
  const [mode, setMode] = useState<Mode>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && me) return <Redirect href={next} />;

  function fail(err: unknown, fallback: string) {
    setError(
      err instanceof ApiClientError
        ? err.message
        : err instanceof Error
          ? err.message
          : fallback,
    );
  }

  async function onEmailSubmit() {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (result.error) {
        setError(result.error.message ?? "Sign in failed.");
        return;
      }
      await completeSignIn();
      router.replace(next);
    } catch (err) {
      fail(err, "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function onRequestOtp() {
    setBusy(true);
    setError(null);
    try {
      const e164 = toE164IndianMobile(phone);
      if (!e164) {
        setError("Enter a valid 10-digit Indian mobile number.");
        return;
      }
      const res = await api.requestOtp({
        phone: e164,
        purpose: "login",
      });
      setOtpSent(true);
      setDebugCode(res.debugCode ?? null);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "ACCOUNT_NOT_FOUND") {
        // New here: no SMS was sent. Open "create account" with the number filled in.
        const q = new URLSearchParams({ phone: clampIndianMobileInput(phone), ...(params.next ? { next: params.next } : {}) });
        router.push(`/(auth)/register?${q.toString()}`);
        return;
      }
      fail(err, "Could not send OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function onVerifyOtp() {
    setBusy(true);
    setError(null);
    try {
      const e164 = toE164IndianMobile(phone);
      if (!e164) {
        setError("Enter a valid 10-digit Indian mobile number.");
        return;
      }
      const res = await api.verifyOtp({
        phone: e164,
        code: code.trim(),
        purpose: "login",
      });
      if (!res.sessionToken) {
        setError("OTP verified but no session returned.");
        return;
      }
      // Prefer the signed cookie value: the server rejects a bare token.
      await persistSessionToken(
        res.sessionCookieValue ? decodeURIComponent(res.sessionCookieValue) : res.sessionToken,
        res.sessionMaxAge,
        res.sessionCookieName,
      );
      await completeSignIn();
      router.replace(next);
    } catch (err) {
      fail(err, "OTP verification failed.");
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
      fail(
        err,
        "Google sign-in failed. Configure Google OIDC on the API, or use email/OTP.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollScreen>
      <View style={{ alignItems: "flex-start", marginBottom: 4 }}>
        <DocbookLogo size={56} />
      </View>
      <Title>Sign in</Title>
      <Muted>
        Patients are always free. Use email, phone OTP, or Google — same account
        as the web app.
      </Muted>

      <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
        {(["email", "phone"] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setError(null);
            }}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: mode === m ? colors.primary : colors.panel,
            }}
          >
            <Text
              style={{
                color: mode === m ? colors.onPrimary : colors.ink,
                fontWeight: "600",
                fontSize: 13,
              }}
            >
              {m === "email" ? "Email" : "Phone OTP"}
            </Text>
          </Pressable>
        ))}
      </View>

      {mode === "email" ? (
        <>
          <Field
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
          />
          <Field
            secureTextEntry
            autoComplete="password"
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
          />
          <ErrorText>{error}</ErrorText>
          <Button
            label="Sign in with email"
            onPress={() => void onEmailSubmit()}
            loading={busy}
          />
          <Link href="/(auth)/forgot-password" style={{ color: colors.primary, paddingVertical: 8 }}>
            {t("auth.forgotPassword")}
          </Link>
        </>
      ) : (
        <>
          <Field
            autoCapitalize="none"
            keyboardType="phone-pad"
            autoComplete="tel"
            placeholder="10-digit mobile"
            maxLength={16}
            value={phone}
            onChangeText={(v) => setPhone(clampIndianMobileInput(v))}
          />
          {otpSent ? (
            <>
              <Field
                keyboardType="number-pad"
                placeholder="6-digit OTP"
                value={code}
                onChangeText={setCode}
              />
              {debugCode ? <Muted>Dev OTP: {debugCode}</Muted> : null}
              <ErrorText>{error}</ErrorText>
              <Button
                label="Verify and sign in"
                onPress={() => void onVerifyOtp()}
                loading={busy}
                disabled={code.trim().length < 4}
              />
            </>
          ) : (
            <>
              <ErrorText>{error}</ErrorText>
              <Button
                label="Send OTP"
                onPress={() => void onRequestOtp()}
                loading={busy}
                disabled={phone.trim().length < 8}
              />
            </>
          )}
        </>
      )}

      <Button
        label="Continue with Google"
        variant="ghost"
        onPress={() => void onGoogle()}
        loading={busy}
      />

      <Link
        href={
          params.next
            ? `/(auth)/register?next=${encodeURIComponent(params.next)}`
            : "/(auth)/register"
        }
        style={{ color: colors.primary, marginTop: 8 }}
      >
        Create a free patient account
      </Link>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/(app)"))}
        accessibilityRole="link"
        style={{ paddingVertical: 8 }}
      >
        <Text style={{ color: colors.muted, fontSize: 15 }}>Browse doctors without signing in</Text>
      </Pressable>
      <PrivacyPolicyLink />
    </ScrollScreen>
  );
}
