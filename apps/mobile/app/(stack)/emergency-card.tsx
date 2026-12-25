import { Linking, Share, Text, View } from "react-native";
import { Stack } from "expo-router";
import type { EmergencyPerson } from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  Muted,
  Notice,
  Panel,
  Pill,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { formatIstDate } from "@/lib/format";
import { openWebPage } from "@/lib/routes";
import { colors, hues } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { SavedCopyNote } from "@/components/offline";

/** Patient: what a paramedic needs, with a link anyone can open. Editing and the QR code stay on the web page. */
export default function EmergencyCardScreen() {
  const data = useLoad<{ people: EmergencyPerson[] }>(
    () => api.getEmergencyCards(),
    [],
    { fallback: "Could not load your emergency card.", offlineKey: "emergency-card" },
  );

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Emergency card", headerTitle: "Emergency card" }}
      />
      <Muted>
        What a paramedic or a stranger needs to help: blood group, allergies,
        conditions, medicines and who to call.
      </Muted>
      <SavedCopyNote savedAt={data.savedAt} />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {data.data?.people.map((p) => (
          <PersonCard key={p.familyMemberId ?? "self"} p={p} />
        ))}
        <Button
          variant="ghost"
          label="Edit cards and print the QR code"
          onPress={() => openWebPage("/patient/emergency", "Emergency card")}
        />
      </StateView>
    </ScrollScreen>
  );
}

function PersonCard({ p }: { p: EmergencyPerson }) {
  const c = p.card;
  const link = c ? `${API_BASE_URL}/share/emergency/${c.token}` : null;
  return (
    <Panel
      style={{
        gap: 10,
        borderColor: c?.enabled ? hues.rose.ink : colors.border,
      }}
    >
      <TileHeading
        icon="medkit-outline"
        hue="rose"
        title={p.name}
        hint={[
          p.relationship === "SELF" ? "You" : p.relationship.toLowerCase(),
          p.age != null ? `${p.age} years` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      {!c ? (
        <Notice tone="amber">
          No card yet. Add a blood group and someone to call.
        </Notice>
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {c.bloodGroup ? (
              <Pill tone="rose" label={`Blood ${c.bloodGroup}`} />
            ) : null}
            {c.conditions.map((x) => (
              <Pill key={x} tone="lavender" label={x} />
            ))}
            {p.allergies.map((x) => (
              <Pill key={x} tone="amber" label={`Allergy: ${x}`} />
            ))}
          </View>
          {p.medicines.length ? (
            <Muted>{`Medicines: ${p.medicines.join(", ")}`}</Muted>
          ) : null}
          {c.contacts.map((ct) => (
            <View
              key={ct.phone}
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontWeight: "600" }}>
                  {ct.name}
                </Text>
                <Muted>
                  {[ct.relation, ct.phone].filter(Boolean).join(" · ")}
                </Muted>
              </View>
              <Button
                compact
                variant="ghost"
                label="Call"
                onPress={() => void Linking.openURL(`tel:${ct.phone}`)}
              />
            </View>
          ))}
          {c.enabled && link ? (
            <>
              <ButtonRow>
                <Button
                  flex
                  compact
                  label="Share link"
                  onPress={() =>
                    void Share.share({
                      message: `Emergency card for ${p.name}: ${link}`,
                    })
                  }
                />
                <Button
                  flex
                  compact
                  variant="ghost"
                  label="Open card"
                  onPress={() => void Linking.openURL(link)}
                />
              </ButtonRow>
              <Muted>
                {c.viewCount
                  ? `Opened ${c.viewCount} time${c.viewCount === 1 ? "" : "s"}${c.lastViewedAt ? `, last on ${formatIstDate(c.lastViewedAt)}` : ""}.`
                  : "Not opened yet."}
              </Muted>
            </>
          ) : (
            <Notice tone="grey">The link is turned off.</Notice>
          )}
        </>
      )}
    </Panel>
  );
}
