import type { DoctorPromoPayload, PromoTemplateId } from "@docbook/business-logic";
import { formatFeeInr } from "@docbook/business-logic";
import {
  BrandRow,
  Canvas,
  DisplayName,
  FooterBar,
  MetaLine,
  Monogram,
  PROMO,
  SANS,
  SERIF,
  SoftLabel,
  StatBlock,
  initialsFromName,
} from "./promo-image-kit";

export function renderDoctorPromoJsx(
  templateId: PromoTemplateId,
  doctor: DoctorPromoPayload,
  size: { width: number; height: number },
  brandName = "Docbook",
) {
  const fee = formatFeeInr(doctor.consultationFeePaise);
  const years =
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience}+ years experience`
      : "Verified practitioner";
  const place = doctor.state ? `${doctor.city}, ${doctor.state}` : doctor.city;
  const rating =
    doctor.averageRating != null && doctor.reviewCount > 0
      ? `${doctor.averageRating.toFixed(1)} from ${doctor.reviewCount} reviews`
      : null;
  const mono = initialsFromName(doctor.displayName);
  const langs =
    doctor.languages.slice(0, 3).join(", ") || "Consultation available";

  switch (templateId) {
    case "t01":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Appointments" />
          <div style={{ display: "flex", gap: 36, alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              <SoftLabel>{doctor.speciality}</SoftLabel>
              <DisplayName size={66}>{doctor.displayName}</DisplayName>
              <MetaLine>
                {place}. {years}.
              </MetaLine>
            </div>
            <Monogram initials={mono} large />
          </div>
          <FooterBar cta="Book appointment" url={doctor.profileUrl} />
        </Canvas>
      );

    case "t02":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Availability" />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <SoftLabel>This week</SoftLabel>
            <DisplayName size={56}>{doctor.displayName}</DisplayName>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 8,
                padding: "26px 28px",
                background: "rgba(255,255,255,0.08)",
              }}
            >
              <div
                style={{
                  fontFamily: SANS,
                  fontSize: 16,
                  fontWeight: 500,
                  color: "rgba(255,255,255,0.65)",
                }}
              >
                Next available
              </div>
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 34,
                  fontWeight: 600,
                  lineHeight: 1.2,
                }}
              >
                {doctor.nextAvailableLabel ??
                  "Openings this week. Reserve early."}
              </div>
            </div>
          </div>
          <FooterBar cta="View availability" url={doctor.bookingUrl} />
        </Canvas>
      );

    case "t03":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow brandName={brandName} light={false} right="Specialty" />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <SoftLabel light={false}>{doctor.speciality}</SoftLabel>
            <DisplayName size={64} light={false}>
              {doctor.displayName}
            </DisplayName>
            <MetaLine light={false}>
              Clinical care in {doctor.city}. Book on {brandName}.
            </MetaLine>
          </div>
          <FooterBar cta="Book consultation" url={doctor.profileUrl} light={false} />
        </Canvas>
      );

    case "t04":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Fees" />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <SoftLabel>{doctor.speciality}</SoftLabel>
            <DisplayName size={52}>{doctor.displayName}</DisplayName>
            <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
              <StatBlock label="Consultation" value={fee} />
              <StatBlock
                label="Languages"
                value={doctor.languages.slice(0, 2).join(", ") || "—"}
              />
            </div>
          </div>
          <FooterBar cta={`Book on ${brandName}`} url={doctor.bookingUrl} />
        </Canvas>
      );

    case "t05":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Video" />
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <SoftLabel>
              {doctor.offersTelemedicine ? "Video consult" : "Clinic visit"}
            </SoftLabel>
            <DisplayName size={68}>
              {doctor.offersTelemedicine
                ? "See your doctor from home"
                : "In-clinic consultations"}
            </DisplayName>
            <MetaLine>
              {doctor.displayName}. {doctor.speciality}. {place}.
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
          <BrandRow brandName={brandName} light={false} right="Location" />
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SoftLabel light={false}>Chamber</SoftLabel>
            <DisplayName size={50} light={false}>
              {doctor.displayName}
            </DisplayName>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 10,
                paddingTop: 18,
                borderTop: `1px solid ${PROMO.line}`,
              }}
            >
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 30,
                  fontWeight: 600,
                  color: PROMO.ink,
                }}
              >
                {doctor.locationName || "Practice location"}
              </div>
              <MetaLine light={false}>{doctor.addressLine || place}</MetaLine>
            </div>
          </div>
          <FooterBar cta="Book visit" url={doctor.profileUrl} light={false} />
        </Canvas>
      );

    case "t07":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Reviews" />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <SoftLabel>Patient trust</SoftLabel>
            <DisplayName size={60}>
              {rating ?? "Building trust, visit by visit"}
            </DisplayName>
            <MetaLine>
              {doctor.displayName}. {doctor.speciality}. {place}.
            </MetaLine>
          </div>
          <FooterBar cta="Read and book" url={doctor.profileUrl} />
        </Canvas>
      );

    case "t08":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Season" />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <SoftLabel>Good health</SoftLabel>
            <DisplayName size={66}>Wishing you well this season</DisplayName>
            <MetaLine>
              When you need care, book with {doctor.displayName}.
            </MetaLine>
          </div>
          <FooterBar cta="Book a visit" url={doctor.bookingUrl} />
        </Canvas>
      );

    case "t09":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow brandName={brandName} light={false} right="Follow-up" />
          <div style={{ display: "flex", gap: 28, alignItems: "center" }}>
            <Monogram initials={mono} light={false} />
            <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
              <SoftLabel light={false}>Reminder</SoftLabel>
              <DisplayName size={48} light={false}>
                Due for a follow-up?
              </DisplayName>
              <MetaLine light={false}>
                {doctor.displayName} is accepting appointments. {langs}.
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
          <BrandRow brandName={brandName} right={fee} />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 24,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
              <SoftLabel>{doctor.speciality}</SoftLabel>
              <DisplayName size={50}>{doctor.displayName}</DisplayName>
              <MetaLine>{place}. Book a confirmed visit on {brandName}.</MetaLine>
            </div>
            <Monogram initials={mono} />
          </div>
          <FooterBar cta="Book appointment" url={doctor.profileUrl} />
        </Canvas>
      );
  }
}
