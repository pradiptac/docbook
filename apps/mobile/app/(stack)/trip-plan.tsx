import { useLocalSearchParams } from "expo-router";
import { Buttons, IconButton } from "@/components/tourism";
import { PlanList } from "@/components/tourism-plan";
import { Empty, TourismScreen, useTourism } from "@/components/tourism-state";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";

/** The whole plan of a trip, each time on the clocks of its place. Changes are made on the web page. */
export default function TripPlanScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = String(params.id ?? "");
  const t = useT();
  const data = useTourism(() => api.getTourismPlan(id), [id]);
  return (
    <TourismScreen
      title={t("tourism.plan.title")}
      intro={t("tourism.plan.hint")}
      data={data}
    >
      {({ entries, canEdit }) => (
        <>
          {entries.length ? (
            <PlanList entries={entries} />
          ) : (
            <Empty>{t("tourism.plan.empty")}</Empty>
          )}
          {canEdit ? (
            <Buttons>
              <IconButton
                icon="globe-outline"
                label={t("tourism.plan.add")}
                onPress={() =>
                  openWebPage(
                    `/patient/medical-tourism/${encodeURIComponent(id)}#trip-plan`,
                    t("tourism.plan.title"),
                  )
                }
              />
            </Buttons>
          ) : null}
        </>
      )}
    </TourismScreen>
  );
}
