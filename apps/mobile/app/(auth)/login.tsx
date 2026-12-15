import { useState } from "react";
import { Link, Redirect, router } from "expo-router";
import { Text } from "react-native";
import { ApiClientError } from "@docbook/api-client";
import { Button, ErrorText, Field, Muted, Screen, Title } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function LoginScreen() {
  const { me, refresh, loading } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && me) return <Redirect href="/(app)" />;

  async function onSubmit() {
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
      await refresh();
      router.replace("/(app)");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Sign in failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>
        DOCBOOK
      </Text>
      <Title>Sign in</Title>
      <Muted>Use the same account as the web app. Roles come from the server.</Muted>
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
      <Button label="Sign in" onPress={() => void onSubmit()} loading={busy} />
      <Link href="/(auth)/register" style={{ color: colors.primary, marginTop: 8 }}>
        Create an account
      </Link>
    </Screen>
  );
}
