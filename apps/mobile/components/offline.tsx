import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Network from "expo-network";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Muted, Screen, Title, type IconName } from "@/components/ui";
import { formatIstShort, istYmdOf, istIsoDate } from "@/lib/format";
import { dismissOutboxFailures, useOutbox } from "@/lib/outbox";
import { useSession } from "@/lib/session";
import { colors, hues, type Hue } from "@/lib/theme";

/** True while the phone itself reports no connection. */
export function useDeviceOffline() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    let live = true;
    void Network.getNetworkStateAsync()
      .then((s) => live && setOff(s.isConnected === false || s.isInternetReachable === false))
      .catch(() => null);
    const sub = Network.addNetworkStateListener((s) => setOff(s.isConnected === false || s.isInternetReachable === false));
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return off;
}

function NoteRow({ hue, icon, title, body, onClose }: { hue: Hue; icon: IconName; title: string; body?: string; onClose?: () => void }) {
  const h = hues[hue];
  return (
    <View
      accessibilityRole="text"
      style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: h.soft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}
    >
      <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: "#ffffffaa", alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={16} color={h.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: h.ink, fontWeight: "700", fontSize: 14 }}>{title}</Text>
        {body ? <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 18 }}>{body}</Text> : null}
      </View>
      {onClose ? (
        <Pressable onPress={onClose} accessibilityLabel="Dismiss" hitSlop={10}>
          <Ionicons name="close" size={18} color={h.ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Plan H3: on screens kept for offline use, says the details are the copy
 * saved on this phone and when, and warns when today's doses come from an
 * earlier day.
 */
export function SavedCopyNote({ savedAt, daily = false }: { savedAt: string | null; daily?: boolean }) {
  if (!savedAt) return null;
  const old = daily && istYmdOf(savedAt) !== istIsoDate(0);
  return (
    <NoteRow
      hue="amber"
      icon="cloud-offline-outline"
      title={`Saved copy from ${formatIstShort(savedAt)}`}
      body={
        old
          ? "This list is from an earlier day. Ticks you make now are kept on your phone and sent when you're back online."
          : "No connection right now. This is what was on your phone last time; it updates when you're back online."
      }
    />
  );
}

/** Actions waiting for signal, and any the server would not take. */
export function OutboxNote() {
  const { pending, failed } = useOutbox();
  if (!pending.length && !failed.length) return null;
  return (
    <View style={{ gap: 8 }}>
      {pending.length ? (
        <NoteRow
          hue="sky"
          icon="time-outline"
          title={`${pending.length} change${pending.length === 1 ? "" : "s"} waiting to send`}
          body={`${pending
            .slice(0, 3)
            .map((p) => p.label)
            .join(", ")}${pending.length > 3 ? " …" : ""}. Saved on your phone; sent automatically when you're back online.`}
        />
      ) : null}
      {failed.length ? (
        <NoteRow
          hue="rose"
          icon="alert-circle-outline"
          title="Some changes could not be saved"
          body={failed.map((f) => `${f.label}: ${f.reason}`).join("\n")}
          onClose={() => void dismissOutboxFailures()}
        />
      ) : null}
    </View>
  );
}

/** Shown when a stored session exists but the server can't be reached yet. */
export function OfflineScreen() {
  const { refresh } = useSession();
  return (
    <Screen style={{ justifyContent: "center" }}>
      <Title>You're offline</Title>
      <Muted>
        You're still signed in. We'll reconnect to DoctorX automatically when
        your connection is back.
      </Muted>
      <Button label="Try again" variant="ghost" onPress={() => void refresh()} />
    </Screen>
  );
}

/** Slim, calm notice while working from the last saved account details. */
export function OfflineBanner() {
  const { offline: sessionOffline, me } = useSession();
  const deviceOffline = useDeviceOffline();
  const { pending } = useOutbox();
  const insets = useSafeAreaInsets();
  const offline = sessionOffline || deviceOffline;
  if (!offline || !me) return null;
  // Sits above the tab headers, which drop their own status-bar inset meanwhile.
  return (
    <View
      style={{
        backgroundColor: colors.primarySoft,
        paddingHorizontal: 16,
        paddingTop: insets.top + 6,
        paddingBottom: 6,
      }}
      accessibilityRole="alert"
    >
      <Text style={{ color: colors.ink, fontSize: 13 }}>
        {"You're offline. Prescriptions, medicines, your emergency card and upcoming visits still open from your phone."}
        {pending.length ? ` ${pending.length} change${pending.length === 1 ? "" : "s"} will send when you're back online.` : ""}
      </Text>
    </View>
  );
}
