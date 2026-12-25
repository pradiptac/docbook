import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  ChildHealth,
  ChildList,
  GrowthMeasure,
  MilestoneDomain,
} from "@docbook/api-client";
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
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import {
  Badge,
  DateInput,
  IconTile,
  StatTile,
  dmy,
} from "@/components/life-stage";
import { api } from "@/lib/api";
import { istIsoDate } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan F1: a child's growth (WHO percentiles), milestones and vaccines. */

const MEASURE: Record<
  GrowthMeasure,
  {
    label: string;
    unit: string;
    icon: "scale-outline" | "resize-outline" | "ellipse-outline";
    hue: Hue;
  }
> = {
  weight: { label: "Weight", unit: "kg", icon: "scale-outline", hue: "teal" },
  height: { label: "Height", unit: "cm", icon: "resize-outline", hue: "sky" },
  head: { label: "Head", unit: "cm", icon: "ellipse-outline", hue: "lavender" },
};

const DOMAIN: Record<
  MilestoneDomain,
  {
    label: string;
    hue: Hue;
    icon:
      | "happy-outline"
      | "chatbubble-ellipses-outline"
      | "walk-outline"
      | "bulb-outline";
  }
> = {
  social: { label: "Social", hue: "rose", icon: "happy-outline" },
  talk: { label: "Talking", hue: "sky", icon: "chatbubble-ellipses-outline" },
  move: { label: "Moving", hue: "mint", icon: "walk-outline" },
  think: { label: "Thinking", hue: "amber", icon: "bulb-outline" },
};

function ordinal(n: number) {
  const r = Math.round(n);
  const s =
    r % 100 >= 11 && r % 100 <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[r % 10] ??
        "th");
  return `${r}${s}`;
}

/** Where the latest reading sits among children of the same age and sex. */
function PercentileTrack({
  percentile,
  hue,
}: {
  percentile: number;
  hue: Hue;
}) {
  const bands = [3, 15, 50, 85, 97];
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          height: 10,
          borderRadius: 999,
          backgroundColor: hues.mint.soft,
          overflow: "hidden",
          flexDirection: "row",
        }}
      >
        <View style={{ width: "3%", backgroundColor: hues.amber.soft }} />
        <View style={{ flex: 1 }} />
        <View style={{ width: "3%", backgroundColor: hues.amber.soft }} />
      </View>
      <View
        style={{
          position: "absolute",
          left: `${Math.max(1, Math.min(99, percentile))}%`,
          top: -3,
          marginLeft: -8,
        }}
      >
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: hues[hue].ink,
            borderWidth: 2,
            borderColor: colors.panel,
          }}
        />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {bands.map((b) => (
          <Text key={b} style={{ color: colors.muted, fontSize: 10 }}>
            {ordinal(b)}
          </Text>
        ))}
      </View>
    </View>
  );
}

function GrowthCard({ child }: { child: ChildHealth }) {
  return (
    <Panel style={{ gap: 12 }}>
      <TileHeading
        icon="trending-up-outline"
        hue="teal"
        title="Growth"
        hint="Compared with WHO growth standards for the same age and sex."
      />
      {!child.sex ? (
        <Notice tone="amber">
          Choose girl or boy above to see percentiles.
        </Notice>
      ) : null}
      {(Object.keys(MEASURE) as GrowthMeasure[]).map((m) => {
        const g = child.growth[m];
        const look = MEASURE[m];
        if (!g.available && !g.latest) return null;
        return (
          <View key={m} style={{ gap: 6 }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <IconTile icon={look.icon} hue={look.hue} size={30} />
              <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>
                {look.label}
              </Text>
              <Text style={{ color: colors.ink, fontWeight: "600" }}>
                {g.latest ? `${g.latest.value} ${look.unit}` : "No reading yet"}
              </Text>
            </View>
            {g.latest?.percentile != null ? (
              <>
                <PercentileTrack
                  percentile={g.latest.percentile}
                  hue={look.hue}
                />
                <Muted>{`${ordinal(g.latest.percentile)} percentile on ${dmy(g.latest.on)}`}</Muted>
              </>
            ) : null}
            {g.flags.map((f) => (
              <Notice key={f.text} tone={f.tone === "watch" ? "amber" : "grey"}>
                {f.text}
              </Notice>
            ))}
          </View>
        );
      })}
    </Panel>
  );
}

function AddReading({
  child,
  onSaved,
}: {
  child: ChildHealth;
  onSaved: (c: ChildHealth) => void;
}) {
  const handle = useErrorHandler();
  const [on, setOn] = useState(istIsoDate());
  const [w, setW] = useState("");
  const [h, setH] = useState("");
  const [hc, setHc] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.addGrowthMeasurement(child.key, {
          measuredOn: on,
          weightKg: num(w),
          heightCm: num(h),
          headCm: num(hc),
        }),
      );
      setW("");
      setH("");
      setHc("");
    } catch (err) {
      setError(handle(err, "Could not save the reading."));
    } finally {
      setBusy(false);
    }
  }

  const bad = [w, h, hc].some((s) => s.trim() && !Number.isFinite(num(s)));
  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading
        icon="add-circle-outline"
        hue="peach"
        title="Add a reading"
        hint="From home scales, or the numbers on the clinic card."
      />
      <Label>Measured on</Label>
      <DateInput
        value={on}
        onChange={setOn}
        min={child.dob}
        max={istIsoDate()}
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          { label: "Weight (kg)", v: w, set: setW },
          { label: "Height (cm)", v: h, set: setH },
          { label: "Head (cm)", v: hc, set: setHc },
        ].map((f) => (
          <View key={f.label} style={{ flex: 1, gap: 4 }}>
            <Label>{f.label}</Label>
            <Field
              value={f.v}
              onChangeText={(t) =>
                f.set(t.replace(/[^0-9.,]/g, "").slice(0, 6))
              }
              keyboardType="decimal-pad"
            />
          </View>
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
      <Button
        label="Save reading"
        onPress={() => void save()}
        loading={busy}
        disabled={!on || bad || !(w.trim() || h.trim() || hc.trim())}
      />
    </Panel>
  );
}

function Readings({
  child,
  onChange,
}: {
  child: ChildHealth;
  onChange: (c: ChildHealth) => void;
}) {
  const handle = useErrorHandler();
  if (!child.measurements.length) return null;
  return (
    <Panel style={{ gap: 6 }}>
      <TileHeading icon="list-outline" hue="sky" title="Readings" />
      {child.measurements.slice(0, 12).map((r) => (
        <View
          key={r.id}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingVertical: 4,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor:
                r.source === "doctor" ? hues.lavender.ink : hues.teal.ink,
            }}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontWeight: "600" }}>
              {dmy(r.measuredOn)}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {[
                r.weightKg != null ? `${r.weightKg} kg` : null,
                r.heightCm != null ? `${r.heightCm} cm` : null,
                r.headCm != null ? `head ${r.headCm} cm` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              {r.source === "doctor" ? " · by doctor" : ""}
            </Text>
          </View>
          {r.source !== "doctor" ? (
            <LinkButton
              label="Remove"
              tone="muted"
              onPress={() =>
                Alert.alert("Remove this reading?", undefined, [
                  { text: "Keep", style: "cancel" },
                  {
                    text: "Remove",
                    style: "destructive",
                    onPress: () =>
                      void api
                        .deleteGrowthMeasurement(child.key, r.id)
                        .then(onChange)
                        .catch((e) =>
                          Alert.alert(handle(e, "Could not remove it.")),
                        ),
                  },
                ])
              }
            />
          ) : null}
        </View>
      ))}
    </Panel>
  );
}

function Milestones({
  child,
  onChange,
}: {
  child: ChildHealth;
  onChange: (c: ChildHealth) => void;
}) {
  const handle = useErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const groups: {
    state: ChildHealth["milestones"][number]["state"];
    title: string;
    hue: Hue;
  }[] = [
    {
      state: "not_yet",
      title: "Not yet: worth asking the doctor",
      hue: "amber",
    },
    { state: "now", title: "Around now", hue: "sky" },
    { state: "done", title: "Done", hue: "mint" },
    { state: "later", title: "Coming later", hue: "lavender" },
  ];
  async function toggle(key: string, checked: boolean) {
    setBusy(key);
    try {
      onChange(await api.setMilestone(child.key, key, checked));
    } catch (e) {
      Alert.alert(handle(e, "Could not save."));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="footsteps-outline"
        hue="mint"
        title="Milestones"
        hint="Every child grows at their own pace. Tick what you have seen."
      />
      {groups.map((g) => {
        let items = child.milestones.filter((m) => m.state === g.state);
        if (g.state === "later" && !showAll) items = items.slice(0, 4);
        if (g.state === "done" && !showAll) items = items.slice(-6);
        if (!items.length) return null;
        return (
          <View key={g.state} style={{ gap: 6 }}>
            <Text
              style={{
                color: hues[g.hue].ink,
                fontWeight: "700",
                fontSize: 13,
              }}
            >
              {g.title}
            </Text>
            {items.map((m) => {
              const d = DOMAIN[m.domain];
              const done = m.state === "done";
              return (
                <Pressable
                  key={m.key}
                  disabled={busy === m.key}
                  onPress={() => void toggle(m.key, !done)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    paddingVertical: 4,
                    opacity: busy === m.key ? 0.5 : 1,
                  }}
                >
                  <IconTile icon={d.icon} hue={d.hue} size={30} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink }}>{m.label}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {`${d.label} · by ${m.months} months${m.checkedOn ? ` · ticked ${dmy(m.checkedOn)}` : ""}`}
                    </Text>
                  </View>
                  <Ionicons
                    name={done ? "checkbox" : "square-outline"}
                    size={24}
                    color={done ? hues.mint.ink : colors.muted}
                  />
                </Pressable>
              );
            })}
          </View>
        );
      })}
      <LinkButton
        label={showAll ? "Show fewer" : "Show all milestones"}
        onPress={() => setShowAll((v) => !v)}
      />
    </Panel>
  );
}

export default function ChildHealthScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const handle = useErrorHandler();
  const list = useLoad<ChildList>(() => api.listChildren(), []);
  const [key, setKey] = useState<string | null>(params.id ?? null);
  useEffect(() => {
    if (!key && list.data?.children[0]) setKey(list.data.children[0].key);
  }, [key, list.data]);
  const child = useLoad<ChildHealth | null>(
    () => (key ? api.childHealth(key) : Promise.resolve(null)),
    [key],
  );
  const c = child.data;
  const latest = useMemo(() => c?.growth, [c]);

  async function setSex(sex: "female" | "male") {
    if (!c) return;
    try {
      child.setData(await api.setChildSex(c.key, sex));
    } catch (e) {
      Alert.alert(handle(e, "Could not save."));
    }
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Child health", headerTitle: "Child health" }}
      />
      <Muted>
        Growth, milestones and vaccines for each child, in one place.
      </Muted>
      <StateView
        loading={list.loading}
        error={list.error}
        onRetry={() => void list.reload()}
        empty={!!list.data && !list.data.children.length}
        emptyText="Add your child under Family with a date of birth to start."
        emptyAction={
          <Button label="Open Family" onPress={() => router.push("/family")} />
        }
      >
        {list.data && list.data.children.length > 1 ? (
          <ChipRow
            options={list.data.children.map((ch) => ({
              value: ch.key,
              label: ch.name.split(" ")[0] ?? ch.name,
            }))}
            value={key}
            onChange={setKey}
          />
        ) : null}
        {list.data?.needDob.length ? (
          <Notice tone="grey">{`Add a date of birth for ${list.data.needDob.map((n) => n.name).join(", ")} under Family to include them.`}</Notice>
        ) : null}
        <StateView
          loading={child.loading}
          error={child.error}
          onRetry={() => void child.reload()}
        >
          {c && latest ? (
            <>
              <View style={{ gap: 4 }}>
                <Text
                  style={{ color: colors.ink, fontSize: 20, fontWeight: "700" }}
                >
                  {c.name}
                </Text>
                <Muted>{`${c.age} · born ${dmy(c.dob)}`}</Muted>
              </View>
              {!c.sex ? (
                <Panel style={{ gap: 6 }}>
                  <Label>Girl or boy (for the growth charts)</Label>
                  <ChipRow
                    options={[
                      { value: "female" as const, label: "Girl" },
                      { value: "male" as const, label: "Boy" },
                    ]}
                    value={null}
                    onChange={(v) => void setSex(v)}
                  />
                </Panel>
              ) : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <StatTile
                  icon="scale-outline"
                  hue="teal"
                  label="Weight"
                  value={
                    latest.weight.latest
                      ? `${latest.weight.latest.value} kg`
                      : "—"
                  }
                  hint={
                    latest.weight.latest?.percentile != null
                      ? `${ordinal(latest.weight.latest.percentile)} percentile`
                      : null
                  }
                />
                <StatTile
                  icon="resize-outline"
                  hue="sky"
                  label="Height"
                  value={
                    latest.height.latest
                      ? `${latest.height.latest.value} cm`
                      : "—"
                  }
                  hint={
                    latest.height.latest?.percentile != null
                      ? `${ordinal(latest.height.latest.percentile)} percentile`
                      : null
                  }
                />
                <StatTile
                  icon="footsteps-outline"
                  hue={c.summary.milestonesNotYet ? "amber" : "mint"}
                  label="Milestones"
                  value={`${c.milestones.filter((m) => m.state === "done").length} done`}
                  hint={
                    c.summary.milestonesNotYet
                      ? `${c.summary.milestonesNotYet} not yet`
                      : "On track"
                  }
                />
                <StatTile
                  icon="shield-checkmark-outline"
                  hue={c.summary.vaccinesOverdue ? "rose" : "lavender"}
                  label="Vaccines"
                  value={
                    c.summary.vaccinesOverdue
                      ? `${c.summary.vaccinesOverdue} overdue`
                      : c.summary.vaccinesDue
                        ? `${c.summary.vaccinesDue} due`
                        : "Up to date"
                  }
                />
              </View>
              {c.summary.growthWatch ? (
                <Badge
                  text="Something to discuss with your doctor below"
                  hue="amber"
                />
              ) : null}
              <GrowthCard child={c} />
              <AddReading child={c} onSaved={(n) => child.setData(n)} />
              <Readings child={c} onChange={(n) => child.setData(n)} />
              <Milestones child={c} onChange={(n) => child.setData(n)} />
              <Panel style={{ gap: 8 }}>
                <TileHeading
                  icon="shield-checkmark-outline"
                  hue="lavender"
                  title="Vaccines"
                  hint={`${c.vaccines.counts.given} given · ${c.vaccines.counts.due} due · ${c.vaccines.counts.overdue} overdue`}
                />
                <Button
                  variant="ghost"
                  label="Open the vaccine schedule"
                  onPress={() => router.push("/vaccines")}
                />
              </Panel>
            </>
          ) : null}
        </StateView>
      </StateView>
    </ScrollScreen>
  );
}
