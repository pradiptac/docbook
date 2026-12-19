import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { Button, Muted, Panel, Screen, Title } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { API_BASE_URL } from "@/lib/config";
import { colors } from "@/lib/theme";
import { cookieInjection, docbookPath, isAllowedPortalPath } from "@/lib/web-session";

type Phase = "loading" | "ready" | "signed_out" | "blocked" | "error";

/**
 * Signed-in Docbook web page inside the app (settings, analytics and other
 * heavy pages). Only Docbook portal paths load here; other sites open in the
 * system browser.
 */
export default function WebScreen() {
  const params = useLocalSearchParams<{ path?: string; title?: string }>();
  const path = typeof params.path === "string" ? params.path : "";
  const title = typeof params.title === "string" && params.title ? params.title : "Docbook";
  const allowed = isAllowedPortalPath(path);
  const [cookie, setCookie] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>(allowed ? "loading" : "blocked");
  const [canGoBack, setCanGoBack] = useState(false);
  // The WebView instance (typed as a function component, so its ref is passed via spread).
  const webRef = useRef<{ goBack: () => void } | null>(null);
  const isVideo = path.startsWith("/video/");

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    void authClient
      .getCookie()
      .catch(() => "")
      .then((header) => {
        if (!live) return;
        if (!header) {
          setPhase("signed_out");
          return;
        }
        setCookie(header);
        setPhase("ready");
      });
    return () => {
      live = false;
    };
  }, [allowed]);

  // Android back steps back inside the page first.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack && webRef.current) {
        webRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  const source = useMemo(
    () => (cookie ? { uri: `${API_BASE_URL}${path}`, headers: { Cookie: cookie } } : null),
    [cookie, path],
  );

  function onNavigation(nav: WebViewNavigation) {
    setCanGoBack(nav.canGoBack);
    const p = docbookPath(nav.url);
    if (p && (p === "/login" || p.startsWith("/login?") || p.startsWith("/login/"))) {
      setPhase("signed_out");
    }
  }

  const header = <Stack.Screen options={{ title, headerTitle: title }} />;

  if (phase === "blocked" || phase === "signed_out" || phase === "error") {
    const copy = {
      blocked: ["This page isn't available in the app", "Open it on the Docbook website instead."],
      signed_out: ["Please sign in again", "Your session has ended. Sign in again to open this page."],
      error: ["Page didn't load", "Check your connection and try again."],
    }[phase];
    return (
      <Screen>
        {header}
        <Title>{copy[0]}</Title>
        <Panel>
          <Muted>{copy[1]}</Muted>
        </Panel>
        {phase === "signed_out" ? (
          <Button label="Sign in" onPress={() => router.replace("/(auth)/login")} />
        ) : phase === "error" ? (
          <Button label="Try again" onPress={() => setPhase(cookie ? "ready" : "loading")} />
        ) : null}
        <Button label="Go back" variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header}
      {isVideo ? (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.primarySoft }}>
          <Text style={{ color: colors.ink, fontSize: 13 }}>
            Allow camera and microphone when asked. Use headphones for clearer sound.
          </Text>
        </View>
      ) : null}
      {source && cookie ? (
        <WebView
          {...({ ref: webRef } as object)}
          source={source}
          injectedJavaScriptBeforeContentLoaded={cookieInjection(cookie)}
          onNavigationStateChange={onNavigation}
          onShouldStartLoadWithRequest={(req) => {
            if (/^(about|blob|data):/i.test(req.url)) return true;
            const p = docbookPath(req.url);
            if (p != null) return true;
            // Other sites, phone, mail, UPI and map links open outside the app.
            void Linking.openURL(req.url).catch(() => null);
            return false;
          }}
          onError={() => setPhase("error")}
          // Video visits: the page asks for camera/mic; Android shows the system prompt.
          mediaCapturePermissionGrantType={isVideo ? "grantIfSameHostElsePrompt" : "prompt"}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          setSupportMultipleWindows={false}
          startInLoadingState
          renderLoading={() => (
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}
          style={{ flex: 1, backgroundColor: colors.bg }}
        />
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
    </View>
  );
}
