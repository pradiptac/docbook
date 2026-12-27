import { useCallback, useEffect, useState } from "react";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import { AnimatedSplash } from "@/components/animated-splash";
import { SessionProvider, useSession } from "@/lib/session";
import { LocaleProvider } from "@/lib/i18n/locale";
import { WorkspaceProvider } from "@/lib/workspace";
import { SimpleModeProvider } from "@/lib/simple-mode";
import { ensureDefaultNotificationChannel } from "@/lib/push";
import { openDocbookHref } from "@/lib/routes";
import { colors, wash } from "@/lib/theme";
import { ColorThemeProvider, ColorThemeSync, useColorTheme } from "@/lib/color-theme";

SplashScreen.preventAutoHideAsync().catch(() => {
  /* already hidden or unavailable in web */
});

function RootNavigator() {
  const { loading } = useSession();
  const { theme, def } = useColorTheme();
  const [splashVisible, setSplashVisible] = useState(true);
  const [nativeHidden, setNativeHidden] = useState(false);

  useEffect(() => {
    // Android needs a channel before any notification (or token prompt).
    ensureDefaultNotificationChannel().catch(() => null);
  }, []);

  // Tapping a push notification opens the matching screen (data.href).
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const href = response.notification.request.content.data?.href;
      if (typeof href === "string" && href) openDocbookHref(href);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await SplashScreen.hideAsync();
      } catch {
        /* noop */
      }
      if (!cancelled) setNativeHidden(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onSplashFinished = useCallback(() => {
    setSplashVisible(false);
  }, []);

  const base = def.dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.bg,
      card: colors.bg,
      text: colors.ink,
      border: colors.border,
      notification: colors.primary,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={def.dark ? "light" : "dark"} />
      <ColorThemeSync />
      {/* The key redraws every screen when the colour theme changes. */}
      <Stack
        key={theme}
        screenOptions={{
          headerTitle: "DoctorX",
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          contentStyle: wash,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ title: "Sign in" }} />
        <Stack.Screen name="(auth)/register" options={{ title: "Create account" }} />
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
        <Stack.Screen name="(stack)" options={{ headerShown: false }} />
        <Stack.Screen name="book/[slug]" options={{ title: "Book visit" }} />
        <Stack.Screen name="doctor/[slug]" options={{ title: "Doctor" }} />
        <Stack.Screen
          name="pay/[paymentId]"
          options={{ title: "Payment", gestureEnabled: false }}
        />
      </Stack>
      {splashVisible && nativeHidden ? (
        <AnimatedSplash ready={!loading} onFinished={onSplashFinished} />
      ) : null}
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ColorThemeProvider>
      <SessionProvider>
        <LocaleProvider>
          <WorkspaceProvider>
            <SimpleModeProvider>
              <RootNavigator />
            </SimpleModeProvider>
          </WorkspaceProvider>
        </LocaleProvider>
      </SessionProvider>
    </ColorThemeProvider>
  );
}
