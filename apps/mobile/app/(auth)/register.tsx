import { useState } from "react";
import { Link, Redirect, router } from "expo-router";
import { ApiClientError } from "@docbook/api-client";
import { Button, ErrorText, Field, Muted, Screen, Title } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function RegisterScreen() {
  const { me, refresh, loading } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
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

  return (
    <Screen>
      <Title>Create account</Title>
      <Muted>New users start as patients. Doctor onboarding stays on web for now.</Muted>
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
        secureTextEntry
        autoComplete="new-password"
        placeholder="Password (min 8)"
        value={password}
        onChangeText={setPassword}
      />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Register"
        onPress={() => void onSubmit()}
        loading={busy}
        disabled={password.length < 8}
      />
      <Link href="/(auth)/login" style={{ color: colors.primary, marginTop: 8 }}>
        Already have an account?
      </Link>
    </Screen>
  );
}
