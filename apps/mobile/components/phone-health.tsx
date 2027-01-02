import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import type { PhoneHealthView } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { PHONE_KINDS, PHONE_READING_KINDS, type PhoneKind } from "@docbook/validation";
import { Button, ErrorText, LinkButton, Muted, Panel, ToggleRow } from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { formatIst } from "@/lib/format";
import { healthSource } from "@/lib/health-source";
import { useT } from "@/lib/i18n/locale";
import { connectThisPhone, disconnectThisPhone, isThisPhone, syncThisPhone } from "@/lib/phone-health";
import { useErrorHandler } from "@/lib/use-load";

const LABEL: Record<PhoneKind, MessageKey> = {
  steps: "activity.steps",
  distance: "activity.distance",
  calories: "activity.calories",
  workouts: "activity.workoutsList",
  heart: "activity.heart",
  resting: "activity.resting",
  sleep: "activity.sleep",
  weight: "engage.v_weight",
  bp: "engage.v_bp",
  sugar: "engage.v_sugar",
};
/** Medical readings start off: the person turns each one on. */
const FIRST: PhoneKind[] = PHONE_KINDS.filter((k) => !PHONE_READING_KINDS.includes(k));

/** Connect Health Connect or Apple Health, choose what it gives, disconnect, delete. */
export function PhoneHealthPanel({
  phone,
  userId,
  onChanged,
}: {
  phone: PhoneHealthView;
  userId: string;
  onChanged: () => Promise<unknown>;
}) {
  const t = useT();
  const handle = useErrorHandler();
  const [status, setStatus] = useState<"ready" | "install" | "none" | null>(null);
  const [mine, setMine] = useState<boolean | null>(null);
  const [kinds, setKinds] = useState<PhoneKind[]>(phone.link?.kinds ?? FIRST);
  const [open, setOpen] = useState(!phone.link);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linked = phone.link != null;
  useEffect(() => {
    void (healthSource?.status() ?? Promise.resolve("none" as const)).then(setStatus);
    void isThisPhone(userId).then(setMine);
  }, [userId, linked]);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      await onChanged();
    } catch (err) {
      setError(handle(err, t("activity.failed")));
    } finally {
      setBusy(false);
    }
  }
  const connect = (next: PhoneKind[]) =>
    run(async () => {
      const allowed = await connectThisPhone(userId, next);
      if (!allowed.length) return setError(t("activity.phoneDenied"));
      setKinds(allowed);
      if (allowed.length < next.length) setError(t("activity.phoneDenied"));
      await syncThisPhone(userId, true);
    });
  const ask = (question: MessageKey, action: MessageKey, deleteData: boolean) =>
    Alert.alert(t(question), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t(action), style: "destructive", onPress: () => void run(() => disconnectThisPhone(deleteData)) },
    ]);

  if (!phone.enabled && !linked && !phone.hasData) return null;
  const here = linked && mine === true;
  const canRead = phone.enabled && status === "ready" && (!linked || here);
  const toggle = (k: PhoneKind, on: boolean) => {
    const next = PHONE_KINDS.filter((x) => (x === k ? on : kinds.includes(x)));
    if (!linked) return setKinds(next);
    // The last one cannot be turned off: that is what Disconnect is for.
    if (next.length) void connect(next);
  };

  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="phone-portrait-outline"
        hue="sky"
        title={t("activity.phone")}
        hint={
          linked
            ? phone.link!.lastSyncAt
              ? t("activity.phoneUpdated", { when: formatIst(phone.link!.lastSyncAt) })
              : t("activity.phoneNotYet")
            : undefined
        }
      />
      {linked ? null : <Muted>{t("activity.phoneIntro")}</Muted>}
      {phone.enabled && status === "none" && !linked ? <Muted>{t("activity.phoneNone")}</Muted> : null}
      {phone.enabled && status === "install" && healthSource?.openStore ? (
        <Button label={t("activity.phoneInstall")} variant="ghost" onPress={() => void healthSource!.openStore!()} />
      ) : null}
      {linked && mine === false ? <Muted>{t("activity.phoneOther")}</Muted> : null}
      {canRead ? (
        <>
          {here ? (
            <LinkButton label={t("activity.phoneReads")} onPress={() => setOpen(!open)} />
          ) : (
            <Muted>{t("activity.phoneReads")}</Muted>
          )}
          {open || !linked ? (
            <View>
              {PHONE_KINDS.map((k) => (
                <ToggleRow key={k} label={t(LABEL[k])} value={kinds.includes(k)} disabled={busy} onChange={(v) => toggle(k, v)} />
              ))}
            </View>
          ) : null}
          {linked ? (
            <Button label={t("activity.phoneUpdate")} loading={busy} onPress={() => void run(() => syncThisPhone(userId))} />
          ) : (
            <Button label={t("activity.phoneConnect")} loading={busy} disabled={!kinds.length} onPress={() => void connect(kinds)} />
          )}
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {linked ? (
        <LinkButton
          label={t("activity.phoneStop")}
          tone="muted"
          onPress={() => ask("activity.phoneStopAsk", "activity.phoneStop", false)}
        />
      ) : null}
      {phone.hasData ? (
        <LinkButton
          label={t("activity.phoneDelete")}
          tone="muted"
          onPress={() => ask("activity.phoneDeleteAsk", "activity.phoneDelete", true)}
        />
      ) : null}
    </Panel>
  );
}
