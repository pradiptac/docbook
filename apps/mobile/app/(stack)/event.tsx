import { useState } from "react";
import { Linking, RefreshControl, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { HealthEventDetailView } from "@docbook/api-client";
import { EventHead } from "@/components/events";
import { IconTile } from "@/components/habits";
import { Tag } from "@/components/procedures";
import { Button, ErrorText, Muted, Notice, Panel, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan K4: one camp, talk or class; book a place for yourself or your family. */
export default function EventScreen() {
  const { slug = "" } = useLocalSearchParams<{ slug: string }>();
  const { me, roles } = useSession();
  const handle = useErrorHandler();
  const data = useLoad<HealthEventDetailView>(() => api.getHealthEvent(slug), [slug], {
    fallback: "Could not load this event.",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const d = data.data;
  const e = d?.event;
  const isPatient = roles.includes("PATIENT");

  async function book(who: string, name: string) {
    setBusy(who);
    setError(null);
    setMessage(null);
    try {
      const r = await api.bookHealthEvent(slug, who);
      data.setData((x) => (x ? { ...x, people: r.people } : x));
      setMessage(r.status === "confirmed" ? `${name} has a place. We will remind you the day before.` : `${name} is on the waitlist. We will tell you if a place opens up.`);
      void data.reload({ silent: true });
    } catch (err) {
      setError(handle(err, "Could not book. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}>
      <Stack.Screen options={{ title: e?.kindLabel ?? "Event", headerTitle: e?.kindLabel ?? "Event" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {e ? (
          <>
            <Panel style={{ gap: spacing.sm }}>
              <EventHead
                kind={e.kind}
                kindLabel={e.kindLabel}
                title={e.title}
                whenLabel={e.whenLabel}
                where={`${e.venue}, ${e.city}`}
                feeInr={e.feeInr}
                extra={e.status === "cancelled" ? <Tag label="Cancelled" hue="grey" /> : <Tag label={e.topicLabel} hue="lavender" />}
              />
              <Text style={[type.body, { color: colors.ink }]}>{e.summary}</Text>
              <Muted>{`By ${e.hostName}${e.audience ? ` · For ${e.audience}` : ""}${e.language ? ` · In ${e.language}` : ""}`}</Muted>
            </Panel>
            {e.status === "cancelled" ? (
              <Notice tone="amber">{`This event is cancelled.${e.cancelNote ? ` ${e.cancelNote}` : ""}`}</Notice>
            ) : null}
            <SectionTitle>What to expect</SectionTitle>
            <Panel>
              <Text style={[type.body, { color: colors.ink }]}>{e.details}</Text>
            </Panel>
            {e.sessions.length > 1 ? (
              <>
                <SectionTitle>{`${e.sessions.length} sessions`}</SectionTitle>
                <Panel style={{ gap: 6 }}>
                  {e.sessions.map((s, i) => (
                    <View key={s.id} style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
                      <IconTile icon="time-outline" hue="sky" size={30} />
                      <Text style={[type.subhead, { color: colors.ink, flex: 1 }]}>{`${i + 1}. ${s.label}${s.topic ? ` · ${s.topic}` : ""}`}</Text>
                    </View>
                  ))}
                </Panel>
              </>
            ) : null}
            {e.mapUrl ? <Button label="Directions" variant="ghost" onPress={() => void Linking.openURL(e.mapUrl!)} /> : null}

            <SectionTitle>Places</SectionTitle>
            <Panel style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                <Tag label={`${e.seatsLeft} of ${e.seats} places left`} hue={e.seatsLeft ? "mint" : "amber"} />
                {e.waitlist ? <Tag label={`${e.waitlist} waiting`} hue="peach" /> : null}
              </View>
              {!e.open ? (
                <Muted>{e.ended ? "This event has ended." : "Booking is closed."}</Muted>
              ) : !me ? (
                <Button label="Sign in to book" onPress={() => router.push("/(auth)/login")} />
              ) : !isPatient || !d.people ? (
                <Muted>Booking is for patient accounts.</Muted>
              ) : (
                d.people.map((p) => (
                  <View key={p.who} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                    <IconTile icon={p.who === "self" ? "person-outline" : "people-outline"} hue={p.who === "self" ? "teal" : "lavender"} size={34} />
                    <View style={{ flex: 1 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>{p.name}</Text>
                      {p.signup ? (
                        <Text style={[type.footnote, { color: colors.muted }]}>
                          {p.signup.status === "confirmed" ? `Booked · code ${p.signup.code}` : `Waitlist · number ${p.signup.position ?? "?"}`}
                        </Text>
                      ) : null}
                    </View>
                    {p.signup ? (
                      <Tag label={p.signup.status === "confirmed" ? "Booked" : "Waitlist"} hue={p.signup.status === "confirmed" ? "mint" : "amber"} />
                    ) : (
                      <Button
                        compact
                        label={e.seatsLeft ? "Book" : "Join waitlist"}
                        loading={busy === p.who}
                        disabled={busy != null}
                        onPress={() => void book(p.who, p.name)}
                      />
                    )}
                  </View>
                ))
              )}
              {message ? <Notice tone="mint">{message}</Notice> : null}
              <ErrorText>{error}</ErrorText>
            </Panel>
            {isPatient ? <Button label="My events" variant="ghost" onPress={() => router.push("/my-events")} /> : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
