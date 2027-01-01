import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack } from "expo-router";
import type { Goal, GoalKind, GoalsView } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const KIND: Record<
  GoalKind,
  {
    icon:
      "barbell-outline" | "heart-outline" | "water-outline" | "journal-outline" | "footsteps-outline" | "timer-outline";
    hue: Hue;
  }
> = {
  weight: { icon: "barbell-outline", hue: "peach" },
  bp: { icon: "heart-outline", hue: "rose" },
  sugar: { icon: "water-outline", hue: "sky" },
  diary: { icon: "journal-outline", hue: "mint" },
  steps: { icon: "footsteps-outline", hue: "teal" },
  active: { icon: "timer-outline", hue: "peach" },
};

/** Patient: health goals with weekly progress and a streak. */
export default function GoalsScreen() {
  const handle = useErrorHandler();
  const data = useLoad<GoalsView>(() => api.getGoals(), [], {
    fallback: "Could not load your goals.",
  });
  const [kind, setKind] = useState<GoalKind | null>(null);
  const [target, setTarget] = useState("");
  const [target2, setTarget2] = useState("");
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = data.data;
  const free = d?.kinds.filter((k) => !k.taken) ?? [];

  async function create() {
    if (!kind) return;
    setBusy(true);
    setError(null);
    try {
      await api.createGoal({
        kind,
        target: Number(target),
        target2: kind === "bp" ? Number(target2) : null,
        current: kind === "weight" && current ? Number(current) : null,
      });
      setKind(null);
      setTarget("");
      setTarget2("");
      setCurrent("");
      await data.reload();
    } catch (err) {
      setError(handle(err, "Could not set the goal."));
    } finally {
      setBusy(false);
    }
  }

  function end(g: Goal) {
    Alert.alert("End this goal?", g.label, [
      { text: "Keep it", style: "cancel" },
      {
        text: "End goal",
        style: "destructive",
        onPress: () =>
          void api
            .endGoal(g.id)
            .then(() => data.reload())
            .catch((err) => setError(handle(err, "Could not end the goal."))),
      },
    ]);
  }

  const placeholder: Record<GoalKind, string> = {
    weight: "Target weight, kg",
    bp: "Top number, e.g. 130",
    sugar: "Fasting sugar, e.g. 110",
    diary: "Days a week, 1 to 7",
    steps: "Steps a day, e.g. 5000",
    active: "Active minutes a week, e.g. 90",
  };

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Health goals", headerTitle: "Health goals" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            {d.active.length === 0 ? (
              <Notice tone="sky" icon="flag-outline">
                Set one small goal. You will see your progress every week.
              </Notice>
            ) : null}
            {d.active.map((g) => (
              <GoalCard key={g.id} g={g} onEnd={() => end(g)} />
            ))}
            {free.length ? (
              <Panel style={{ gap: 10 }}>
                <TileHeading
                  icon="add-circle-outline"
                  hue="teal"
                  title="New goal"
                />
                <ChipRow
                  wrap
                  options={free.map((k) => ({ value: k.kind, label: k.label }))}
                  value={kind}
                  onChange={setKind}
                />
                {kind ? (
                  <>
                    {kind === "weight" ? (
                      <>
                        <Label>Your weight today (kg)</Label>
                        <Field
                          value={current}
                          onChangeText={setCurrent}
                          keyboardType="decimal-pad"
                          placeholder="e.g. 78"
                        />
                      </>
                    ) : null}
                    <Label>Target</Label>
                    <Field
                      value={target}
                      onChangeText={setTarget}
                      keyboardType="decimal-pad"
                      placeholder={placeholder[kind]}
                    />
                    {kind === "bp" ? (
                      <Field
                        value={target2}
                        onChangeText={setTarget2}
                        keyboardType="number-pad"
                        placeholder="Bottom number, e.g. 85"
                      />
                    ) : null}
                    <ErrorText>{error}</ErrorText>
                    <Button
                      label="Start goal"
                      onPress={() => void create()}
                      loading={busy}
                      disabled={!target}
                    />
                  </>
                ) : null}
              </Panel>
            ) : null}
            {d.ended.length ? (
              <>
                <SectionTitle>Earlier goals</SectionTitle>
                <Panel style={{ gap: 8 }}>
                  {d.ended.map((g) => (
                    <View
                      key={g.id}
                      style={{
                        flexDirection: "row",
                        gap: 10,
                        alignItems: "center",
                      }}
                    >
                      <TileIcon kind={g.kind} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.ink, fontWeight: "600" }}>
                          {g.label}
                        </Text>
                        <Muted>{`${g.achievedAt ? `Reached ${formatIstDate(g.achievedAt)}` : "Ended"}${g.endedAt ? ` · ${formatIstDate(g.endedAt)}` : ""}`}</Muted>
                      </View>
                    </View>
                  ))}
                </Panel>
              </>
            ) : null}
            {!kind ? <ErrorText>{error}</ErrorText> : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function TileIcon({ kind }: { kind: GoalKind }) {
  const k = KIND[kind];
  return (
    <View
      style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        backgroundColor: hues[k.hue].soft,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: hues[k.hue].ink, fontWeight: "700" }}>
        {kind === "bp" ? "BP" : kind[0]!.toUpperCase()}
      </Text>
    </View>
  );
}

function GoalCard({ g, onEnd }: { g: Goal; onEnd: () => void }) {
  const k = KIND[g.kind];
  const hue = hues[k.hue];
  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon={k.icon}
        hue={k.hue}
        title={g.label}
        hint={`Target ${g.targetText}${g.currentText ? ` · now ${g.currentText}` : ""}`}
      />
      <View
        style={{
          height: 10,
          borderRadius: 999,
          backgroundColor: hue.soft,
          overflow: "hidden",
        }}
        accessibilityLabel={`Progress ${g.progress}%`}
      >
        <View
          style={{
            width: `${Math.max(3, g.progress)}%`,
            height: "100%",
            backgroundColor: hue.ink,
          }}
        />
      </View>
      <Muted>{g.hint}</Muted>
      <View
        style={{ flexDirection: "row", gap: 4 }}
        accessibilityLabel={`${g.weeks.filter((w) => w.met).length} of ${g.weeks.length} weeks met`}
      >
        {g.weeks.map((w) => (
          <View
            key={w.start}
            style={{
              flex: 1,
              height: 8,
              borderRadius: 4,
              backgroundColor: w.met ? hues.mint.ink : colors.border,
            }}
          />
        ))}
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text
          style={{
            color: g.onTrack ? hues.mint.ink : hues.amber.ink,
            fontWeight: "600",
          }}
        >
          {g.achievedAt
            ? "Goal reached"
            : g.streak
              ? `${g.streak} week${g.streak === 1 ? "" : "s"} in a row`
              : g.onTrack
                ? "On track"
                : "Keep going"}
        </Text>
        <LinkButton label="End goal" tone="muted" onPress={onEnd} />
      </View>
    </Panel>
  );
}
