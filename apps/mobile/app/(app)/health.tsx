import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ApiClientError, type HealthRecordItem } from "@docbook/api-client";
import { Button, ErrorText, Muted, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate } from "@/lib/format";
import { API_BASE_URL } from "@/lib/config";
import { colors } from "@/lib/theme";

const KIND: Record<string, string> = {
  lab_report: "Lab report",
  prescription: "Prescription",
  scan: "Scan",
  discharge: "Discharge summary",
  vaccination: "Vaccination",
  other: "Other",
};

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

export default function HealthScreen() {
  const [records, setRecords] = useState<HealthRecordItem[]>([]);
  const [used, setUsed] = useState<{ used: number; quota: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.listHealthRecords();
      setRecords(r.records);
      setUsed({ used: r.usedBytes, quota: r.quotaBytes });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load your records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Files are served to a signed-in browser session; the web page handles viewing and uploads.
  const openWeb = () => void WebBrowser.openBrowserAsync(`${API_BASE_URL}/patient/health`);

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />} contentContainerStyle={{ gap: 10 }}>
        <Title>Health record</Title>
        <Muted>
          {records.length} file{records.length === 1 ? "" : "s"}
          {used ? ` · ${mb(used.used)} of ${mb(used.quota)}` : ""}
        </Muted>
        <Button label="Open, upload or share on the web" variant="ghost" onPress={openWeb} />
        {error ? <ErrorText>{error}</ErrorText> : null}
        {records.map((r) => (
          <Pressable
            key={r.id}
            onPress={openWeb}
            style={{ backgroundColor: colors.panel, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 }}
          >
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>{r.title}</Text>
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600" }}>{KIND[r.kind] ?? r.kind}</Text>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {formatCalendarDate(r.recordDate, { weekday: false, year: true })}
              {r.source === "clinic" ? " · from your clinic" : ""}
              {r.sharedWithDoctors ? " · shared with your doctors" : ""}
            </Text>
          </Pressable>
        ))}
        {!loading && !records.length && !error ? <Muted>Reports and prescriptions you or your clinic add appear here.</Muted> : null}
      </ScrollView>
    </Screen>
  );
}
