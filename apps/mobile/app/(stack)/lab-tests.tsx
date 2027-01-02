import { useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { LabCatalogue, LabFilters, LabTestCard } from "@docbook/api-client";
import { Button, ChipRow, Field, Muted, Notice, Panel, Pill, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { labCart, useLabCart } from "@/lib/lab-cart";
import { SAMPLE_KEYS, turnaroundText } from "@/lib/labs";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const PAGE = 20;

function TestCard({ test, inCart, onToggle }: { test: LabTestCard; inCart: boolean; onToggle: () => void }) {
  const t = useT();
  return (
    <Panel style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>{test.name}</Text>
          <Muted>{`${test.lab.name}${test.lab.city ? ` · ${test.lab.city}` : ""}`}</Muted>
        </View>
        {test.kind === "PACKAGE" ? <Pill label={t("labs.package")} tone="mint" /> : null}
      </View>
      {test.kind === "PACKAGE" && test.includes.length ? <Muted>{t("labs.includesCount", { n: test.includes.length })}</Muted> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        <Meta icon="water-outline" text={t(SAMPLE_KEYS[test.sampleType] ?? "labs.sampleOther")} />
        <Meta icon="time-outline" text={turnaroundText(t, test.turnaroundHours)} />
        <Meta icon={test.homeCollection ? "home-outline" : "business-outline"} text={test.homeCollection ? t("labs.homeCollection") : t("labs.labOnly")} />
      </View>
      {test.preparation ? <Muted>{`${t("labs.preparation")}: ${test.preparation}`}</Muted> : null}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 18 }}>{rupees(test.pricePaise)}</Text>
        <View style={{ minWidth: 150 }}>
          <Button compact label={inCart ? t("labs.inCart") : t("labs.addToCart")} variant={inCart ? "ghost" : "primary"} onPress={onToggle} />
        </View>
      </View>
    </Panel>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name={icon} size={14} color={colors.primary} />
      <Text style={{ color: colors.muted, fontSize: 13 }}>{text}</Text>
    </View>
  );
}

/** Patient: browse partner lab tests by concern and city, and fill the cart. */
export default function LabTestsScreen() {
  const t = useT();
  const cart = useLabCart();
  const { q: asked = "" } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(asked);
  const [q, setQ] = useState(asked);
  const [concern, setConcern] = useState("");
  const [city, setCity] = useState("");
  const [kind, setKind] = useState<"" | "TEST" | "PACKAGE">("");
  const [limit, setLimit] = useState(PAGE);
  const filters = useLoad<LabFilters>(() => api.getLabFilters(), [], { fallback: t("labs.errGeneric") });
  const list = useLoad<LabCatalogue>(
    () => api.listLabTests({ q, concern, city, kind: kind || undefined, limit }),
    [q, concern, city, kind, limit],
    { fallback: t("labs.errGeneric") },
  );

  function toggle(test: LabTestCard) {
    if (cart.ids.includes(test.id)) {
      labCart.remove(test.id);
      return;
    }
    if (labCart.add(test)) return;
    Alert.alert(t("labs.cartTitle"), t("labs.otherLabInCart", { lab: cart.labName }), [
      { text: t("labs.keepCart"), style: "cancel" },
      { text: t("labs.replaceCart"), onPress: () => labCart.replace({ labSlug: test.lab.slug, labName: test.lab.name, ids: [test.id] }) },
    ]);
  }

  const d = list.data;
  const concerns = filters.data?.concerns ?? [];
  const cities = filters.data?.cities ?? [];

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: t("labs.title"),
          headerTitle: t("labs.title"),
          headerRight: () => (
            <Pressable onPress={() => router.push("/my-lab-tests")} accessibilityRole="button" hitSlop={8}>
              <Text style={{ color: colors.primary, fontWeight: "600" }}>{t("labs.myTitle")}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: cart.ids.length ? 110 : 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
      >
        <View style={{ gap: 4 }}>
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{t("labs.title")}</Text>
          <Muted>{t("labs.subtitle")}</Muted>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder={t("labs.searchPlaceholder")}
            accessibilityLabel={t("labs.searchLabel")}
            returnKeyType="search"
            onSubmitEditing={() => {
              setLimit(PAGE);
              setQ(query.trim());
            }}
            style={{ flex: 1 }}
          />
          <Button
            compact
            label={t("labs.searchCta")}
            onPress={() => {
              setLimit(PAGE);
              setQ(query.trim());
            }}
          />
        </View>
        {cities.length ? (
          <View style={{ gap: 6 }}>
            <Muted>{t("labs.city")}</Muted>
            <ChipRow
              options={[{ value: "", label: t("labs.allCities") }, ...cities.map((c) => ({ value: c, label: c }))]}
              value={city}
              onChange={(v) => {
                setLimit(PAGE);
                setCity(v);
              }}
            />
          </View>
        ) : null}
        {concerns.length ? (
          <View style={{ gap: 6 }}>
            <Muted>{t("labs.byConcern")}</Muted>
            <ChipRow
              options={[{ value: "", label: t("labs.allConcerns") }, ...concerns.map((c) => ({ value: c.slug, label: c.name }))]}
              value={concern}
              onChange={(v) => {
                setLimit(PAGE);
                setConcern(v);
              }}
            />
          </View>
        ) : null}
        <ChipRow
          options={[
            { value: "", label: t("labs.kindAll") },
            { value: "TEST", label: t("labs.kindTests") },
            { value: "PACKAGE", label: t("labs.kindPackages") },
          ]}
          value={kind}
          onChange={(v) => {
            setLimit(PAGE);
            setKind(v as "" | "TEST" | "PACKAGE");
          }}
        />
        <StateView loading={list.loading} error={list.error} onRetry={() => void list.reload()}>
          {d && !d.enabled ? <Notice tone="grey">{t("labs.noResults")}</Notice> : null}
          {d?.enabled ? (
            <>
              <Muted>{d.concern ? t("labs.testsFor", { concern: d.concern.name }) : t("labs.resultCount", { n: d.total })}</Muted>
              {d.results.length ? (
                d.results.map((x) => <TestCard key={x.id} test={x} inCart={cart.ids.includes(x.id)} onToggle={() => toggle(x)} />)
              ) : (
                <Notice tone="grey">{t("labs.noResults")}</Notice>
              )}
              {d.results.length < d.total ? <Button variant="ghost" label={t("labs.next")} onPress={() => setLimit((n) => n + PAGE)} /> : null}
            </>
          ) : null}
          <Muted>{t("labs.disclaimer")}</Muted>
        </StateView>
      </ScrollView>
      {cart.ids.length ? (
        <View style={{ position: "absolute", left: 16, right: 16, bottom: 20 }}>
          <Pressable
            onPress={() => router.push("/lab-cart")}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              padding: 14,
              borderRadius: 16,
              backgroundColor: colors.primary,
              opacity: pressed ? 0.9 : 1,
            })}
          >
            <Ionicons name="cart-outline" size={20} color={colors.onPrimary} />
            <Text style={{ color: colors.onPrimary, fontWeight: "600", flex: 1 }} numberOfLines={1}>
              {t("labs.cartCount", { count: cart.ids.length, lab: cart.labName })}
            </Text>
            <Text style={{ color: colors.onPrimary, fontWeight: "700" }}>{t("labs.viewCart")}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
