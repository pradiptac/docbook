import { RefreshControl, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { EventHostSide, HostEventView, HostEventsList } from "@docbook/api-client";
import { EventHead } from "@/components/events";
import { Tag } from "@/components/procedures";
import { Button, ButtonRow, Muted, Panel, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { openWebPage } from "@/lib/routes";
import { colors, spacing, type, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const STATUS: Record<HostEventView["status"], { label: string; hue: Hue | "grey" }> = {
  draft: { label: "Draft", hue: "grey" },
  published: { label: "Published", hue: "mint" },
  cancelled: { label: "Cancelled", hue: "grey" },
};

/** Plan K4 (doctor or clinic owner): your camps and classes, with the camp desk and results. Creating and editing stays on the web. */
export default function HostEventsScreen() {
  const { side: raw } = useLocalSearchParams<{ side?: string }>();
  const side: EventHostSide = raw === "clinics" ? "clinics" : "doctors";
  const portal = side === "clinics" ? "/clinic" : "/doctor";
  const data = useLoad<HostEventsList>(() => api.getHostEvents(side), [side], {
    fallback: "Could not load your events.",
  });
  const d = data.data;
  const row = (e: HostEventView) => (
    <Panel key={e.id} style={{ gap: spacing.sm }}>
      <EventHead
        kind={e.kind}
        kindLabel={e.kindLabel}
        title={e.title}
        whenLabel={e.whenLabel}
        where={`${e.venue}, ${e.city}`}
        feeInr={e.feeInr}
        extra={<Tag label={STATUS[e.status].label} hue={STATUS[e.status].hue} />}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Tag label={`${e.confirmed} of ${e.seats} booked`} hue="teal" />
        {e.waitlist ? <Tag label={`${e.waitlist} waiting`} hue="amber" /> : null}
      </View>
      {e.status === "published" ? (
        <ButtonRow>
          {!e.ended ? (
            <Button compact flex label="Camp desk" onPress={() => router.push(`/camp-desk?side=${side}&id=${encodeURIComponent(e.id)}`)} />
          ) : null}
          {e.started ? (
            <Button
              compact
              flex
              variant="ghost"
              label="Results"
              onPress={() => router.push(`/event-results?side=${side}&id=${encodeURIComponent(e.id)}`)}
            />
          ) : null}
        </ButtonRow>
      ) : null}
    </Panel>
  );
  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}>
      <Stack.Screen options={{ title: "Camps and classes", headerTitle: "Camps and classes" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            <Button label="Create or edit on the web" variant="ghost" onPress={() => openWebPage(`${portal}/events`, "Camps and classes")} />
            <SectionTitle>Upcoming</SectionTitle>
            {d.upcoming.length ? d.upcoming.map(row) : <Muted>No upcoming events. Create a camp, talk or class on the web.</Muted>}
            {d.past.length ? (
              <>
                <SectionTitle>Past</SectionTitle>
                {d.past.map(row)}
              </>
            ) : null}
            <Text style={[type.footnote, { color: colors.muted }]}>Dates are shown as dd/mm/yyyy in India time.</Text>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
