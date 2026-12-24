import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import {
  Button,
  ButtonRow,
  ErrorText,
  Field,
  Muted,
  Notice,
  Panel,
  Pill,
  Screen,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Stock running low: how much to order, and mark it ordered or received. */
export default function ReorderScreen() {
  const handle = useErrorHandler();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const plan = useLoad(() => api.getReorderPlan(), [], {
    fallback: "Could not load the reorder list.",
  });

  async function run(id: string, fn: () => Promise<unknown>) {
    setBusy(id);
    setError(null);
    try {
      await fn();
      await plan.reload();
    } catch (err) {
      setError(handle(err, "Could not save."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={plan.refreshing}
            onRefresh={() => void plan.reload()}
          />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <ErrorText>{error}</ErrorText>
        <StateView
          loading={plan.loading}
          error={plan.error}
          onRetry={() => void plan.reload()}
        >
          {plan.data?.length === 0 ? (
            <Notice tone="mint">
              Nothing to reorder. Stock is above every reorder level.
            </Notice>
          ) : null}
          {plan.data?.map((r) => {
            const out = r.quantityOnHand <= 0;
            return (
              <Panel key={r.id} style={{ gap: 6 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Text
                    style={{ flex: 1, color: colors.ink, fontWeight: "700" }}
                  >
                    {r.name}
                  </Text>
                  <Pill
                    label={
                      out
                        ? "Out of stock"
                        : r.daysLeft != null
                          ? `${r.daysLeft} days left`
                          : "Below level"
                    }
                    tone={
                      out || (r.daysLeft != null && r.daysLeft <= 3)
                        ? "rose"
                        : "amber"
                    }
                  />
                </View>
                <Muted>
                  {r.quantityOnHand} {r.unit} left · reorder at {r.reorderLevel}
                  {r.usedPerDay != null ? ` · uses ${r.usedPerDay}/day` : ""}
                </Muted>
                <Muted>{r.why}</Muted>
                {r.orderedAt ? (
                  <>
                    <Muted>
                      Ordered {r.orderedQty} on {formatIstDate(r.orderedAt)}
                    </Muted>
                    <Button
                      label="Mark received"
                      compact
                      loading={busy === r.id}
                      onPress={() =>
                        void run(r.id, () =>
                          api.receiveInventory(r.id, r.orderedQty ?? 0),
                        )
                      }
                    />
                  </>
                ) : (
                  <ButtonRow>
                    <Field
                      style={{ flex: 1 }}
                      keyboardType="number-pad"
                      accessibilityLabel={`Quantity to order of ${r.name}`}
                      value={qty[r.id] ?? String(r.suggestQty)}
                      onChangeText={(v) =>
                        setQty((q) => ({ ...q, [r.id]: v.replace(/\D/g, "") }))
                      }
                    />
                    <Button
                      label="Mark ordered"
                      variant="ghost"
                      flex
                      loading={busy === r.id}
                      disabled={!(Number(qty[r.id] ?? r.suggestQty) > 0)}
                      onPress={() =>
                        void run(r.id, () =>
                          api.markInventoryOrdered(
                            r.id,
                            Number(qty[r.id] ?? r.suggestQty),
                          ),
                        )
                      }
                    />
                  </ButtonRow>
                )}
              </Panel>
            );
          })}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
