import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CampReadingView, EventKind, ReadingFlag } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag } from "@/components/procedures";
import { Button, Muted, Panel } from "@/components/ui";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;

/** Plan K: one icon and colour per kind of event (matches the web). */
export const EVENT_KIND: Record<EventKind, { icon: IconName; hue: Hue }> = {
  camp: { icon: "heart-circle-outline", hue: "teal" },
  talk: { icon: "megaphone-outline", hue: "sky" },
  class: { icon: "people-outline", hue: "lavender" },
};

export const feeLabel = (inr: number) => (inr ? `₹${inr.toLocaleString("en-IN")}` : "Free");

/** Icon beside a line of text. */
export function IconLine({ icon, hue, children }: { icon: IconName; hue: Hue; children: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
      <Ionicons name={icon} size={16} color={hues[hue].ink} style={{ marginTop: 2 }} />
      <Text style={[type.body, { color: colors.ink, flex: 1 }]}>{children}</Text>
    </View>
  );
}

/** Event title block: kind tile beside the title, chips, when and where. */
export function EventHead({
  kind,
  kindLabel,
  title,
  whenLabel,
  where,
  feeInr,
  extra,
}: {
  kind: EventKind;
  kindLabel?: string;
  title: string;
  whenLabel: string;
  where: string;
  feeInr?: number;
  extra?: React.ReactNode;
}) {
  const k = EVENT_KIND[kind] ?? EVENT_KIND.camp;
  return (
    <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
      <IconTile icon={k.icon} hue={k.hue} size={44} />
      <View style={{ flex: 1, gap: 4 }}>
        {kindLabel || feeInr != null || extra ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {kindLabel ? <Tag label={kindLabel} hue={k.hue} /> : null}
            {feeInr != null ? <Tag label={feeLabel(feeInr)} hue={feeInr ? "peach" : "mint"} /> : null}
            {extra}
          </View>
        ) : null}
        <Text style={[type.headline, { color: colors.ink }]}>{title}</Text>
        <IconLine icon="calendar-outline" hue="sky">
          {whenLabel}
        </IconLine>
        <IconLine icon="location-outline" hue="peach">
          {where}
        </IconLine>
      </View>
    </View>
  );
}

/** Coloured tiles for camp readings, with the gentle flag under each value. */
export function ReadingTiles({ r }: { r: CampReadingView }) {
  const flag = (k: ReadingFlag["kind"]) => r.flags.find((f) => f.kind === k);
  const tiles: { icon: IconName; hue: Hue; label: string; value: string; flag?: ReadingFlag }[] = [];
  if (r.systolic != null)
    tiles.push({ icon: "heart-outline", hue: "rose", label: "BP", value: `${r.systolic}/${r.diastolic} mmHg`, flag: flag("bp") });
  if (r.sugar != null)
    tiles.push({
      icon: "water-outline",
      hue: "sky",
      label: `Sugar${r.sugarContextLabel ? ` · ${r.sugarContextLabel.toLowerCase()}` : ""}`,
      value: `${r.sugar} mg/dL`,
      flag: flag("sugar"),
    });
  if (r.bmi != null || r.weightKg != null)
    tiles.push({
      icon: "scale-outline",
      hue: "lavender",
      label: r.bmi != null ? "BMI" : "Weight",
      value: r.bmi != null ? `${r.bmi}${r.weightKg != null ? ` · ${r.weightKg} kg` : ""}` : `${r.weightKg} kg`,
      flag: flag("bmi"),
    });
  return (
    <View style={{ gap: 6 }}>
      {tiles.map((t) => (
        <View
          key={t.label}
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            alignItems: "center",
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 10,
            backgroundColor: colors.panel,
          }}
        >
          <IconTile icon={t.icon} hue={t.hue} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={[type.caption, { color: colors.muted }]}>{t.label}</Text>
            <Text style={[type.headline, { color: colors.ink }]}>{t.value}</Text>
            {t.flag ? (
              <Text style={[type.caption, { color: t.flag.tone === 2 ? hues.peach.ink : hues.amber.ink }]}>
                {t.flag.label}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Patient view of camp readings: calm note, follow-up button, where the readings went. */
export function ReadingPanel({ r, hostName, hostPath }: { r: CampReadingView; hostName: string; hostPath: string }) {
  const flagged = r.flags.length > 0;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Ionicons name="pulse-outline" size={18} color={hues.teal.ink} />
        <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>Readings at the camp</Text>
        {!flagged ? <Tag label="In the usual range" hue="mint" /> : null}
      </View>
      <ReadingTiles r={r} />
      {flagged ? (
        <View style={{ backgroundColor: hues.amber.soft, borderRadius: 14, padding: 12, gap: spacing.sm }}>
          <Text style={[type.body, { color: colors.ink }]}>
            {r.flags.map((f) => f.label).join(", ")}. This is common and often easy to manage. A check with a doctor
            soon is a good idea.
          </Text>
          <Button label="Book a follow-up" onPress={() => openDocbookHref(hostPath, hostName)} compact />
        </View>
      ) : null}
      <Muted>
        {`Taken by ${r.takenByName}. ${
          r.savedToRecord ? "Saved to your health record." : "Not saved to your health record."
        }`}
      </Muted>
    </Panel>
  );
}
