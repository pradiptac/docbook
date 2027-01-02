import { Fragment, useState, type ReactNode } from "react";
import { Alert, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { MessageKey } from "@docbook/i18n";
import { PrivacyPolicyLink } from "@/components/policy-link";
import {
  Button,
  ErrorText,
  IconTile,
  ListRow,
  Muted,
  Notice,
  Panel,
  RowGroup,
  ScrollScreen,
  StateView,
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { openSignedFile } from "@/lib/files";
import { formatIst, formatIstDate } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const STATUS: Record<string, MessageKey> = {
  PENDING: "privacyPage.received",
  PROCESSING: "privacyPage.working",
  COMPLETED: "privacyPage.done",
  REJECTED: "privacyPage.declined",
  FAILED: "privacyPage.failed",
};

type Hue = NonNullable<React.ComponentProps<typeof IconTile>["tone"]>;
type Item = [IconName, Hue, MessageKey];

/* The same lists as on the web, see components/privacy/erasure-lists.tsx there. */
const REMOVED: Item[] = [
  ["key-outline", "rose", "privacyPage.removed1"],
  ["people-outline", "peach", "privacyPage.removed2"],
  ["location-outline", "amber", "privacyPage.removed3"],
  ["share-social-outline", "lavender", "privacyPage.removed4"],
  ["notifications-off-outline", "sky", "privacyPage.removed5"],
  ["airplane-outline", "teal", "privacyPage.removed6"],
];
const KEPT: Item[] = [
  ["medkit-outline", "teal", "privacyPage.kept1"],
  ["receipt-outline", "mint", "privacyPage.kept2"],
  ["chatbubbles-outline", "sky", "privacyPage.kept3"],
  ["list-outline", "lavender", "privacyPage.kept4"],
];

/** DPDP rights: a copy of your data, or erasing your account data. */
export default function PrivacyScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const list = useLoad(() => api.listPrivacyRequests(), [], {
    fallback: t("tourism.eGeneric"),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const rows = list.data?.requests ?? [];
  const isOpen = (type: string) =>
    rows.some(
      (r) =>
        r.type === type &&
        (r.status === "PENDING" || r.status === "PROCESSING"),
    );
  const copyOpen = isOpen("EXPORT");
  const eraseOpen = isOpen("ERASURE");
  const ready = rows.find((r) => r.availableUntil);

  async function run(
    key: string,
    fn: () => Promise<unknown>,
    done: MessageKey | null,
    failed: MessageKey = "privacyPage.sendFailed",
  ) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      await fn();
      if (done) {
        setNote(t(done));
        await list.reload();
      }
    } catch (err) {
      handle(err, t(failed));
      setError(t(failed));
    } finally {
      setBusy(null);
    }
  }

  const text = { color: colors.ink, fontSize: 14, lineHeight: 20 };

  function items(title: MessageKey, all: Item[]) {
    return (
      <View style={{ gap: 8 }}>
        <Text style={{ ...text, fontWeight: "600" }}>{t(title)}</Text>
        {all.map(([icon, hue, key]) => (
          <View
            key={key}
            style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
          >
            <IconTile icon={icon} tone={hue} size={30} />
            <Text style={{ ...text, flex: 1 }}>{t(key)}</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <ScrollScreen>
      <Muted>{t("privacyPage.intro")}</Muted>
      <PrivacyPolicyLink />
      {note ? <Notice>{note}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      <Panel>
        <Heading
          icon="download-outline"
          hue="sky"
          color={colors.ink}
          title={t("privacyPage.copyTitle")}
        />
        <Muted>{t("privacyPage.copyBody")}</Muted>
        <Muted>{t("privacyPage.copyNot")}</Muted>
        {ready?.availableUntil ? (
          <View style={{ gap: 8 }}>
            <Line icon="checkmark-circle-outline" color={colors.primary}>
              <Text style={{ ...text, flex: 1, fontWeight: "600" }}>
                {t("privacyPage.ready", {
                  date: formatIstDate(ready.availableUntil),
                })}
              </Text>
            </Line>
            <Line icon="lock-closed-outline" color={colors.primary}>
              <Text style={{ ...text, flex: 1 }}>
                {t("privacyPage.private")}
              </Text>
            </Line>
            <Button
              label={t("privacyPage.download")}
              loading={busy === "download"}
              onPress={() =>
                void run(
                  "download",
                  () =>
                    openSignedFile(
                      api.dataCopyUrl(ready.id),
                      "my-doctorx-data.json",
                      "application/json",
                    ),
                  null,
                  "privacyPage.downloadFailed",
                )
              }
            />
          </View>
        ) : null}
        <Button
          label={t(copyOpen ? "privacyPage.copyAsked" : "privacyPage.copyAsk")}
          variant="ghost"
          disabled={copyOpen}
          loading={busy === "export"}
          onPress={() =>
            void run(
              "export",
              () => api.requestDataExport(),
              "privacyPage.copySent",
            )
          }
        />
      </Panel>
      <Panel>
        <Heading
          icon="trash-outline"
          hue="rose"
          color={colors.ink}
          title={t("privacyPage.eraseTitle")}
        />
        <Muted>{t("privacyPage.eraseBody")}</Muted>
        {items("privacyPage.removed", REMOVED)}
        {items("privacyPage.kept", KEPT)}
        <Button
          label={t(
            eraseOpen ? "privacyPage.eraseAsked" : "privacyPage.eraseAsk",
          )}
          variant="danger"
          disabled={eraseOpen}
          loading={busy === "erase"}
          onPress={() =>
            Alert.alert(
              t("privacyPage.eraseConfirmTitle"),
              t("privacyPage.eraseConfirmBody"),
              [
                { text: t("privacyPage.keepData"), style: "cancel" },
                {
                  text: t("privacyPage.eraseYes"),
                  style: "destructive",
                  onPress: () =>
                    void run(
                      "erase",
                      () => api.requestDataErasure(),
                      "privacyPage.eraseSent",
                    ),
                },
              ],
            )
          }
        />
      </Panel>
      <StateView
        loading={list.loading}
        error={list.error}
        onRetry={() => void list.reload()}
        empty={rows.length === 0}
        emptyText={t("privacyPage.none")}
      >
        <RowGroup title={t("privacyPage.requests")}>
          {rows.map((r) => (
            <Fragment key={r.id}>
              <ListRow
                icon={
                  r.type === "EXPORT" ? "download-outline" : "trash-outline"
                }
                title={t(
                  r.type === "EXPORT"
                    ? "privacyPage.typeExport"
                    : "privacyPage.typeErasure",
                )}
                subtitle={[
                  t("privacyPage.askedOn", { date: formatIst(r.createdAt) }),
                  r.completedAt &&
                    r.status !== "REJECTED" &&
                    t("privacyPage.doneOn", { date: formatIst(r.completedAt) }),
                  r.type === "EXPORT" &&
                    r.status === "COMPLETED" &&
                    !r.availableUntil &&
                    t("privacyPage.over"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                right={STATUS[r.status] ? t(STATUS[r.status]!) : r.status}
              />
              {r.status === "REJECTED" && r.completedAt ? (
                <View
                  style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 4 }}
                >
                  <Muted>
                    {t("privacyPage.declinedOn", {
                      date: formatIstDate(r.completedAt),
                    })}
                  </Muted>
                  {r.declineReason ? (
                    <Text style={{ color: colors.ink, fontSize: 15 }}>
                      {r.declineReason}
                    </Text>
                  ) : null}
                  <Muted>{t("privacyPage.askAgain")}</Muted>
                </View>
              ) : null}
            </Fragment>
          ))}
        </RowGroup>
      </StateView>
    </ScrollScreen>
  );
}

function Heading({
  icon,
  hue,
  color,
  title,
}: {
  icon: IconName;
  hue: Hue;
  color: string;
  title: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <IconTile icon={icon} tone={hue} size={40} />
      <Text
        accessibilityRole="header"
        style={{ color, fontSize: 16, fontWeight: "600", flex: 1 }}
      >
        {title}
      </Text>
    </View>
  );
}

function Line({
  icon,
  color,
  children,
}: {
  icon: IconName;
  color: string;
  children: ReactNode;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Ionicons name={icon} size={18} color={color} />
      {children}
    </View>
  );
}
