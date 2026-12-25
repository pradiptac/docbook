import { Stack } from "expo-router";
import type { HandoutItem } from "@docbook/api-client";
import { Muted, ScrollScreen, StateView } from "@/components/ui";
import { HandoutRows } from "@/components/handouts";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/use-load";

/** Plan F3: leaflets doctors gave at the family's visits. */
export default function HandoutsScreen() {
  const data = useLoad<HandoutItem[]>(
    () => api.myHandouts().then((r) => r.handouts),
    [],
  );
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Leaflets",
          headerTitle: "Leaflets from your doctors",
        }}
      />
      <Muted>
        Advice given at your visits and your family&apos;s, in English and
        Hindi.
      </Muted>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
        empty={!!data.data && !data.data.length}
        emptyText="No leaflets yet. When a doctor gives you one at a visit, it shows up here."
      >
        {data.data ? <HandoutRows items={data.data} /> : null}
      </StateView>
    </ScrollScreen>
  );
}
