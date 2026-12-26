import { Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import type { PlanCertificateView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Button, Muted, Panel, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { openWebPage } from "@/lib/routes";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Plan L4: the certificate for a home exercise or diet plan kept up well. Printing stays on the web page. */
export default function PlanCertificateScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const data = useLoad<PlanCertificateView>(
    () => api.getPlanCertificate(id),
    [id],
    {
      fallback: "Could not load the certificate.",
    },
  );
  const c = data.data;
  const hue = c?.kind === "diet" ? "peach" : "teal";
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Certificate", headerTitle: "Certificate" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {c ? (
          <>
            <Panel
              style={{
                alignItems: "center",
                gap: spacing.sm,
                borderWidth: 2,
                borderColor: hues[hue].soft,
                paddingVertical: 28,
              }}
            >
              <IconTile icon="ribbon-outline" hue="amber" size={60} />
              <Text
                style={[
                  type.subhead,
                  { color: hues[hue].ink, fontWeight: "600" },
                ]}
              >
                Certificate of keeping it up
              </Text>
              <Muted>This is to say that</Muted>
              <Text
                style={[
                  type.largeTitle,
                  { color: colors.ink, textAlign: "center" },
                ]}
              >
                {c.patientName}
              </Text>
              <Text
                style={[type.body, { color: colors.ink, textAlign: "center" }]}
              >
                {`kept up the ${c.kindLabel.toLowerCase()} "${c.title}", logging ${c.logged} of ${c.days} days between ${c.startsLabel} and ${c.endsLabel}.`}
              </Text>
              {c.highlights.length ? (
                <View
                  style={{
                    alignSelf: "stretch",
                    gap: 6,
                    marginTop: spacing.sm,
                  }}
                >
                  {c.highlights.map((h) => (
                    <View
                      key={h}
                      style={{
                        flexDirection: "row",
                        gap: spacing.sm,
                        alignItems: "center",
                        backgroundColor: hues.mint.soft,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      }}
                    >
                      <IconTile icon="checkmark" hue="mint" size={22} />
                      <Text
                        style={[type.body, { color: hues.mint.ink, flex: 1 }]}
                      >
                        {h}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={{ alignItems: "center", marginTop: spacing.md }}>
                <Text style={[type.headline, { color: colors.ink }]}>
                  {c.doctorName}
                </Text>
                <Text style={[type.caption, { color: colors.muted }]}>
                  Doctor
                </Text>
              </View>
              <Text
                style={[type.caption, { color: colors.muted }]}
              >{`Issued ${c.issuedLabel} · Docbook`}</Text>
            </Panel>
            <Button
              label="Print or save as PDF"
              variant="ghost"
              onPress={() =>
                openWebPage(
                  `/patient/plan-certificate/${encodeURIComponent(id)}`,
                  "Certificate",
                )
              }
            />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
