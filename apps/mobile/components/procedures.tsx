import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  ClinicProceduresView,
  ProcedureCalendarItem,
  ProcedureOutcomesView,
  ProcedureRecoveringItem,
  ProcedureStepKind,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Muted, Panel, SectionTitle } from "@/components/ui";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;

/** Plan J: one icon and colour per getting-ready step kind (matches the web). */
export const STEP_KIND: Record<ProcedureStepKind, { icon: IconName; hue: Hue; label: string }> = {
  food: { icon: "restaurant-outline", hue: "peach", label: "Food" },
  drink: { icon: "water-outline", hue: "sky", label: "Drinks" },
  medicine: { icon: "medkit-outline", hue: "lavender", label: "Medicines" },
  bring: { icon: "bag-handle-outline", hue: "teal", label: "Bring" },
  companion: { icon: "people-outline", hue: "mint", label: "Companion" },
  other: { icon: "checkbox-outline", hue: "amber", label: "Other" },
};

export function painHue(pain: number, warn = false): Hue {
  if (warn) return "rose";
  return pain <= 3 ? "mint" : pain <= 6 ? "amber" : "peach";
}

/** Small coloured pill. */
export function Tag({ label, hue }: { label: string; hue: Hue | "grey" }) {
  const h = hue === "grey" ? { ink: colors.muted, soft: colors.border } : hues[hue];
  return (
    <Text
      style={[
        type.caption,
        {
          color: h.ink,
          backgroundColor: h.soft,
          borderRadius: 999,
          paddingHorizontal: 8,
          paddingVertical: 2,
          overflow: "hidden",
          fontWeight: "600",
          alignSelf: "flex-start",
        },
      ]}
    >
      {label}
    </Text>
  );
}

/** Pain by day as small coloured tiles. */
export function PainStrip({
  pains,
  label = (d) => `D${d}`,
}: {
  pains: { day: number; pain: number; warn: boolean }[];
  label?: (day: number) => string;
}) {
  return (
    <View
      style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
      accessibilityLabel={`Pain by day: ${pains.map((p) => `day ${p.day} ${p.pain} of 10`).join(", ")}`}
    >
      {pains.map((p) => {
        const h = hues[painHue(p.pain, p.warn)];
        return (
          <View
            key={p.day}
            style={{
              backgroundColor: h.soft,
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 4,
              alignItems: "center",
            }}
          >
            <Text style={[type.caption, { color: h.ink, fontSize: 11 }]}>{label(p.day)}</Text>
            <Text style={[type.caption, { color: h.ink, fontWeight: "700" }]}>{p.pain}/10</Text>
          </View>
        );
      })}
    </View>
  );
}

const DAY = 86400_000;
const IST = 330 * 60_000;
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const istKey = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
const ddmm = (key: string, year = false) => {
  const [y, m, d] = key.split("-");
  return year ? `${d}/${m}/${y}` : `${d}/${m}`;
};
export function istClock(iso: string) {
  const d = new Date(new Date(iso).getTime() + IST);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Plan J3: the next 14 days as tiles; tap a day to see who is booked in. */
export function ProcedureCalendar({
  items,
  showDoctor = false,
  onOpen,
}: {
  items: ProcedureCalendarItem[];
  showDoctor?: boolean;
  onOpen?: (id: string) => void;
}) {
  const [now] = useState(() => Date.now());
  const days = Array.from({ length: 14 }, (_, i) => {
    const key = istKey(now + i * DAY);
    return {
      key,
      label: i === 0 ? "Today" : WEEKDAY[new Date(now + i * DAY + IST).getUTCDay()]!,
      items: items.filter((p) => istKey(new Date(p.at).getTime()) === key),
    };
  });
  const lastKey = days[13]!.key;
  const later = items.filter((p) => istKey(new Date(p.at).getTime()) > lastKey).length;
  const [picked, setPicked] = useState(() => days.find((d) => d.items.length)?.key ?? days[0]!.key);
  const day = days.find((d) => d.key === picked) ?? days[0]!;
  const total = days.reduce((n, d) => n + d.items.length, 0);

  return (
    <Panel style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <IconTile icon="calendar-outline" hue="peach" size={32} />
        <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>Next 14 days</Text>
        <Muted>{total ? `${total} procedure${total === 1 ? "" : "s"}` : "Nothing booked"}</Muted>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {days.map((d) => {
          const on = d.key === picked;
          return (
            <Pressable
              key={d.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${d.label} ${ddmm(d.key, true)}, ${d.items.length} procedures`}
              onPress={() => setPicked(d.key)}
              style={{
                width: "12.8%",
                minWidth: 40,
                alignItems: "center",
                paddingVertical: 6,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: on ? hues.teal.ink : colors.border,
                backgroundColor: on ? hues.teal.soft : colors.panel,
              }}
            >
              <Text style={{ fontSize: 10, color: colors.muted }}>{d.label}</Text>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.ink }}>{ddmm(d.key)}</Text>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: d.items.length ? hues.peach.ink : colors.muted,
                }}
              >
                {d.items.length || "·"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Muted>{ddmm(day.key, true)}</Muted>
      {day.items.length ? (
        day.items.map((p) => {
          const ready = p.total > 0 && p.checked === p.total;
          return (
            <Pressable
              key={p.id}
              disabled={!onOpen}
              onPress={() => onOpen?.(p.id)}
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                backgroundColor: colors.bg,
                borderRadius: 12,
                padding: spacing.sm,
              }}
            >
              <View
                style={{
                  backgroundColor: p.status === "done" ? hues.mint.soft : hues.sky.soft,
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 6,
                  alignSelf: "flex-start",
                }}
              >
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: p.status === "done" ? hues.mint.ink : hues.sky.ink }}
                >
                  {istClock(p.at)}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.body, { color: colors.ink, fontWeight: "600" }]}>{p.title}</Text>
                <Muted>
                  {p.patient}
                  {showDoctor ? ` · ${p.doctor}` : ""}
                  {p.place ? ` · ${p.place}` : ""}
                </Muted>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                  {p.total ? (
                    <Tag label={`${p.checked} of ${p.total} steps ticked`} hue={ready ? "mint" : "amber"} />
                  ) : null}
                  <Tag label={p.read ? "Sheet read" : "Sheet not read yet"} hue={p.read ? "lavender" : "grey"} />
                </View>
              </View>
            </Pressable>
          );
        })
      ) : (
        <Muted>No procedures on this day.</Muted>
      )}
      {later ? <Muted>{`${later} more after ${ddmm(lastKey, true)}.`}</Muted> : null}
    </Panel>
  );
}

const pct = (n: number | null) => (n == null ? "–" : `${n}%`);

function Stat({ icon, hue, label, value, sub }: { icon: IconName; hue: Hue; label: string; value: string; sub?: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "flex-start",
        backgroundColor: colors.bg,
        borderRadius: 12,
        padding: spacing.sm,
        width: "48.5%",
        flexGrow: 1,
      }}
    >
      <IconTile icon={icon} hue={hue} size={32} />
      <View style={{ flex: 1 }}>
        <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
        <Text style={[type.headline, { color: colors.ink }]}>{value}</Text>
        {sub ? <Text style={[type.caption, { color: colors.muted, fontSize: 11 }]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

function Rows({ title, head, rows }: { title: string; head: string[]; rows: string[][] }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={[type.caption, { color: colors.ink, fontWeight: "700" }]}>{title}</Text>
      <View style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 4 }}>
        {head.map((h, i) => (
          <Text
            key={h}
            style={[type.caption, { color: colors.muted, flex: i ? 1 : 2.2, textAlign: i ? "right" : "left" }]}
          >
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r) => (
        <View key={r[0]} style={{ flexDirection: "row", paddingVertical: 4 }}>
          {r.map((c, i) => (
            <Text
              key={i}
              style={[
                type.caption,
                { color: colors.ink, flex: i ? 1 : 2.2, textAlign: i ? "right" : "left", fontWeight: i ? "400" : "600" },
              ]}
            >
              {c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Plan J3: outcome numbers for the last 90 days. */
export function ProcedureOutcomes({
  o,
  byDoctor,
}: {
  o: ProcedureOutcomesView;
  byDoctor?: ClinicProceduresView["byDoctor"];
}) {
  return (
    <>
      <SectionTitle>{`Outcomes, last ${o.days} days`}</SectionTitle>
      <Panel style={{ gap: spacing.sm }}>
        {o.total < o.minSample ? (
          <Muted>{`Fewer than ${o.minSample} procedures so far, so treat these numbers as early.`}</Muted>
        ) : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Stat
            icon="calendar-outline"
            hue="peach"
            label="Procedures done"
            value={String(o.total)}
            sub={o.cancelled ? `${o.cancelled} cancelled` : undefined}
          />
          <Stat icon="book-outline" hue="lavender" label="Read the sheet" value={pct(o.readPct)} />
          <Stat icon="list-outline" hue="amber" label="Steps ticked" value={pct(o.readyPct)} sub="Average per patient" />
          <Stat
            icon="chatbubble-ellipses-outline"
            hue="sky"
            label="Checked in after"
            value={pct(o.checkedInPct)}
            sub={o.checkinDaysPct != null ? `${o.checkinDaysPct}% of days answered` : undefined}
          />
          <Stat
            icon="warning-outline"
            hue="rose"
            label="Had a warning sign"
            value={pct(o.warnPct)}
            sub={o.warned ? `${o.warned} patient${o.warned === 1 ? "" : "s"}` : undefined}
          />
          <Stat
            icon="medkit-outline"
            hue="mint"
            label="Follow-up kept"
            value={pct(o.followUp.pct)}
            sub={o.followUp.due ? `${o.followUp.kept} of ${o.followUp.due} due` : "None due yet"}
          />
          <Stat
            icon="trending-down-outline"
            hue="teal"
            label="Pain, first to last"
            value={o.pain ? `${o.pain.first} → ${o.pain.last}` : "–"}
            sub={o.pain ? `Out of 10, ${o.pain.n} patient${o.pain.n === 1 ? "" : "s"}` : "Needs two check-ins"}
          />
        </View>
        {o.byProcedure.length ? (
          <Rows
            title="By procedure"
            head={["Procedure", "Done", "Warning", "Follow-up"]}
            rows={o.byProcedure.map((r) => [r.label, String(r.count), pct(r.warnPct), pct(r.followUpPct)])}
          />
        ) : null}
        {byDoctor?.length ? (
          <Rows
            title="By doctor"
            head={["Doctor", "Done", "Checked in", "Warning", "Follow-up"]}
            rows={byDoctor.map((r) => [
              r.doctor,
              String(r.total),
              pct(r.checkedInPct),
              pct(r.warnPct),
              pct(r.followUpPct),
            ])}
          />
        ) : null}
      </Panel>
    </>
  );
}

/** Plan J3 (clinic): one patient in recovery, summary only. */
export function RecoveringRow({ r }: { r: ProcedureRecoveringItem }) {
  return (
    <Panel style={{ gap: 6, ...(r.warnings ? { borderColor: hues.rose.ink, borderLeftWidth: 4 } : null) }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile icon="pulse-outline" hue="rose" size={32} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.body, { color: colors.ink, fontWeight: "600" }]}>
            {r.patient} · {r.title}
          </Text>
          <Muted>
            {`${r.doctor} · day ${r.day} of ${r.days} · ${r.checkedToday ? "checked in today" : "no check-in today yet"}`}
          </Muted>
          {r.lastWarning ? (
            <Text style={[type.caption, { color: hues.rose.ink, fontWeight: "600" }]}>
              {`${r.lastWarning.reasons.join(", ")} on ${r.lastWarning.date} (doctor alerted)`}
            </Text>
          ) : null}
        </View>
      </View>
      {r.pains.length ? <PainStrip pains={r.pains} /> : null}
    </Panel>
  );
}
