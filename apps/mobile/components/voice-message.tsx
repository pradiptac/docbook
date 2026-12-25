import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import type { VisitVoiceView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Muted, Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { API_BASE_URL } from "@/lib/config";
import { formatCalendarDate } from "@/lib/format";
import { colors, hues, spacing, type } from "@/lib/theme";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Player({ appointmentId, voice, cookie, onFirstPlay }: {
  appointmentId: string;
  voice: VisitVoiceView;
  cookie: string;
  onFirstPlay: () => void;
}) {
  const player = useAudioPlayer({
    uri: `${API_BASE_URL}${api.visitVoicePath(appointmentId)}?v=${encodeURIComponent(voice.createdAt)}`,
    headers: { Cookie: cookie },
  });
  const status = useAudioPlayerStatus(player);
  const total = status.duration > 0 ? status.duration : voice.durationSec;
  const pct = total > 0 ? Math.min(100, (status.currentTime / total) * 100) : 0;

  function toggle() {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (total > 0 && status.currentTime >= total - 0.2)) void player.seekTo(0);
    player.play();
    onFirstPlay();
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={status.playing ? "Pause voice message" : "Play voice message"}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: pressed ? colors.primaryPressed : colors.primary,
          alignItems: "center",
          justifyContent: "center",
        })}
      >
        <Ionicons name={status.playing ? "pause" : "play"} size={22} color={colors.onPrimary} />
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: hues.lavender.soft, overflow: "hidden" }}>
          <View style={{ width: `${pct}%`, height: "100%", backgroundColor: hues.lavender.ink }} />
        </View>
        <Text style={[type.caption, { color: colors.muted, fontVariant: ["tabular-nums"] }]}>
          {status.isBuffering && !status.playing ? "Loading…" : `${clock(status.currentTime)} / ${clock(total)}`}
        </Text>
      </View>
    </View>
  );
}

/** Plan G3: the doctor's voice message on a visit (renders nothing when there is none). */
export function VisitVoiceMessage({ appointmentId, doctorName }: { appointmentId: string; doctorName: string }) {
  const [voice, setVoice] = useState<VisitVoiceView | null>(null);
  const [cookie, setCookie] = useState<string | null>(null);
  const [heard, setHeard] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([api.getVisitVoice(appointmentId), authClient.getCookie().catch(() => "")])
      .then(([r, c]) => {
        if (!live) return;
        setVoice(r.voice);
        setHeard(!!r.voice?.heardAt);
        setCookie(c || "");
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [appointmentId]);

  if (!voice || cookie === null) return null;

  function firstPlay() {
    if (heard) return;
    setHeard(true);
    api.markVoiceHeard(appointmentId).catch(() => undefined);
  }

  return (
    <Panel style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile icon="mic-outline" hue="lavender" />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Text style={[type.headline, { color: colors.ink }]}>Voice message from {doctorName}</Text>
            {!heard ? (
              <Text
                style={[
                  type.caption,
                  {
                    color: hues.peach.ink,
                    backgroundColor: hues.peach.soft,
                    borderRadius: 999,
                    paddingHorizontal: 8,
                    overflow: "hidden",
                  },
                ]}
              >
                New
              </Text>
            ) : null}
          </View>
          <Muted>
            Recorded for you at your visit · {formatCalendarDate(voice.date, { weekday: false })}
          </Muted>
        </View>
      </View>
      <Player appointmentId={appointmentId} voice={voice} cookie={cookie} onFirstPlay={firstPlay} />
    </Panel>
  );
}
