import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Button,
  ErrorText,
  Muted,
  Notice,
  Panel,
  Pill,
  Screen,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatIstTime, minuteLabel } from "@/lib/format";
import { colors, hues } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Check in when you arrive at the clinic and out when you leave. */
export default function AttendanceScreen() {
  const handle = useErrorHandler();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const me = useLoad(() => api.getMyAttendance(), [], {
    fallback: "Could not load your day.",
  });
  const a = me.data;

  async function act(action: "in" | "out") {
    setBusy(true);
    setError(null);
    try {
      await api.checkInOut(action);
      await me.reload();
    } catch (err) {
      setError(handle(err, "Could not save."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={me.refreshing}
            onRefresh={() => void me.reload()}
          />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        <StateView
          loading={me.loading}
          error={me.error}
          onRetry={() => void me.reload()}
        >
          {a ? (
            <Panel style={{ gap: 10 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: hues.teal.soft,
                  }}
                >
                  <Ionicons
                    name="finger-print-outline"
                    size={22}
                    color={hues.teal.ink}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>
                    {dayChipLabel(a.date)}
                  </Text>
                  <Muted>
                    {a.shifts.length
                      ? `Shift ${a.shifts.map((s) => `${minuteLabel(s.startMin)} – ${minuteLabel(s.endMin)}`).join(", ")}`
                      : "No shift on the roster today"}
                  </Muted>
                </View>
                {a.checkOutAt ? (
                  <Pill label="Done" tone="mint" />
                ) : a.checkInAt ? (
                  <Pill label="Checked in" tone="sky" />
                ) : null}
              </View>
              {a.checkInAt ? (
                <Muted>
                  In at {formatIstTime(a.checkInAt)}
                  {a.checkOutAt
                    ? ` · out at ${formatIstTime(a.checkOutAt)}`
                    : ""}
                </Muted>
              ) : null}
              <ErrorText>{error}</ErrorText>
              {!a.checkInAt ? (
                <Button
                  label="Check in"
                  loading={busy}
                  onPress={() => void act("in")}
                />
              ) : !a.checkOutAt ? (
                <Button
                  label="Check out"
                  variant="ghost"
                  loading={busy}
                  onPress={() => void act("out")}
                />
              ) : null}
            </Panel>
          ) : null}
          <Notice tone="grey" icon="information-circle-outline">
            The owner sees the team against the roster in Attendance on the web.
          </Notice>
        </StateView>
      </ScrollView>
    </Screen>
  );
}
