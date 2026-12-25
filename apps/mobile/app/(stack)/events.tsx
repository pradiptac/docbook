import { useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import type { HealthEventsList } from "@docbook/api-client";
import { EventHead } from "@/components/events";
import { Tag } from "@/components/procedures";
import { ChipRow, Muted, Panel, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { colors, spacing, type } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Plan K4: upcoming health camps, talks and classes, by city and kind. */
export default function EventsScreen() {
  const [city, setCity] = useState("");
  const [kind, setKind] = useState("");
  const data = useLoad<HealthEventsList>(() => api.getHealthEvents({ city: city || undefined, kind: kind || undefined }), [city, kind], {
    fallback: "Could not load camps and classes.",
  });
  const d = data.data;
  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}>
      <Stack.Screen options={{ title: "Camps and classes", headerTitle: "Camps and classes" }} />
      <Muted>Free and low-cost health camps, talks and classes near you, run by doctors and clinics on Docbook.</Muted>
      {d ? (
        <>
          <ChipRow
            options={[{ value: "", label: "All kinds" }, ...d.kinds.map((k) => ({ value: k.key, label: k.label }))]}
            value={kind}
            onChange={setKind}
          />
          {d.cities.length > 1 ? (
            <ChipRow
              options={[{ value: "", label: "All cities" }, ...d.cities.map((c) => ({ value: c.citySlug, label: `${c.city} (${c.count})` }))]}
              value={city}
              onChange={setCity}
            />
          ) : null}
        </>
      ) : null}
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          d.events.length ? (
            <>
              <SectionTitle>{`${d.events.length} coming up${d.city ? ` in ${d.city}` : ""}`}</SectionTitle>
              {d.events.map((e) => (
                <Pressable
                  key={e.slug}
                  onPress={() => router.push(`/event?slug=${encodeURIComponent(e.slug)}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${e.title}, ${e.whenLabel}`}
                >
                  <Panel style={{ gap: spacing.sm }}>
                    <EventHead
                      kind={e.kind}
                      kindLabel={e.kindLabel}
                      title={e.title}
                      whenLabel={e.whenLabel}
                      where={`${e.venue}, ${e.city}`}
                      feeInr={e.feeInr}
                      extra={
                        e.seatsLeft > 0 ? (
                          <Tag label={`${e.seatsLeft} places left`} hue="sky" />
                        ) : (
                          <Tag label="Waitlist open" hue="amber" />
                        )
                      }
                    />
                    <Text style={[type.subhead, { color: colors.muted }]} numberOfLines={2}>
                      {e.summary}
                    </Text>
                    <Text style={[type.footnote, { color: colors.muted }]}>{`By ${e.hostName} · ${e.topicLabel}`}</Text>
                  </Panel>
                </Pressable>
              ))}
            </>
          ) : (
            <Panel>
              <View style={{ gap: 4 }}>
                <Text style={[type.headline, { color: colors.ink }]}>Nothing coming up here yet</Text>
                <Muted>Try another city or kind, or check back soon.</Muted>
              </View>
            </Panel>
          )
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
