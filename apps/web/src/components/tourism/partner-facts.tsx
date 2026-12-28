import { Hash, Languages, Mail, MapPin, NotebookPen, Phone, UserRound } from "lucide-react";
import type { TourismPartnerDto } from "@docbook/business-logic";
import { languageNames, PARTNER_LOOK } from "./partner-parts";
import { TourismFacts } from "./parts";
import type { T } from "./request-parts";

/** What a business told us, for its owner and for the reviewer. */
export function PartnerFacts({ partner: p, t }: { partner: TourismPartnerDto; t: T }) {
  const none = <span className="text-muted-foreground">{t("tourism.notGiven")}</span>;
  return (
    <TourismFacts
      rows={[
        { icon: PARTNER_LOOK[p.type].icon, label: t("tourism.partner.service"), value: t(`tourism.partner.type.${p.type}`) },
        { icon: UserRound, label: t("tourism.partner.fContact"), value: p.contactName ?? none },
        {
          icon: Phone,
          label: t("tourism.fPhone"),
          value: p.phone ? (
            <a className="text-brand" href={`tel:${p.phone}`}>
              {p.phone}
            </a>
          ) : (
            none
          ),
        },
        {
          icon: Mail,
          label: t("tourism.fEmail"),
          value: p.email ? (
            <a className="break-all text-brand" href={`mailto:${p.email}`}>
              {p.email}
            </a>
          ) : (
            none
          ),
        },
        { icon: MapPin, label: t("tourism.partner.fCities"), value: p.cities.join(", ") || none },
        { icon: Languages, label: t("tourism.partner.fLanguages"), value: languageNames(p.languages) || none },
        { icon: Hash, label: t("tourism.partner.fRegistration"), value: p.registration ?? none },
        { icon: NotebookPen, label: t("tourism.partner.fAbout"), value: p.about ?? none, wide: true },
      ]}
    />
  );
}
