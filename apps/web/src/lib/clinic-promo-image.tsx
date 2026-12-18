import type {
  ClinicPromoPayload,
  PromoTemplateId,
} from "@docbook/business-logic";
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

export function renderClinicPromoJsx(
  templateId: PromoTemplateId,
  clinic: ClinicPromoPayload,
  size: { width: number; height: number },
  brandName = "Docbook",
) {
  const place = clinic.state ? `${clinic.city}, ${clinic.state}` : clinic.city;
  const rating =
    clinic.averageRating != null && clinic.reviewCount > 0
      ? `${clinic.averageRating.toFixed(1)} from ${clinic.reviewCount} reviews`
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
          <BrandRow brandName={brandName} right="Clinic" />
          <div style={{ display: "flex", gap: 36, alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              <SoftLabel>Outpatient care</SoftLabel>
              <DisplayName size={62}>{clinic.name}</DisplayName>
              <MetaLine>
                {place}. {clinic.doctorsLabel}. {branchLabel}.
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
          <BrandRow brandName={brandName} right="Doctors" />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <SoftLabel>This week</SoftLabel>
            <DisplayName size={54}>{clinic.name}</DisplayName>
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
                Accepting bookings
              </div>
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 32,
                  fontWeight: 600,
                  lineHeight: 1.25,
                }}
              >
                {clinic.doctorCount > 0
                  ? `${clinic.doctorsLabel} available across our branches`
                  : `Book care at our clinic on ${brandName}`}
              </div>
            </div>
          </div>
          <FooterBar cta="See doctors" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t03":
      return (
        <Canvas width={size.width} height={size.height} tone="paper">
          <BrandRow brandName={brandName} light={false} right="Care" />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <SoftLabel light={false}>Multi-specialty clinic</SoftLabel>
            <DisplayName size={60} light={false}>
              {clinic.name}
            </DisplayName>
            <MetaLine light={false}>
              Coordinated outpatient care in {clinic.city}. Book on {brandName}.
            </MetaLine>
          </div>
          <FooterBar cta="Book now" url={clinic.profileUrl} light={false} />
        </Canvas>
      );

    case "t04":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Network" />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <SoftLabel>Locations</SoftLabel>
            <DisplayName size={50}>{clinic.name}</DisplayName>
            <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
              <StatBlock
                label="Branches"
                value={String(Math.max(1, clinic.branchCount))}
              />
              <StatBlock
                label="Doctors"
                value={String(clinic.doctorCount || "—")}
              />
            </div>
            <MetaLine>{place}</MetaLine>
          </div>
          <FooterBar cta="Find a branch" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t05":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="OPD" />
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <SoftLabel>Walk-ins and appointments</SoftLabel>
            <DisplayName size={66}>Care when you need it</DisplayName>
            <MetaLine>
              {clinic.name}. {place}.
            </MetaLine>
          </div>
          <FooterBar cta="Book at clinic" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t06":
      return (
        <Canvas width={size.width} height={size.height} tone="light">
          <BrandRow brandName={brandName} light={false} right="Visit" />
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SoftLabel light={false}>Primary branch</SoftLabel>
            <DisplayName size={48} light={false}>
              {clinic.name}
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
                  fontSize: 28,
                  fontWeight: 600,
                  color: PROMO.ink,
                }}
              >
                {clinic.primaryBranchName || "Main campus"}
              </div>
              <MetaLine light={false}>{clinic.addressLine || place}</MetaLine>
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
          <FooterBar cta="Book visit" url={clinic.profileUrl} light={false} />
        </Canvas>
      );

    case "t07":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Reviews" />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <SoftLabel>Patient trust</SoftLabel>
            <DisplayName size={58}>
              {rating ?? "Trusted care, visit by visit"}
            </DisplayName>
            <MetaLine>
              {clinic.name}. {place}.
            </MetaLine>
          </div>
          <FooterBar cta="Read and book" url={clinic.profileUrl} />
        </Canvas>
      );

    case "t08":
      return (
        <Canvas width={size.width} height={size.height}>
          <BrandRow brandName={brandName} right="Season" />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <SoftLabel>Family health</SoftLabel>
            <DisplayName size={64}>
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
          <BrandRow brandName={brandName} light={false} right="Check-up" />
          <div style={{ display: "flex", gap: 28, alignItems: "center" }}>
            <Monogram initials={mono} light={false} />
            <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
              <SoftLabel light={false}>Reminder</SoftLabel>
              <DisplayName size={48} light={false}>
                Due for a check-up?
              </DisplayName>
              <MetaLine light={false}>
                {clinic.name}. {clinic.doctorsLabel} ready when you are.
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
          <BrandRow brandName={brandName} right={clinic.doctorsLabel} />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 24,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
              <SoftLabel>Clinic</SoftLabel>
              <DisplayName size={48}>{clinic.name}</DisplayName>
              <MetaLine>{place}. Book confirmed visits on {brandName}.</MetaLine>
            </div>
            <Monogram initials={mono} />
          </div>
          <FooterBar cta="View clinic" url={clinic.profileUrl} />
        </Canvas>
      );
  }
}
