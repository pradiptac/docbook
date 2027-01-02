import { Linking, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { TestGuidePage } from "@docbook/api-client";
import { dmy } from "@/components/life-stage";
import { GROUP_ICON, GuideLines, GuideSection, GuideText } from "@/components/test-guide";
import { Button, IconTile, LinkButton, Muted, Panel, Pill, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** One test: usual range, how to prepare and what a result can mean. */
export default function TestGuideEntryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const { locale } = useLocale();
  const data = useLoad<TestGuidePage>(() => api.getTestGuideEntry(slug), [slug]);
  const test = data.data;
  const ui = GROUP_ICON[test?.group ?? "blood"] ?? GROUP_ICON.blood!;
  return (
    <ScrollScreen>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {test ? (
          <>
            <Panel style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <IconTile icon={ui.icon} tone={ui.hue} size={48} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 21, fontWeight: "700" }}>
                    {test.name}
                  </Text>
                  {test.aka.length ? <Muted>{`${t("testGuide.alsoCalled")}: ${test.aka.join(", ")}`}</Muted> : null}
                </View>
              </View>
              <GuideText>{test.measures}</GuideText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Pill label={test.groupLabel} tone="sky" />
                <Pill label={`${t("testGuide.sample")}: ${test.sample}`} tone="lavender" />
                <Pill
                  tone={test.review ? "mint" : "amber"}
                  label={
                    test.review
                      ? t("testGuide.reviewedBy", { name: test.review.doctor, date: dmy(test.review.reviewedAt) })
                      : t("testGuide.notReviewed")
                  }
                />
              </View>
              {test.bookingSearch ? (
                <Button
                  label={t("testGuide.bookTest")}
                  onPress={() => router.push({ pathname: "/lab-tests", params: { q: test.bookingSearch! } })}
                />
              ) : null}
              {test.specialityInfo ? (
                <Button
                  variant="ghost"
                  label={`${t("testGuide.findDoctor")}: ${test.specialityInfo.name}`}
                  onPress={() => router.push({ pathname: "/search", params: { q: test.specialityInfo!.name } })}
                />
              ) : null}
              {test.trackable ? <Button variant="ghost" label={t("testGuide.trackResult")} onPress={() => router.push("/health")} /> : null}
            </Panel>
            {locale !== "en" ? <Muted>{t("testGuide.englishOnly")}</Muted> : null}
            <GuideSection icon="options-outline" hue="sky" title={t("testGuide.ranges")}>
              {test.ranges.map((r) => (
                <View key={r.who} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 }}>
                  <Muted>{r.who}</Muted>
                  <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "600" }}>{r.value}</Text>
                </View>
              ))}
              <Muted>{t("testGuide.rangesNote")}</Muted>
            </GuideSection>
            <GuideSection icon="clipboard-outline" hue="teal" title={t("testGuide.prepare")}>
              <GuideText>{test.prepare}</GuideText>
            </GuideSection>
            <GuideSection icon={test.yesNo ? "add" : "arrow-up"} hue="peach" title={t(test.yesNo ? "testGuide.positive" : "testGuide.high")}>
              <GuideLines items={test.high} />
            </GuideSection>
            <GuideSection
              icon={test.yesNo ? "remove" : "arrow-down"}
              hue="lavender"
              title={t(test.yesNo ? "testGuide.negative" : "testGuide.low")}
            >
              <GuideLines items={test.low} />
            </GuideSection>
            <GuideSection icon="help-circle-outline" hue="mint" title={t("testGuide.why")}>
              <GuideLines items={test.why} />
            </GuideSection>
            <GuideSection icon="medkit-outline" hue="rose" title={t("testGuide.seeDoctor")}>
              <GuideText>{test.seeDoctor}</GuideText>
            </GuideSection>
            {test.related.length ? (
              <GuideSection icon="list-outline" hue="sky" title={t("testGuide.related")}>
                {test.related.map((r) => (
                  <LinkButton
                    key={r.slug}
                    label={r.name}
                    onPress={() => router.push({ pathname: "/test-guide/[slug]", params: { slug: r.slug } })}
                  />
                ))}
              </GuideSection>
            ) : null}
            <Muted>{`${t("testGuide.sources")}:`}</Muted>
            {test.sources.map((s, i) => (
              <LinkButton
                key={s}
                label={`${s.startsWith("https://medlineplus.gov/") ? "MedlinePlus" : s.split("/")[2]} (${i + 1})`}
                onPress={() => void Linking.openURL(s)}
              />
            ))}
            <Muted>{t("testGuide.disclaimer")}</Muted>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
