import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import type {
  DoctorDietPlanView,
  DoctorExercisePlanView,
  HomePlanKind,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import {
  KIND_HUE,
  KIND_ICON,
  ProgressBar,
  Tag,
  TagRow,
} from "@/components/home-plans";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { openWebPage } from "@/lib/routes";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Row = {
  id: string;
  kind: HomePlanKind;
  title: string;
  who: string;
  dates: string;
  status: string;
  finished: boolean;
  logged: number;
  elapsed: number;
  totalDays: number;
  lastLogLabel: string | null;
  tags: {
    label: string;
    hue: "rose" | "amber" | "sky" | "mint" | "lavender" | "peach";
  }[];
  note: string | null;
  warn: string | null;
};

function exerciseRow(p: DoctorExercisePlanView): Row {
  const g = p.progress;
  const tags: Row["tags"] = [
    { label: `${p.daysPerWeek} days a week`, hue: "sky" },
    { label: `${p.itemViews.length} exercises`, hue: "lavender" },
  ];
  if (g.firstPain != null && g.lastPain != null)
    tags.push({
      label: `Pain ${g.firstPain} → ${g.lastPain}/10`,
      hue: g.lastPain <= g.firstPain ? "mint" : "amber",
    });
  return {
    id: p.id,
    kind: "exercise",
    title: p.title,
    who: p.forName ? `${p.forName} (via ${p.patientName})` : p.patientName,
    dates: `${p.startsLabel} – ${p.endsLabel}`,
    status: p.status,
    finished: p.finished,
    logged: g.full + g.partly,
    elapsed: g.elapsed,
    totalDays: g.totalDays,
    lastLogLabel: p.lastLogLabel,
    tags,
    note: p.alert?.note ?? null,
    warn: p.alert
      ? `${p.alert.label} on ${p.alert.dayLabel}${p.alert.pain != null ? `: pain ${p.alert.pain}/10` : ""}${p.alert.exercise ? `, "${p.alert.exercise}"` : ""}`
      : null,
  };
}

function dietRow(p: DoctorDietPlanView): Row {
  const g = p.progress;
  const tags: Row["tags"] = [{ label: p.foodTypeLabel, hue: "mint" }];
  if (g.mealsPct != null)
    tags.push({ label: `Meals ${g.mealsPct}%`, hue: "sky" });
  if (g.avgWater != null)
    tags.push({
      label: `Water ${g.avgWater}/${p.waterGlasses}`,
      hue: "lavender",
    });
  if (g.firstWeight != null && g.lastWeight != null && g.weights.length > 1)
    tags.push({ label: `${g.firstWeight} → ${g.lastWeight} kg`, hue: "peach" });
  if (g.slipDays) tags.push({ label: `${g.slipDays} slip days`, hue: "amber" });
  return {
    id: p.id,
    kind: "diet",
    title: p.title,
    who: p.forName ? `${p.forName} (via ${p.patientName})` : p.patientName,
    dates: `${p.startsLabel} – ${p.endsLabel}`,
    status: p.status,
    finished: p.finished,
    logged: g.logged,
    elapsed: g.elapsed,
    totalDays: g.totalDays,
    lastLogLabel: p.lastLogLabel,
    tags,
    note: p.lastNote ? `${p.lastNote.dayLabel}: "${p.lastNote.text}"` : null,
    warn: p.quiet ? "Nothing logged for 3 days" : null,
  };
}

const FILTERS = [
  { value: "active", label: "Running" },
  { value: "alerts", label: "Needs a look" },
  { value: "ended", label: "Ended" },
] as const;

/** Plan L4: the doctor's home exercise and diet plans: who is keeping up, pain or quiet alerts, mark complete or stop. New plans are written on the web. */
export default function DoctorHomePlansScreen() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<HomePlanKind>(
    params.kind === "diet" ? "diet" : "exercise",
  );
  const [filter, setFilter] =
    useState<(typeof FILTERS)[number]["value"]>("active");
  const handle = useErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const data = useLoad<Row[]>(
    async () =>
      kind === "exercise"
        ? (await api.getDoctorExercisePlans()).plans
            .filter((p) => p.sentAt)
            .map(exerciseRow)
        : (await api.getDoctorDietPlans()).plans
            .filter((p) => p.sentAt)
            .map(dietRow),
    [kind],
    { fallback: "Could not load your plans." },
  );
  const rows = (data.data ?? []).filter((r) =>
    filter === "ended"
      ? r.status !== "active" || r.finished
      : filter === "alerts"
        ? r.status === "active" && !r.finished && !!r.warn
        : r.status === "active" && !r.finished,
  );

  function setStatus(r: Row, status: "done" | "stopped") {
    const word =
      status === "done" ? "Mark this plan complete" : "Stop this plan";
    Alert.alert(
      word,
      `${r.title} for ${r.who}. The patient gets a short note.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: status === "done" ? "Mark complete" : "Stop plan",
          style: status === "done" ? "default" : "destructive",
          onPress: async () => {
            setBusy(r.id);
            setError(null);
            try {
              if (r.kind === "exercise")
                await api.setExercisePlanStatus(r.id, status);
              else await api.setDietPlanStatus(r.id, status);
              await data.reload({ silent: true });
            } catch (e) {
              setError(handle(e, "Could not update the plan."));
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Home plans", headerTitle: "Home plans" }}
      />
      <ChipRow
        options={[
          { value: "exercise" as const, label: "Exercises" },
          { value: "diet" as const, label: "Diet" },
        ]}
        value={kind}
        onChange={setKind}
      />
      <ChipRow options={FILTERS} value={filter} onChange={setFilter} />
      <ErrorText>{error}</ErrorText>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
        empty={!!data.data && !rows.length}
        emptyText={
          filter === "alerts"
            ? "No plan needs a look right now."
            : "No plans here yet. You can set a plan from a visit on the web."
        }
      >
        {rows.map((r) => {
          const share = r.elapsed
            ? r.logged / Math.min(r.elapsed, r.totalDays)
            : 0;
          const live = r.status === "active" && !r.finished;
          return (
            <Panel key={r.id} style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon={KIND_ICON[r.kind]} hue={KIND_HUE[r.kind]} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.headline, { color: colors.ink }]}>
                    {r.who}
                  </Text>
                  <Muted>{`${r.title} · ${r.dates}`}</Muted>
                </View>
                {!live ? (
                  <Tag
                    label={
                      r.status === "stopped"
                        ? "Stopped"
                        : r.status === "done"
                          ? "Completed"
                          : "Finished"
                    }
                    hue={r.status === "stopped" ? "rose" : "mint"}
                  />
                ) : null}
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                }}
              >
                <ProgressBar share={share} />
                <Text
                  style={[type.caption, { color: colors.muted }]}
                >{`${r.logged} of ${Math.min(r.elapsed, r.totalDays)} days logged`}</Text>
              </View>
              <TagRow>
                {r.tags.map((t) => (
                  <Tag key={t.label} label={t.label} hue={t.hue} />
                ))}
                {r.lastLogLabel ? (
                  <Tag
                    label={`Last log ${r.lastLogLabel}`}
                    hue="sky"
                    icon="time-outline"
                  />
                ) : null}
              </TagRow>
              {r.warn ? <Notice tone="amber">{r.warn}</Notice> : null}
              {r.note ? (
                <Text style={[type.caption, { color: hues.lavender.ink }]}>
                  {r.note}
                </Text>
              ) : null}
              {live ? (
                <ButtonRow>
                  <Button
                    flex
                    compact
                    variant="ghost"
                    label="Mark complete"
                    loading={busy === r.id}
                    onPress={() => setStatus(r, "done")}
                  />
                  <Button
                    flex
                    compact
                    variant="ghost"
                    label="Stop"
                    disabled={busy === r.id}
                    onPress={() => setStatus(r, "stopped")}
                  />
                </ButtonRow>
              ) : null}
            </Panel>
          );
        })}
      </StateView>
      <Button
        variant="ghost"
        label="Write or edit plans on the web"
        onPress={() =>
          openWebPage(
            kind === "exercise" ? "/doctor/exercises" : "/doctor/diet",
            "Home plans",
          )
        }
      />
    </ScrollScreen>
  );
}
