import { useState } from "react";
import { Text, View } from "react-native";
import type { TourismSharedWithMe } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import {
  Box,
  Buttons,
  IconButton,
  Line,
  Problem,
  useType,
} from "@/components/tourism";
import { Empty, TourismScreen, useTourism } from "@/components/tourism-state";
import { IconTile, Panel, Pill } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { day } from "@/lib/tourism";

/** Doctor: records that patients chose to show for travel care. Opening one is noted for the patient. */
export default function SharedRecordsScreen() {
  const t = useT();
  const data = useTourism(() => api.listTourismSharedWithMe(), []);
  return (
    <TourismScreen
      title={t("tourism.consent.docNav")}
      intro={t("tourism.consent.docIntro")}
      data={data}
    >
      {({ shared }) => (
        <>
          <Box filled hue="sky">
            <Line icon="information-circle-outline" hue="sky">
              {t("tourism.consent.docNeutral")}
            </Line>
          </Box>
          {shared.map((g) => (
            <Shared key={g.id} g={g} />
          ))}
          {shared.length ? null : (
            <Empty>{t("tourism.consent.docEmpty")}</Empty>
          )}
        </>
      )}
    </TourismScreen>
  );
}

function Shared({ g }: { g: TourismSharedWithMe }) {
  const t = useT();
  const type = useType();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  async function openFile(r: TourismSharedWithMe["records"][number]) {
    setBusy(r.id);
    setFailed(false);
    try {
      // Loaded here: the file parts of the app exist on phones only.
      const { openSignedFile } = await import("@/lib/files");
      await openSignedFile(api.healthRecordUrl(r.url), r.title);
    } catch {
      setFailed(true);
    }
    setBusy(null);
  }
  return (
    <Panel style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <IconTile icon="person-outline" tone="lavender" size={40} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={type.title}>{g.patientName}</Text>
          <Text style={type.small}>
            {[
              t("tourism.untilDate", { date: formatIstDate(g.expiresAt) }),
              g.viaClinic && t("tourism.consent.via", { name: g.viaClinic }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Pill
            tone="lavender"
            label={t(`tourism.consent.purpose.${g.purpose}` as MessageKey)}
          />
        </View>
      </View>
      {g.records.map((r) => (
        <Box key={r.id}>
          <Line icon="document-text-outline" hue="sky">
            {r.title}
          </Line>
          <Text style={[type.small, { paddingLeft: 26 }]}>
            {t(`engage.hKind_${r.kind}` as MessageKey)} · {day(r.recordDate)}
          </Text>
          <Buttons>
            <IconButton
              icon="open-outline"
              label={t("tourism.consent.openFile")}
              busy={busy === r.id}
              disabled={busy !== null}
              onPress={() => void openFile(r)}
            />
          </Buttons>
        </Box>
      ))}
      <Problem>{failed ? t("tourism.eGeneric") : null}</Problem>
    </Panel>
  );
}
