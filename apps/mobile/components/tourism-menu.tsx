import { useEffect, useState } from "react";
import { router } from "expo-router";
import { ListRow, RowGroup } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { useSession } from "@/lib/session";
import type { Workspace } from "@/lib/workspace";

const NONE = {
  patient: false,
  requests: false,
  records: false,
  partner: null as "desk" | "business" | null,
};
const yes = (p: Promise<boolean>) => p.catch(() => false);

/**
 * Travel for care in "More". The API answers "not found" while it is switched
 * off, so then nothing shows here. Providers see it once there is something to open.
 */
export function TourismMenu({ workspace }: { workspace: Workspace }) {
  const t = useT();
  const { roles } = useSession();
  const [on, setOn] = useState(NONE);
  const staff =
    roles.includes("TOURISM_COORDINATOR") || roles.includes("SUPER_ADMIN");
  const area =
    workspace === "doctor" || workspace === "clinic" ? workspace : null;
  useEffect(() => {
    let live = true;
    void Promise.all([
      // Staff in the admin view learn it here too, for the desk row.
      workspace === "patient" || workspace === "admin"
        ? yes(api.listTourismCases().then(() => true))
        : false,
      area
        ? yes(
            api
              .listTourismProviderRequests(area)
              .then((r) => r.requests.length > 0),
          )
        : false,
      area === "doctor"
        ? yes(api.listTourismSharedWithMe().then((r) => r.shared.length > 0))
        : false,
      api
        .getMyTourismPartner()
        .then(({ partner }) =>
          partner
            ? partner.status === "APPROVED"
              ? ("desk" as const)
              : ("business" as const)
            : null,
        )
        .catch(() => null),
    ]).then(([patient, requests, records, partner]) => {
      if (live) setOn({ patient, requests, records, partner });
    });
    return () => {
      live = false;
    };
  }, [workspace, area]);
  const desk = staff && on.patient;
  const trips = on.patient && workspace === "patient";
  if (!trips && !desk && !on.requests && !on.records && !on.partner)
    return null;
  return (
    <RowGroup title={t("tourism.nav")}>
      {trips ? (
        <ListRow
          icon="airplane-outline"
          title={t("tourism.nav")}
          subtitle={t("tourism.emptyHint")}
          onPress={() => router.push("/trips")}
        />
      ) : null}
      {on.requests && area ? (
        <ListRow
          icon="paper-plane-outline"
          title={t("tourism.req.nav")}
          onPress={() => router.push(`/travel-requests?area=${area}`)}
        />
      ) : null}
      {on.records ? (
        <ListRow
          icon="document-lock-outline"
          title={t("tourism.consent.docNav")}
          onPress={() => router.push("/shared-records")}
        />
      ) : null}
      {on.partner === "desk" ? (
        <ListRow
          icon="briefcase-outline"
          title={t("tourism.partner.nav")}
          onPress={() => router.push("/partner-requests")}
        />
      ) : null}
      {on.partner === "business" ? (
        <ListRow
          icon="briefcase-outline"
          title={t("tourism.partner.navBusiness")}
          external
          onPress={() =>
            openWebPage(
              "/partner/tourism/business",
              t("tourism.partner.navBusiness"),
            )
          }
        />
      ) : null}
      {desk ? (
        <ListRow
          icon="map-outline"
          title={t("tourism.deskNav")}
          external
          onPress={() =>
            openWebPage("/coordinator/tourism", t("tourism.deskNav"))
          }
        />
      ) : null}
    </RowGroup>
  );
}
