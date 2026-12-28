import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { Button, Muted, Panel, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { colors } from "@/lib/theme";
import { API_ORIGIN, signedInWebUrl } from "@/lib/web-session";

type Phase = "loading" | "paying" | "paid" | "error";

const POLL_MS = 4_000;

function leaveToVisits() {
  router.dismissTo("/(app)/appointments");
}

export default function PayScreen() {
  const { paymentId, trip } = useLocalSearchParams<{
    paymentId: string;
    /** Medical travel: the trip whose coordination fee is paid. No slot is held. */
    trip?: string;
  }>();
  const place = trip ? "your trip page" : "My visits";
  const leave = useCallback(() => {
    if (trip) router.dismissTo(`/trip/${encodeURIComponent(trip)}`);
    else leaveToVisits();
  }, [trip]);
  const [uri, setUri] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);

  const markPaid = useCallback((consultId?: string | null) => {
    if (done.current) return;
    done.current = true;
    // The trip page shows that it is paid.
    if (trip) {
      leave();
      return;
    }
    // Instant consult: go straight to the waiting room.
    if (consultId) {
      router.replace(`/consult/${consultId}`);
      return;
    }
    setPhase("paid");
  }, [trip, leave]);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!paymentId) return;
      const url = await signedInWebUrl(`/pay/${encodeURIComponent(paymentId)}`).catch(() => undefined);
      if (!live) return;
      if (!url) {
        setError(
          url === null
            ? `Your session has ended. Sign in again, then pay on ${place}.`
            : `We couldn't open the payment page. Check your connection and try again on ${place}.`,
        );
        setPhase("error");
        return;
      }
      setUri(url);
      setPhase("paying");
    })();
    return () => {
      live = false;
    };
  }, [paymentId, place]);

  // The webhook marks the payment PAID; poll so we notice even if the page doesn't redirect.
  useEffect(() => {
    if (phase !== "paying" || !paymentId) return;
    let live = true;
    const tick = async () => {
      try {
        const p = await api.getPayment(paymentId);
        if (live && p.status === "PAID") markPaid(p.instantConsultId);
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

  const source = useMemo(() => (uri ? { uri } : null), [uri]);

  function onNavigation(nav: WebViewNavigation) {
    let url: URL;
    try {
      url = new URL(nav.url);
    } catch {
      return;
    }
    if (url.origin !== API_ORIGIN) return;
    if (url.pathname.startsWith("/book/confirmed")) markPaid();
    if (trip && url.pathname.startsWith("/patient/medical-tourism/")) markPaid();
    const consult = /^\/patient\/consults\/([^/?#]+)/.exec(url.pathname);
    if (consult) markPaid(consult[1]);
    // Care plan bought: open the native plan screen.
    if (url.pathname.startsWith("/patient/care-plan") && !done.current) {
      done.current = true;
      router.replace("/care-plan");
      return;
    }
    if (url.pathname === "/login" || url.pathname.startsWith("/login/")) {
      setError(`We couldn't sign you in on the payment page. ${trip ? "" : "Your slot is still held. "}Try again on ${place}.`);
      setPhase("error");
    }
  }

  const header = (
    <Stack.Screen
      options={{
        title: "Payment",
        headerBackTitle: trip ? "Trip" : "Visits",
        headerRight: () =>
          phase === "paid" ? null : (
            <Text
              onPress={leave}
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
          {trip ? null : <Muted>Finish payment within 15 minutes to keep this slot.</Muted>}
        </Panel>
        <Button label={trip ? "Back to my trip" : "Back to my visits"} onPress={leave} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {header}
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 8,
          backgroundColor: colors.primarySoft,
        }}
      >
        <Text style={{ color: colors.ink, fontSize: 13 }}>
          Secure payment by Razorpay.{trip ? "" : " Finish within 15 minutes to keep this slot."}
        </Text>
      </View>
      {source ? (
        <WebView
          source={source}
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
          style={{ flex: 1 }}
        />
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
    </View>
  );
}
