import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  fillQuickReply,
  type MorningBrief,
  type QuickReply,
} from "@docbook/api-client";
import { Muted, Panel, ToggleRow, type IconName } from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { formatIstTime } from "@/lib/format";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, type Hue } from "@/lib/theme";

const INBOX: Record<
  MorningBrief["inbox"][number]["key"],
  { icon: IconName; hue: Hue }
> = {
  worse: { icon: "sad-outline", hue: "rose" },
  messages: { icon: "chatbubbles-outline", hue: "sky" },
  reports: { icon: "document-attach-outline", hue: "teal" },
  refills: { icon: "repeat-outline", hue: "mint" },
  opinions: { icon: "document-text-outline", hue: "lavender" },
  reviews: { icon: "star-outline", hue: "amber" },
};

/** Doctor home: today at a glance, who needs a look first, and what is waiting. */
export function MorningBriefCard() {
  const [b, setB] = useState<MorningBrief | null>(null);

  useEffect(() => {
    let live = true;
    api
      .morningBrief()
      .then((r) => live && setB(r))
      .catch(() => null);
    return () => {
      live = false;
    };
  }, []);

  async function toggle(v: boolean) {
    if (!b) return;
    setB({ ...b, enabled: v });
    await api.setMorningBrief(v).catch(() => setB({ ...b }));
  }

  if (!b) return null;
  const span =
    b.firstAt && b.lastAt
      ? `${formatIstTime(b.firstAt)} to ${formatIstTime(b.lastAt)}`
      : null;
  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="sunny-outline"
        hue="amber"
        title="Your morning brief"
        hint={
          b.visits
            ? [
                `${b.visits} visit${b.visits === 1 ? "" : "s"}`,
                b.video ? `${b.video} by video` : null,
                b.newPatients ? `${b.newPatients} new` : null,
                span,
              ]
                .filter(Boolean)
                .join(" · ")
            : "No visits booked today."
        }
      />
      {b.attention.length ? (
        <View style={{ gap: 6 }}>
          <Text
            style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}
          >
            Look at first
          </Text>
          {b.attention.slice(0, 4).map((a) => (
            <Pressable
              key={a.appointmentId}
              onPress={() =>
                openDocbookHref(
                  `/doctor/prep#${a.appointmentId}`,
                  "Prepare for the day",
                )
              }
              accessibilityRole="button"
              style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
            >
              <Ionicons
                name="alert-circle-outline"
                size={16}
                color={hues.peach.ink}
                style={{ marginTop: 2 }}
              />
              <Text style={{ flex: 1, color: colors.ink }}>
                <Text
                  style={{ fontWeight: "600" }}
                >{`${formatIstTime(a.at)} ${a.patient}`}</Text>
                {` · ${a.reasons.join(", ")}`}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {b.inbox.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {b.inbox.map((i) => {
            const t = INBOX[i.key];
            return (
              <Pressable
                key={i.key}
                onPress={() => openDocbookHref(i.href, i.label)}
                accessibilityRole="button"
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: hues[t.hue].soft,
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                }}
              >
                <Ionicons name={t.icon} size={14} color={hues[t.hue].ink} />
                <Text
                  style={{
                    color: hues[t.hue].ink,
                    fontWeight: "600",
                    fontSize: 13,
                  }}
                >{`${i.count} ${i.label}`}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Muted>Nothing waiting in your inbox.</Muted>
      )}
      <ToggleRow
        label="7 am notice"
        hint="A short summary each morning on visit days."
        value={b.enabled}
        onChange={(v) => void toggle(v)}
      />
    </Panel>
  );
}

/** "Quick reply" button that fills a saved reply into the message box. */
export function QuickReplyPicker({
  patient,
  doctor,
  onPick,
}: {
  patient?: string | null;
  doctor?: string | null;
  onPick: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<QuickReply[] | null>(null);

  async function show() {
    setOpen(true);
    if (!replies) {
      const r = await api.quickReplies().catch(() => null);
      setReplies(r?.replies ?? []);
    }
  }

  function pick(r: QuickReply) {
    onPick(fillQuickReply(r.body, { patient, doctor }));
    setOpen(false);
    void api.recordQuickReplyUse(r.id).catch(() => null);
  }

  return (
    <>
      <Pressable
        onPress={() => void show()}
        accessibilityRole="button"
        accessibilityLabel="Quick reply"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          alignSelf: "flex-start",
          paddingVertical: 6,
        }}
      >
        <Ionicons name="flash-outline" size={16} color={hues.amber.ink} />
        <Text style={{ color: hues.amber.ink, fontWeight: "600" }}>
          Quick reply
        </Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(15,42,40,0.35)" }}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close"
        />
        <View
          style={{
            backgroundColor: colors.panel,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "70%",
            padding: 16,
            gap: 8,
          }}
        >
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 17 }}>
            Quick replies
          </Text>
          {replies === null ? <Muted>Loading…</Muted> : null}
          {replies && replies.length === 0 ? (
            <Muted>
              No saved replies yet. Add them under More → Quick replies.
            </Muted>
          ) : null}
          <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
            {replies?.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => pick(r)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 12,
                  padding: 12,
                  gap: 4,
                  backgroundColor: pressed ? colors.bg : colors.panel,
                })}
              >
                <Text style={{ color: colors.ink, fontWeight: "600" }}>
                  {r.title}
                </Text>
                <Text style={{ color: colors.muted }} numberOfLines={2}>
                  {fillQuickReply(r.body, { patient, doctor })}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
