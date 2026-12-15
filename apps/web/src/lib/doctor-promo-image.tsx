import type { DoctorPromoPayload, PromoTemplateId } from "@docbook/business-logic";
import { formatFeeInr } from "@docbook/business-logic";
import {
  BrandRow,
  Canvas,
  DisplayName,
  Eyebrow,
  FooterBar,
  Hairline,
  MetaLine,
  Monogram,
  PROMO,
  SANS,
  SERIF,
  StatBlock,
  initialsFromName,
} from "./promo-image-kit";

export function renderDoctorPromoJsx(
  templateId: PromoTemplateId,
  doctor: DoctorPromoPayload,
  size: { width: number; height: number },
) {
  const fee = formatFeeInr(doctor.consultationFeePaise);
  const years =
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience}+ years experience`
      : "Verified practitioner";
  const place = doctor.state
    ? `${doctor.city}, ${doctor.state}`
    : doctor.city;
  const rating =
    doctor.averageRating != null && doctor.reviewCount > 0
      ? `${doctor.averageRating.toFixed(1)} · ${doctor.reviewCount} reviews`
      : null;
  const mono = initialsFromName(doctor.displayName);
  const langs = doctor.languages.slice(0, 3).join(" · ") || "Consultation available";

  switch (templateId) {
    case "t01":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Appointment" />
          <div style={{ display: "flex", gap: 36, alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
              <Eyebrow>{doctor.speciality}</Eyebrow>
              <DisplayName size={68}>{doctor.displayName}</DisplayName>
              <Hairline />
              <MetaLine>
                {place} · {years}
              </MetaLine>
            </div>
            <Monogram initials={mono} large />
          </div>
          <FooterBar cta="Book appointment" url={doctor.profileUrl} />
        </Canvas>
      );

    case "t02":
      return (
        <Canvas width={size.width} height={size.height} tone="dark">
          <BrandRow right="Availability" />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <Eyebrow>This week</Eyebrow>
            <DisplayName size={58}>{doctor.displayName}</DisplayName>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 8,
                padding: "28px 30px",
                borderLeft: `3px solid ${PROMO.accent}`,
                background: "rgba(255,255,255,0.05)",
              }}
            >
              <div
                style={{
                  fontFamily: SANS,
                  fontSize: 14,
                  fontWeight: 650,
                  letterSpacing: 2.4,
                  textTransform: "uppercase",
                  color: PROMO.accent,
                }}
              >
                Next available
              </div>
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 36,
                  fontWeight: 600,
                  lineHeight: 1.2,
                }}
              >
                {doctor.nextAvailableLabel ??
                  "Openings this week — reserve early"}
              </div>
            </div>
          </div>
          <FooterBar cta="View availability" url={doctor.bookingUrl} />
        </Canvas>
      );

    case "t03":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow light={false} right="Specialty" />
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div
              style={{
                fontFamily: SANS,
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: 4,
                textTransform: "uppercase",
                color: PROMO.tealMid,
              }}
            >
              {doctor.speciality}
            </div>
            <DisplayName size={66} light={false}>
              {doctor.displayName}
            </DisplayName>
            <Hairline light={false} />
            <MetaLine light={false}>
              Focused clinical care in {doctor.city}. Consultations bookable on
              Docbook.
            </MetaLine>
          </div>
          <FooterBar cta="Book consultation" url={doctor.profileUrl} light={false} />
        </Canvas>
      );

    case "t04":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Fees" />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <Eyebrow>{doctor.speciality}</Eyebrow>
            <DisplayName size={54}>{doctor.displayName}</DisplayName>
            <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
              <StatBlock label="Consultation" value={fee} />
              <StatBlock
                label="Languages"
                value={doctor.languages.slice(0, 2).join(" · ") || "—"}
              />
            </div>
          </div>
          <FooterBar cta="Book on Docbook" url={doctor.bookingUrl} />
        </Canvas>
      );

    case "t05":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Telemedicine" />
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <Eyebrow>
              {doctor.offersTelemedicine ? "Video consult" : "Clinic visit"}
            </Eyebrow>
            <DisplayName size={72}>
              {doctor.offersTelemedicine
                ? "See your doctor from home"
                : "In-clinic consultations"}
            </DisplayName>
            <MetaLine>
              {doctor.displayName} · {doctor.speciality} · {place}
            </MetaLine>
          </div>
          <FooterBar
            cta={doctor.offersTelemedicine ? "Book video visit" : "Book visit"}
            url={doctor.bookingUrl}
          />
        </Canvas>
      );

    case "t06":
      return (
        <Canvas width={size.width} height={size.height} tone="light">
          <BrandRow light={false} right="Location" />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <Eyebrow light={false}>Chamber</Eyebrow>
            <DisplayName size={52} light={false}>
              {doctor.displayName}
            </DisplayName>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 12,
                paddingTop: 20,
                borderTop: `1px solid ${PROMO.line}`,
              }}
            >
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 32,
                  fontWeight: 600,
                  color: PROMO.ink,
                }}
              >
                {doctor.locationName || "Practice location"}
              </div>
              <MetaLine light={false}>
                {doctor.addressLine || place}
              </MetaLine>
            </div>
          </div>
          <FooterBar cta="Get directions · Book" url={doctor.profileUrl} light={false} />
        </Canvas>
      );

    case "t07":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Reviews" />
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <Eyebrow>Patient trust</Eyebrow>
            <DisplayName size={64}>
              {rating ?? "Building trust, visit by visit"}
            </DisplayName>
            <Hairline />
            <MetaLine>
              {doctor.displayName} · {doctor.speciality} · {place}
            </MetaLine>
          </div>
          <FooterBar cta="Read & book" url={doctor.profileUrl} />
        </Canvas>
      );

    case "t08":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Seasonal" />
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <Eyebrow>Good health</Eyebrow>
            <DisplayName size={70}>Wishing you well this season</DisplayName>
            <MetaLine>
              When you need care, book with {doctor.displayName} on Docbook.
            </MetaLine>
          </div>
          <FooterBar cta="Book a visit" url={doctor.bookingUrl} />
        </Canvas>
      );

    case "t09":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow light={false} right="Follow-up" />
          <div style={{ display: "flex", gap: 32, alignItems: "center" }}>
            <Monogram initials={mono} light={false} />
            <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              <Eyebrow light={false}>Reminder</Eyebrow>
              <DisplayName size={52} light={false}>
                Due for a follow-up?
              </DisplayName>
              <MetaLine light={false}>
                {doctor.displayName} is accepting appointments · {langs}
              </MetaLine>
            </div>
          </div>
          <FooterBar cta="Schedule follow-up" url={doctor.bookingUrl} light={false} />
        </Canvas>
      );

    case "t10":
    default:
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right={fee} />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 28,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
              <Eyebrow>{doctor.speciality}</Eyebrow>
              <DisplayName size={52}>{doctor.displayName}</DisplayName>
              <MetaLine>
                {place} · Book a confirmed visit on Docbook
              </MetaLine>
            </div>
            <Monogram initials={mono} />
          </div>
          <FooterBar cta="Book appointment" url={doctor.profileUrl} />
        </Canvas>
      );
  }
}
