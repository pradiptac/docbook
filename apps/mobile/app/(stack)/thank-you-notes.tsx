import { useState } from "react";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DoctorThankYous } from "@docbook/api-client";
import {
  LinkButton,
  Muted,
  Notice,
  Panel,
  Pill,
  ScrollScreen,
  StateView,
  ToggleRow,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { colors, hueAt, hues } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const TONES = ["rose", "peach", "lavender", "mint", "sky", "amber"] as const;

/** Doctor: the wall of thank-you notes from patients. */
export default function ThankYouNotesScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DoctorThankYous>(() => api.doctorThankYous(), [], {
    fallback: "Could not load your notes.",
  });
  const [error, setError] = useState<string | null>(null);
  const d = data.data;

  async function toggleProfile(v: boolean) {
    if (!d) return;
    data.setData({ ...d, enabled: v });
    try {
      await api.setShowThankYous(v);
    } catch (err) {
      data.setData(d);
      setError(handle(err, "Could not change the setting."));
    }
  }

  async function toggleHidden(id: string, hidden: boolean) {
    if (!d) return;
    data.setData({
      ...d,
      notes: d.notes.map((n) => (n.id === id ? { ...n, hidden } : n)),
    });
    await api.setThankYouHidden(id, hidden).catch((err) => {
      data.setData(d);
      setError(handle(err, "Could not change the note."));
    });
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Thank-you notes", headerTitle: "Thank-you notes" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            <Panel>
              <ToggleRow
                label="Show notes on my public profile"
                hint={
                  d.enabled
                    ? "Only notes the patient allowed, with a first name and initial at most."
                    : "Off. Only you see these notes."
                }
                value={d.enabled}
                onChange={(v) => void toggleProfile(v)}
              />
            </Panel>
            {error ? <Notice tone="red">{error}</Notice> : null}
            {d.notes.length === 0 ? (
              <Notice tone="rose" icon="heart-outline">
                No notes yet. After a completed visit, patients can send a few
                words of thanks from their visit summary.
              </Notice>
            ) : null}
            {d.notes.map((n, i) => {
              const h = hues[TONES[i % TONES.length] ?? hueAt(i)];
              return (
                <View
                  key={n.id}
                  style={{
                    backgroundColor: h.soft,
                    borderRadius: 16,
                    padding: 14,
                    gap: 8,
                    opacity: n.hidden ? 0.6 : 1,
                  }}
                >
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Ionicons
                      name="chatbox-ellipses-outline"
                      size={16}
                      color={h.ink}
                      style={{ marginTop: 2 }}
                    />
                    <Text
                      style={{ flex: 1, color: colors.ink, lineHeight: 21 }}
                    >
                      {n.body}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <Text style={{ color: colors.ink, fontWeight: "600" }}>
                      {n.from}
                    </Text>
                    <Muted>{formatIstDate(n.at)}</Muted>
                    {n.isNew ? <Pill tone="teal" label="New" /> : null}
                    <View style={{ flex: 1 }} />
                    {n.publicOk ? (
                      <LinkButton
                        label={n.hidden ? "Hidden · show" : "Hide from profile"}
                        tone="muted"
                        onPress={() => void toggleHidden(n.id, !n.hidden)}
                      />
                    ) : (
                      <Pill tone="grey" label="Private" />
                    )}
                  </View>
                </View>
              );
            })}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
