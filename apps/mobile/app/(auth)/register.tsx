import { useState } from "react";
import { Link, Redirect, router } from "expo-router";
import { View } from "react-native";
import { ApiClientError } from "@docbook/api-client";
import { DocbookLogo } from "@/components/docbook-logo";
import { Button, ErrorText, Field, Muted, Screen, Title } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function RegisterScreen() {
  const { me, refresh, loading } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && me) return <Redirect href="/(app)" />;

  async function onSubmit() {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      } as {
        name: string;
        email: string;
        password: string;
        phone?: string;
      });
      if (result.error) {
        setError(result.error.message ?? "Registration failed.");
        return;
      }
      await refresh();
      router.replace("/(app)");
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
      await refresh();
      router.replace("/(app)");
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

  return (
    <Screen>
      <View style={{ alignItems: "flex-start", marginBottom: 4 }}>
        <DocbookLogo size={56} />
      </View>
      <Title>Create free account</Title>
      <Muted>
        Patients are always free on Docbook — no subscription. New accounts
        start as patients. Doctor and clinic onboarding stays on web.
      </Muted>
      <Field placeholder="Full name" value={name} onChangeText={setName} />
      <Field
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        autoCapitalize="none"
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        secureTextEntry
        autoComplete="new-password"
        placeholder="Password (min 8)"
        value={password}
        onChangeText={setPassword}
      />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Create free account"
        onPress={() => void onSubmit()}
        loading={busy}
        disabled={password.length < 8}
      />
      <Button
        label="Continue with Google"
        variant="ghost"
        onPress={() => void onGoogle()}
        loading={busy}
      />
      <Link href="/(auth)/login" style={{ color: colors.primary, marginTop: 8 }}>
        Already have an account?
      </Link>
    </Screen>
  );
}
