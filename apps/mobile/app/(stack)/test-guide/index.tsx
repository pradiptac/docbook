import { useState } from "react";
import { router } from "expo-router";
import type { TestGuideList } from "@docbook/api-client";
import { PhoneList } from "@/components/phone-list";
import { GROUP_ICON } from "@/components/test-guide";
import { ChipRow, Muted, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n/locale";
import { useLoad } from "@/lib/use-load";

/** What each lab test measures. Open to everyone, signed in or not. */
export default function TestGuideScreen() {
  const t = useT();
  const { locale } = useLocale();
  const data = useLoad<TestGuideList>(() => api.getTestGuide(), []);
  const [topic, setTopic] = useState("");
  const tests = (data.data?.tests ?? []).filter((x) => !topic || x.group === topic);
  return (
    <ScrollScreen>
      <Muted>{t("testGuide.intro")}</Muted>
      {locale !== "en" ? <Muted>{t("testGuide.englishOnly")}</Muted> : null}
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        <ChipRow
          options={[{ value: "", label: t("testGuide.allTopics") }, ...(data.data?.groups ?? []).map((g) => ({ value: g.key, label: g.label }))]}
          value={topic}
          onChange={setTopic}
        />
        <PhoneList
          key={topic}
          id="test-guide"
          titleLabel="Test"
          searchPlaceholder="Search tests"
          emptyText={t("testGuide.empty")}
          columns={[
            { id: "measures", label: t("testGuide.measures") },
            { id: "topic", label: "Topic", off: true },
            { id: "sample", label: t("testGuide.sample"), off: true },
            { id: "aka", label: t("testGuide.alsoCalled"), off: true },
          ]}
          rows={tests.map((x) => ({
            id: x.slug,
            title: x.name,
            ...(GROUP_ICON[x.group] ?? GROUP_ICON.blood!),
            cells: { measures: x.measures, topic: x.groupLabel, sample: x.sample, aka: x.aka.join(", ") },
            onPress: () => router.push({ pathname: "/test-guide/[slug]", params: { slug: x.slug } }),
          }))}
        />
      </StateView>
      <Muted>{t("testGuide.disclaimer")}</Muted>
    </ScrollScreen>
  );
}
