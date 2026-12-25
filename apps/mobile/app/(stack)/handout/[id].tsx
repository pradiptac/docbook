import { useState } from "react";
import { Share, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import type { HandoutBlock, HandoutDetail } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  Muted,
  Panel,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { HandoutBody } from "@/components/handouts";
import { ReadAloud } from "@/components/read-aloud";
import { dmy } from "@/components/life-stage";
import { api } from "@/lib/api";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Plan F3: one leaflet, with an English/Hindi switch and Share (print from there). */

function asText(title: string, blocks: HandoutBlock[]) {
  return [
    title,
    "",
    ...blocks.map((b) =>
      b.kind === "h" ? `\n${b.text}` : b.kind === "li" ? `• ${b.text}` : b.text,
    ),
  ].join("\n");
}

export default function HandoutScreen() {
  const { id, lang: initial } = useLocalSearchParams<{
    id: string;
    lang?: string;
  }>();
  const data = useLoad<HandoutDetail>(() => api.handout(id), [id]);
  const [lang, setLang] = useState<"en" | "hi">(initial === "hi" ? "hi" : "en");
  const h = data.data;
  const useHi = lang === "hi" && !!h?.hi;
  const title = h ? (useHi && h.titleHi ? h.titleHi : h.title) : "";
  const blocks = h ? (useHi ? h.hi! : h.en) : [];

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: "Leaflet", headerTitle: "Leaflet" }} />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {h ? (
          <>
            {h.hi ? (
              <ChipRow
                options={[
                  { value: "en" as const, label: "English" },
                  { value: "hi" as const, label: "हिन्दी" },
                ]}
                value={lang}
                onChange={setLang}
              />
            ) : null}
            {/* Plan H4: read the leaflet aloud in the language shown. */}
            <ReadAloud key={useHi ? "hi" : "en"} lang={useHi ? "hi" : "en"} text={[title, ...blocks.map((b) => b.text)]} />
            <Panel style={{ gap: 10 }}>
              <View style={{ gap: 2 }}>
                <Text
                  style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}
                >
                  {title}
                </Text>
                <Muted>{`From ${h.doctorName} · visit on ${dmy(h.visitOn.slice(0, 10))}${h.forName ? ` · for ${h.forName}` : ""}`}</Muted>
              </View>
              <HandoutBody blocks={blocks} />
              <Muted>
                {useHi
                  ? "यह सामान्य सलाह है। आपके डॉक्टर ने जो बताया है, वही सबसे पहले मानें।"
                  : "General advice. What your doctor told you for your own case comes first."}
              </Muted>
            </Panel>
            <Button
              variant="ghost"
              label={useHi ? "शेयर करें" : "Share or print"}
              onPress={() =>
                void Share.share({ title, message: asText(title, blocks) })
              }
            />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
