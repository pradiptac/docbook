import { SignInPrompt } from "@/components/sign-in-prompt";
import { useSession } from "@/lib/session";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ApiClientError, type InboxItem } from "@docbook/api-client";
import { Button, ErrorText, Muted, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { openDocbookHref } from "@/lib/routes";
import { formatIstShort } from "@/lib/format";
import { colors } from "@/lib/theme";

const when = formatIstShort;

function InboxScreenSigned() {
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
    openDocbookHref(item.href, item.title);
  }

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />} contentContainerStyle={{ gap: 10 }}>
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

export default function InboxScreen() {
  const { me } = useSession();
  if (!me) {
    return (
      <SignInPrompt
        icon="notifications-outline"
        hue="amber"
        title="Updates from your doctors"
        text="Sign in to get visit reminders, queue updates and messages from your clinic."
      />
    );
  }
  return <InboxScreenSigned />;
}
