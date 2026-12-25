import { Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import type { EventCertificateView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Button, Muted, Panel, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { openWebPage } from "@/lib/routes";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Plan K4: the certificate for a class series attended well. Printing stays on the web page. */
export default function EventCertificateScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const data = useLoad<EventCertificateView>(() => api.getEventCertificate(id), [id], {
    fallback: "Could not load the certificate.",
  });
  const c = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: "Certificate", headerTitle: "Certificate" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {c ? (
          <>
            <Panel style={{ alignItems: "center", gap: spacing.sm, borderWidth: 2, borderColor: hues.teal.soft, paddingVertical: 28 }}>
              <IconTile icon="ribbon-outline" hue="amber" size={60} />
              <Text style={[type.subhead, { color: hues.teal.ink, fontWeight: "600" }]}>Certificate of taking part</Text>
              <Muted>This is to say that</Muted>
              <Text style={[type.largeTitle, { color: colors.ink, textAlign: "center" }]}>{c.name}</Text>
              <Text style={[type.body, { color: colors.ink, textAlign: "center" }]}>
                {`took part in ${c.title}, attending ${c.attended} of ${c.sessionCount} sessions between ${c.firstDay} and ${c.lastDay} at ${c.venue}.`}
              </Text>
              <View style={{ alignItems: "center", marginTop: spacing.md }}>
                <Text style={[type.headline, { color: colors.ink }]}>{c.hostName}</Text>
                <Text style={[type.caption, { color: colors.muted }]}>Host</Text>
              </View>
              <Text style={[type.caption, { color: colors.muted }]}>{`Booking code ${c.code} · Docbook`}</Text>
            </Panel>
            <Button label="Print or save as PDF" variant="ghost" onPress={() => openWebPage(`/patient/events/certificate/${encodeURIComponent(id)}`, "Certificate")} />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
