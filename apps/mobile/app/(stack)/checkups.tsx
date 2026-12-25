import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CheckupRowView, CheckupsView } from "@docbook/api-client";
import { IconTile, TOPIC, useContentLang } from "@/components/habits";
import {
  ChipRow,
  ErrorText,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan I3: yearly check-ups for everyone in the family, by age and sex. */
export default function CheckupsScreen() {
  const lang = useContentLang();
  const handle = useErrorHandler();
  const data = useLoad<CheckupsView>(() => api.getCheckups(lang), [lang], {
    fallback: "Could not load your check-ups.",
  });
  const [who, setWho] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const d = data.data;
  const person = d?.people.find((p) => p.subjectKey === who) ?? d?.people[0];

  async function tick(subjectKey: string, item: CheckupRowView) {
    setBusy(item.key);
    setError(null);
    try {
      await api.markCheckup(subjectKey, item.key, !item.doneThisYear);
      await data.reload();
    } catch (err) {
      setError(handle(err, "Could not save that."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Yearly check-ups", headerTitle: "Yearly check-ups" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d && person ? (
          <>
            <Notice
              tone={d.dueNow ? "amber" : "mint"}
              icon={d.dueNow ? "calendar-outline" : "checkmark-circle-outline"}
            >
              {d.dueNow
                ? `${d.dueNow} check-up${d.dueNow === 1 ? "" : "s"} due in ${d.year} across your family. Tick each one when it is done.`
                : `All check-ups for ${d.year} are done or not due yet.`}
            </Notice>
            {d.people.length > 1 ? (
              <ChipRow
                options={d.people.map((p) => ({
                  value: p.subjectKey,
                  label: p.self
                    ? `You${p.age !== null ? ` · ${p.age}` : ""}`
                    : `${p.name}${p.age !== null ? ` · ${p.age}` : ""}`,
                }))}
                value={person.subjectKey}
                onChange={setWho}
              />
            ) : null}
            {person.needsDetails ? (
              <Notice tone="sky" icon="person-outline">
                {person.age === null
                  ? "Add a date of birth to see the right check-ups."
                  : "Add sex in the profile to see every check-up that applies."}
              </Notice>
            ) : null}
            {person.items.map((i) => {
              const due = !i.doneThisYear && i.dueYear <= d.year;
              return (
                <Panel key={i.key} style={{ gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: spacing.md,
                      alignItems: "flex-start",
                    }}
                  >
                    <IconTile {...TOPIC[i.topic]} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>
                        {i.title}
                      </Text>
                      <Muted>{i.why}</Muted>
                      <Text
                        style={[
                          type.caption,
                          {
                            color: i.doneThisYear
                              ? hues.mint.ink
                              : due
                                ? hues.amber.ink
                                : colors.muted,
                          },
                        ]}
                      >
                        {i.doneThisYear
                          ? `Done in ${d.year}`
                          : due
                            ? `Due now${i.lastYear ? ` · last done ${i.lastYear}` : ""}`
                            : `Next due ${i.dueYear}${i.lastYear ? ` · last done ${i.lastYear}` : ""}`}
                        {i.everyYears > 1
                          ? ` · every ${i.everyYears} years`
                          : " · every year"}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => void tick(person.subjectKey, i)}
                      disabled={busy === i.key}
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: i.doneThisYear,
                        busy: busy === i.key,
                      }}
                      accessibilityLabel={`${i.title} done this year`}
                      hitSlop={6}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: i.doneThisYear
                          ? hues.mint.soft
                          : colors.greySoft,
                        opacity: busy === i.key ? 0.5 : 1,
                      }}
                    >
                      <Ionicons
                        name={i.doneThisYear ? "checkmark" : "ellipse-outline"}
                        size={20}
                        color={i.doneThisYear ? hues.mint.ink : colors.muted}
                      />
                    </Pressable>
                  </View>
                  {due ? (
                    <LinkButton
                      label="Find a place to book"
                      onPress={() =>
                        router.push({
                          pathname: "/(app)/search",
                          params: { q: i.search },
                        })
                      }
                    />
                  ) : null}
                </Panel>
              );
            })}
            <ErrorText>{error}</ErrorText>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
