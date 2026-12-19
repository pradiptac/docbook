import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { Button, Muted, Panel, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { API_BASE_URL } from "@/lib/config";
import { colors } from "@/lib/theme";

type Phase = "loading" | "paying" | "paid" | "error";

const API_ORIGIN = new URL(API_BASE_URL).origin;
const POLL_MS = 4_000;

/**
 * Cookies for the web pay page. The first request carries them as a header;
 * the page's own fetch() calls need them in the WebView cookie store, so they
 * are also set with document.cookie — only while on the Docbook origin.
 */
function cookieInjection(cookieHeader: string) {
  const secure = API_ORIGIN.startsWith("https:");
  const cookies = cookieHeader
    .split(/;\s*/)
    .filter((c) => c.includes("="))
    .map(
      (c) => `${c}; path=/; samesite=lax${secure ? "; secure" : ""}`,
    );
  return `(function(){try{if(location.origin===${JSON.stringify(
    API_ORIGIN,
  )}){${JSON.stringify(cookies)}.forEach(function(c){document.cookie=c;});}}catch(e){}})();true;`;
}

function leaveToVisits() {
  router.dismissTo("/(app)/appointments");
}

export default function PayScreen() {
  const { paymentId } = useLocalSearchParams<{ paymentId: string }>();
  const [cookie, setCookie] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);

  const markPaid = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setPhase("paid");
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const header = await authClient.getCookie().catch(() => "");
      if (!live) return;
      if (!header) {
        setError("Your session has ended. Sign in again, then tap Pay now on My visits.");
        setPhase("error");
        return;
      }
      setCookie(header);
      setPhase("paying");
    })();
    return () => {
      live = false;
    };
  }, []);

  // The webhook marks the payment PAID; poll so we notice even if the page doesn't redirect.
  useEffect(() => {
    if (phase !== "paying" || !paymentId) return;
    let live = true;
    const tick = async () => {
      try {
        const p = await api.getPayment(paymentId);
        if (live && p.status === "PAID") markPaid();
      } catch {
        // transient — keep polling
      }
    };
    const id = setInterval(() => void tick(), POLL_MS);
    void tick();
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [phase, paymentId, markPaid]);

  const source = useMemo(
    () =>
      cookie && paymentId
        ? {
            uri: `${API_BASE_URL}/pay/${encodeURIComponent(paymentId)}`,
            headers: { Cookie: cookie },
          }
        : null,
    [cookie, paymentId],
  );

  function onNavigation(nav: WebViewNavigation) {
    let url: URL;
    try {
      url = new URL(nav.url);
    } catch {
      return;
    }
    if (url.origin !== API_ORIGIN) return;
    if (url.pathname.startsWith("/book/confirmed")) markPaid();
    if (url.pathname === "/login" || url.pathname.startsWith("/login/")) {
      setError("We couldn't sign you in on the payment page. Your slot is still held — try Pay now on My visits.");
      setPhase("error");
    }
  }

  const header = (
    <Stack.Screen
      options={{
        title: "Payment",
        headerBackTitle: "Visits",
        headerRight: () =>
          phase === "paid" ? null : (
            <Text
              onPress={leaveToVisits}
              style={{ color: colors.primary, fontWeight: "600", fontSize: 16 }}
              accessibilityRole="button"
            >
              Close
            </Text>
          ),
      }}
    />
  );

  if (phase === "paid") {
    return (
      <Screen>
        {header}
        <Title>Payment received</Title>
        <Panel>
          <Text style={{ color: colors.ink, fontSize: 16 }}>
            Thank you. Your visit is confirmed and the receipt is on My visits.
          </Text>
        </Panel>
        <Button label="View my visits" onPress={leaveToVisits} />
      </Screen>
    );
  }

  if (phase === "error") {
    return (
      <Screen>
        {header}
        <Title>Payment not finished</Title>
        <Panel>
          <Muted>{error ?? "Something interrupted the payment."}</Muted>
          <Muted>Finish payment within 15 minutes to keep this slot.</Muted>
        </Panel>
        <Button label="Back to my visits" onPress={leaveToVisits} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 8,
          backgroundColor: colors.primarySoft,
        }}
      >
        <Text style={{ color: colors.ink, fontSize: 13 }}>
          Secure payment by Razorpay. Finish within 15 minutes to keep this slot.
        </Text>
      </View>
      {source && cookie ? (
        <WebView
          source={source}
          injectedJavaScriptBeforeContentLoaded={cookieInjection(cookie)}
          onNavigationStateChange={onNavigation}
          onShouldStartLoadWithRequest={(req) => {
            // UPI / wallet apps open outside the WebView.
            if (/^(https?|about|blob|data):/i.test(req.url)) return true;
            void Linking.openURL(req.url).catch(() => null);
            return false;
          }}
          onError={() => {
            setError("The payment page could not load. Check your connection.");
            setPhase("error");
          }}
          setSupportMultipleWindows={false}
          javaScriptCanOpenWindowsAutomatically
          startInLoadingState
          renderLoading={() => (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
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
