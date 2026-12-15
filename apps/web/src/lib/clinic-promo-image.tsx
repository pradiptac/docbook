import type { ReactNode } from "react";
import type {
  ClinicPromoPayload,
  PromoTemplateId,
} from "@docbook/business-logic";

const TEAL = "#0B4F54";
const MIST = "#E8F2F1";
const INK = "#1A1F1E";
const SAND = "#F4EFE4";
const WHITE = "#FFFFFF";

function Shell({
  width,
  height,
  children,
  bg = TEAL,
}: {
  width: number;
  height: number;
  children: ReactNode;
  bg?: string;
}) {
  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        background: bg,
        color: WHITE,
        fontFamily: "Georgia, 'Times New Roman', serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(circle at 18% 12%, rgba(255,255,255,0.18), transparent 42%), radial-gradient(circle at 88% 78%, rgba(244,239,228,0.16), transparent 40%)",
          display: "flex",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          flex: 1,
          padding: Math.round(width * 0.07),
          justifyContent: "space-between",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function BrandMark({ light = true }: { light?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        fontSize: 28,
        fontWeight: 600,
        color: light ? WHITE : TEAL,
      }}
    >
      <div
        style={{
          width: 14,
          height: 14,
          background: light ? SAND : TEAL,
          display: "flex",
        }}
      />
      Docbook
    </div>
  );
}

function CtaPill({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: SAND,
        color: INK,
        padding: "16px 28px",
        fontSize: 28,
        fontWeight: 700,
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
      }}
    >
      {label}
    </div>
  );
}

export function renderClinicPromoJsx(
  templateId: PromoTemplateId,
  clinic: ClinicPromoPayload,
  size: { width: number; height: number },
) {
  const rating =
    clinic.averageRating != null && clinic.reviewCount > 0
      ? `${clinic.averageRating.toFixed(1)}★ · ${clinic.reviewCount} reviews`
      : null;
  const place = clinic.state
    ? `${clinic.city}, ${clinic.state}`
    : clinic.city;

  switch (templateId) {
    case "t01":
      return (
        <Shell width={size.width} height={size.height}>
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: 34, opacity: 0.85 }}>Clinic</div>
            <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05 }}>
              {clinic.name}
            </div>
            <div style={{ fontSize: 32, opacity: 0.9 }}>
              {place} · {clinic.doctorsLabel}
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <CtaPill label="Book a visit" />
            <div style={{ fontSize: 24, opacity: 0.8, maxWidth: 360 }}>
              {clinic.profileUrl.replace(/^https?:\/\//, "")}
            </div>
          </div>
        </Shell>
      );

    case "t02":
      return (
        <Shell width={size.width} height={size.height} bg="#0A3D41">
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ fontSize: 36, color: SAND }}>This week</div>
            <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.1 }}>
              {clinic.name}
            </div>
            <div
              style={{
                display: "flex",
                background: "rgba(255,255,255,0.12)",
                padding: 28,
                fontSize: 34,
              }}
            >
              {clinic.doctorCount > 0
                ? `${clinic.doctorsLabel} accepting bookings`
                : "Book care at our branches"}
            </div>
          </div>
          <CtaPill label="See doctors" />
        </Shell>
      );

    case "t03":
      return (
        <Shell width={size.width} height={size.height} bg={MIST}>
          <BrandMark light={false} />
          <div style={{ display: "flex", flexDirection: "column", gap: 20, color: INK }}>
            <div
              style={{
                fontSize: 36,
                letterSpacing: 3,
                textTransform: "uppercase",
                color: TEAL,
                fontFamily: "ui-sans-serif, system-ui, sans-serif",
              }}
            >
              Multi-specialty care
            </div>
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05 }}>
              {clinic.name}
            </div>
            <div style={{ fontSize: 32, color: "#44524F", maxWidth: 820 }}>
              Trusted clinic care in {clinic.city}. Book on Docbook.
            </div>
          </div>
          <CtaPill label="Book now" />
        </Shell>
      );

    case "t04":
      return (
        <Shell width={size.width} height={size.height}>
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 52, fontWeight: 700 }}>{clinic.name}</div>
            <div
              style={{
                display: "flex",
                marginTop: 16,
                background: "rgba(255,255,255,0.12)",
                padding: 32,
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 28, opacity: 0.8 }}>Branches</div>
              <div style={{ fontSize: 72, fontWeight: 700 }}>
                {Math.max(1, clinic.branchCount)}
              </div>
              <div style={{ fontSize: 28 }}>
                {clinic.doctorsLabel} · {place}
              </div>
            </div>
          </div>
          <CtaPill label="Find a branch" />
        </Shell>
      );

    case "t05":
      return (
        <Shell width={size.width} height={size.height} bg="#123B3F">
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ fontSize: 40, color: SAND }}>OPD & walk-ins</div>
            <div style={{ fontSize: 74, fontWeight: 700, lineHeight: 1.05 }}>
              Care when you need it
            </div>
            <div style={{ fontSize: 36, opacity: 0.9 }}>
              {clinic.name} · {place}
            </div>
          </div>
          <CtaPill label="Book at clinic" />
        </Shell>
      );

    case "t06":
      return (
        <Shell width={size.width} height={size.height} bg={MIST}>
          <BrandMark light={false} />
          <div style={{ display: "flex", flexDirection: "column", gap: 18, color: INK }}>
            <div style={{ fontSize: 34, color: TEAL }}>Visit us</div>
            <div style={{ fontSize: 56, fontWeight: 700 }}>{clinic.name}</div>
            <div style={{ fontSize: 34, fontWeight: 600 }}>
              {clinic.primaryBranchName || "Primary branch"}
            </div>
            <div style={{ fontSize: 30, color: "#44524F", maxWidth: 860, lineHeight: 1.35 }}>
              {clinic.addressLine || place}
            </div>
          </div>
          <CtaPill label="Get directions · Book" />
        </Shell>
      );

    case "t07":
      return (
        <Shell width={size.width} height={size.height}>
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ fontSize: 40, color: SAND }}>Patients say</div>
            <div style={{ fontSize: 68, fontWeight: 700 }}>
              {rating ?? "Building trust, visit by visit"}
            </div>
            <div style={{ fontSize: 34, opacity: 0.9 }}>
              {clinic.name} · {place}
            </div>
          </div>
          <CtaPill label="Read & book" />
        </Shell>
      );

    case "t08":
      return (
        <Shell width={size.width} height={size.height} bg="#1C4A46">
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <div style={{ fontSize: 40, color: SAND }}>Seasonal care</div>
            <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>
              Wishing your family good health
            </div>
            <div style={{ fontSize: 36, opacity: 0.92 }}>
              Book at {clinic.name} on Docbook.
            </div>
          </div>
          <CtaPill label="Book a visit" />
        </Shell>
      );

    case "t09":
      return (
        <Shell width={size.width} height={size.height} bg={MIST}>
          <BrandMark light={false} />
          <div style={{ display: "flex", flexDirection: "column", gap: 20, color: INK }}>
            <div style={{ fontSize: 36, color: TEAL }}>Family care</div>
            <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.08 }}>
              Due for a check-up?
            </div>
            <div style={{ fontSize: 32, color: "#44524F" }}>
              {clinic.name} is ready when you are.
            </div>
          </div>
          <CtaPill label="Schedule visit" />
        </Shell>
      );

    case "t10":
    default:
      return (
        <Shell width={size.width} height={size.height}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            <BrandMark />
            <div style={{ fontSize: 26, opacity: 0.85 }}>{clinic.doctorsLabel}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 28, opacity: 0.85 }}>Clinic</div>
            <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.05 }}>
              {clinic.name}
            </div>
            <div style={{ fontSize: 28, opacity: 0.9 }}>
              {place} · Book on Docbook
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <CtaPill label="View clinic" />
            <div style={{ fontSize: 22, opacity: 0.8 }}>
              {clinic.profileUrl.replace(/^https?:\/\//, "")}
            </div>
          </div>
        </Shell>
      );
  }
}
