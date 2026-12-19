import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ApiClientError, type InboxItem } from "@docbook/api-client";
import { Button, ErrorText, Muted, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { formatIstShort } from "@/lib/format";
import { colors } from "@/lib/theme";

const when = formatIstShort;

/** In-app routes we have native screens for; everything else opens the website. */
function openHref(href: string | null) {
  if (!href) return;
  if (href.startsWith("/patient/medicines")) return router.push("/(app)/medicines");
  if (href.startsWith("/patient/health")) return router.push("/(app)/health");
  if (href.startsWith("/patient/vaccines")) return router.push("/(app)/vaccines");
  if (href.startsWith("/patient/appointments")) return router.push("/(app)/appointments");
  void WebBrowser.openBrowserAsync(href.startsWith("http") ? href : `${API_BASE_URL}${href}`);
}

export default function InboxScreen() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.listInbox({ limit: 50 });
      setItems(r.items);
      setUnread(r.unread);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function open(item: InboxItem) {
    if (!item.read) {
      setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, read: true } : x)));
      setUnread((n) => Math.max(0, n - 1));
      void api.markInboxRead([item.id]).catch(() => null);
    }
    openHref(item.href);
  }

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />} contentContainerStyle={{ gap: 10 }}>
        <Title>Notifications</Title>
        <Muted>{unread ? `${unread} unread` : "You're all caught up."}</Muted>
        {unread ? (
          <Button
            label="Mark all as read"
            variant="ghost"
            onPress={() => {
              setError(null);
              void api
                .markInboxRead()
                .then(load)
                .catch((err: unknown) =>
                  setError(
                    err instanceof ApiClientError
                      ? err.message
                      : "Could not mark notifications as read. Try again.",
                  ),
                );
            }}
          />
        ) : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {items.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => void open(item)}
            style={{
              backgroundColor: item.read ? colors.panel : colors.primarySoft,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 14,
              padding: 14,
              gap: 4,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {!item.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} /> : null}
              <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>{item.title}</Text>
            </View>
            {item.body ? <Text style={{ color: colors.muted }}>{item.body}</Text> : null}
            <Text style={{ color: colors.muted, fontSize: 12 }}>{when(item.createdAt)}</Text>
          </Pressable>
        ))}
        {!loading && !items.length && !error ? <Muted>Reminders, reports and visit updates appear here.</Muted> : null}
      </ScrollView>
    </Screen>
  );
}
