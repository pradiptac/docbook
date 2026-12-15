import type {
  ClinicPromoPayload,
  PromoTemplateId,
} from "@docbook/business-logic";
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

export function renderClinicPromoJsx(
  templateId: PromoTemplateId,
  clinic: ClinicPromoPayload,
  size: { width: number; height: number },
) {
  const place = clinic.state
    ? `${clinic.city}, ${clinic.state}`
    : clinic.city;
  const rating =
    clinic.averageRating != null && clinic.reviewCount > 0
      ? `${clinic.averageRating.toFixed(1)} · ${clinic.reviewCount} reviews`
      : null;
  const mono = initialsFromName(clinic.name);
  const branchLabel =
    clinic.branchCount === 1
      ? "1 branch"
      : `${Math.max(1, clinic.branchCount)} branches`;

  switch (templateId) {
    case "t01":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Clinic" />
          <div style={{ display: "flex", gap: 36, alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
              <Eyebrow>Outpatient care</Eyebrow>
              <DisplayName size={64}>{clinic.name}</DisplayName>
              <Hairline />
              <MetaLine>
                {place} · {clinic.doctorsLabel} · {branchLabel}
              </MetaLine>
            </div>
            <Monogram initials={mono} large />
          </div>
          <FooterBar cta="Book a visit" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t02":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Doctors" />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <Eyebrow>This week</Eyebrow>
            <DisplayName size={56}>{clinic.name}</DisplayName>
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
                Accepting bookings
              </div>
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 34,
                  fontWeight: 600,
                  lineHeight: 1.25,
                }}
              >
                {clinic.doctorCount > 0
                  ? `${clinic.doctorsLabel} available across our branches`
                  : "Book care at our clinic on Docbook"}
              </div>
            </div>
          </div>
          <FooterBar cta="See doctors" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t03":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow light={false} right="Care" />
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
              Multi-specialty clinic
            </div>
            <DisplayName size={62} light={false}>
              {clinic.name}
            </DisplayName>
            <Hairline light={false} />
            <MetaLine light={false}>
              Coordinated outpatient care in {clinic.city}. Book verified
              doctors on Docbook.
            </MetaLine>
          </div>
          <FooterBar cta="Book now" url={clinic.profileUrl} light={false} />
        </Canvas>
      );

    case "t04":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Network" />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <Eyebrow>Locations</Eyebrow>
            <DisplayName size={52}>{clinic.name}</DisplayName>
            <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
              <StatBlock label="Branches" value={String(Math.max(1, clinic.branchCount))} />
              <StatBlock label="Doctors" value={String(clinic.doctorCount || "—")} />
            </div>
            <MetaLine>{place}</MetaLine>
          </div>
          <FooterBar cta="Find a branch" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t05":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="OPD" />
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <Eyebrow>Walk-ins & appointments</Eyebrow>
            <DisplayName size={70}>Care when you need it</DisplayName>
            <MetaLine>
              {clinic.name} · {place}
            </MetaLine>
          </div>
          <FooterBar cta="Book at clinic" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t06":
      return (
        <Canvas width={size.width} height={size.height} tone="light">
          <BrandRow light={false} right="Visit" />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <Eyebrow light={false}>Primary branch</Eyebrow>
            <DisplayName size={50} light={false}>
              {clinic.name}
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
                  fontSize: 30,
                  fontWeight: 600,
                  color: PROMO.ink,
                }}
              >
                {clinic.primaryBranchName || "Main campus"}
              </div>
              <MetaLine light={false}>
                {clinic.addressLine || place}
              </MetaLine>
              {clinic.contactPhone ? (
                <div
                  style={{
                    fontFamily: SANS,
                    fontSize: 22,
                    fontWeight: 600,
                    color: PROMO.teal,
                    marginTop: 4,
                  }}
                >
                  {clinic.contactPhone}
                </div>
              ) : null}
            </div>
          </div>
          <FooterBar cta="Directions · Book" url={clinic.profileUrl} light={false} />
        </Canvas>
      );

    case "t07":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Reviews" />
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <Eyebrow>Patient trust</Eyebrow>
            <DisplayName size={62}>
              {rating ?? "Trusted care, visit by visit"}
            </DisplayName>
            <Hairline />
            <MetaLine>
              {clinic.name} · {place}
            </MetaLine>
          </div>
          <FooterBar cta="Read & book" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t08":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right="Seasonal" />
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <Eyebrow>Family health</Eyebrow>
            <DisplayName size={68}>
              Wishing your family good health
            </DisplayName>
            <MetaLine>
              Schedule care at {clinic.name} when you need it.
            </MetaLine>
          </div>
          <FooterBar cta="Book a visit" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t09":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow light={false} right="Check-up" />
          <div style={{ display: "flex", gap: 32, alignItems: "center" }}>
            <Monogram initials={mono} light={false} />
            <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              <Eyebrow light={false}>Reminder</Eyebrow>
              <DisplayName size={50} light={false}>
                Due for a check-up?
              </DisplayName>
              <MetaLine light={false}>
                {clinic.name} · {clinic.doctorsLabel} ready when you are
              </MetaLine>
            </div>
          </div>
          <FooterBar cta="Schedule visit" url={clinic.profileUrl} light={false} />
        </Canvas>
      );

    case "t10":
    default:
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow right={clinic.doctorsLabel} />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 28,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
              <Eyebrow>Clinic</Eyebrow>
              <DisplayName size={50}>{clinic.name}</DisplayName>
              <MetaLine>
                {place} · Book confirmed visits on Docbook
              </MetaLine>
            </div>
            <Monogram initials={mono} />
          </div>
          <FooterBar cta="View clinic" url={clinic.profileUrl} />
        </Canvas>
      );
  }
}
