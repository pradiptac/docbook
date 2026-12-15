import type { ReactNode } from "react";
import type { DoctorPromoPayload, PromoTemplateId } from "@docbook/business-logic";
import { formatFeeInr } from "@docbook/business-logic";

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

export function renderDoctorPromoJsx(
  templateId: PromoTemplateId,
  doctor: DoctorPromoPayload,
  size: { width: number; height: number },
) {
  const fee = formatFeeInr(doctor.consultationFeePaise);
  const years =
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience}+ years`
      : "Trusted care";
  const rating =
    doctor.averageRating != null && doctor.reviewCount > 0
      ? `${doctor.averageRating.toFixed(1)}★ · ${doctor.reviewCount} reviews`
      : null;

  switch (templateId) {
    case "t01":
      return (
        <Shell width={size.width} height={size.height}>
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: 34, opacity: 0.85 }}>{doctor.speciality}</div>
            <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>
              {doctor.displayName}
            </div>
            <div style={{ fontSize: 32, opacity: 0.9 }}>
              {doctor.city}
              {doctor.state ? ` · ${doctor.state}` : ""} · {years}
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <CtaPill label="Book appointment" />
            <div style={{ fontSize: 24, opacity: 0.8, maxWidth: 360 }}>
              {doctor.profileUrl.replace(/^https?:\/\//, "")}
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
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
              {doctor.displayName}
            </div>
            <div
              style={{
                display: "flex",
                background: "rgba(255,255,255,0.12)",
                padding: 28,
                fontSize: 36,
              }}
            >
              {doctor.nextAvailableLabel
                ? `Next open · ${doctor.nextAvailableLabel}`
                : "Slots opening this week — book early"}
            </div>
          </div>
          <CtaPill label="See availability" />
        </Shell>
      );

    case "t03":
      return (
        <Shell width={size.width} height={size.height} bg={MIST}>
          <BrandMark light={false} />
          <div style={{ display: "flex", flexDirection: "column", gap: 20, color: INK }}>
            <div
              style={{
                fontSize: 42,
                letterSpacing: 4,
                textTransform: "uppercase",
                color: TEAL,
                fontFamily: "ui-sans-serif, system-ui, sans-serif",
              }}
            >
              {doctor.speciality}
            </div>
            <div style={{ fontSize: 70, fontWeight: 700, lineHeight: 1.05 }}>
              {doctor.displayName}
            </div>
            <div style={{ fontSize: 32, color: "#44524F", maxWidth: 820 }}>
              Focused care in {doctor.city}. Book a visit on Docbook.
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
            <div style={{ fontSize: 56, fontWeight: 700 }}>{doctor.displayName}</div>
            <div style={{ fontSize: 34, opacity: 0.9 }}>{doctor.speciality}</div>
            <div
              style={{
                display: "flex",
                marginTop: 20,
                background: "rgba(255,255,255,0.12)",
                padding: 32,
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 28, opacity: 0.8 }}>Consultation</div>
              <div style={{ fontSize: 72, fontWeight: 700 }}>{fee}</div>
              <div style={{ fontSize: 28 }}>
                Languages: {doctor.languages.slice(0, 4).join(", ") || "—"}
              </div>
            </div>
          </div>
          <CtaPill label="Book on Docbook" />
        </Shell>
      );

    case "t05":
      return (
        <Shell width={size.width} height={size.height} bg="#123B3F">
          <BrandMark />
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ fontSize: 40, color: SAND }}>Video consult</div>
            <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.05 }}>
              {doctor.offersTelemedicine
                ? "See your doctor from home"
                : "In-clinic visits available"}
            </div>
            <div style={{ fontSize: 36, opacity: 0.9 }}>
              {doctor.displayName} · {doctor.speciality}
            </div>
          </div>
          <CtaPill label="Book telemedicine" />
        </Shell>
      );

    case "t06":
      return (
        <Shell width={size.width} height={size.height} bg={MIST}>
          <BrandMark light={false} />
          <div style={{ display: "flex", flexDirection: "column", gap: 18, color: INK }}>
            <div style={{ fontSize: 34, color: TEAL }}>Visit us</div>
            <div style={{ fontSize: 60, fontWeight: 700 }}>{doctor.displayName}</div>
            <div style={{ fontSize: 36, fontWeight: 600 }}>
              {doctor.locationName || "Clinic"}
            </div>
            <div style={{ fontSize: 30, color: "#44524F", maxWidth: 860, lineHeight: 1.35 }}>
              {doctor.addressLine || `${doctor.city}, India`}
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
            <div style={{ fontSize: 72, fontWeight: 700 }}>
              {rating ?? "Building trust, one visit at a time"}
            </div>
            <div style={{ fontSize: 34, opacity: 0.9 }}>
              {doctor.displayName} · {doctor.speciality} · {doctor.city}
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
            <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>
              Wishing you good health
            </div>
            <div style={{ fontSize: 36, opacity: 0.92 }}>
              Book with {doctor.displayName} when you need care.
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
            <div style={{ fontSize: 36, color: TEAL }}>Gentle reminder</div>
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.08 }}>
              Due for a follow-up?
            </div>
            <div style={{ fontSize: 32, color: "#44524F" }}>
              {doctor.displayName} is ready when you are.
            </div>
          </div>
          <CtaPill label="Schedule follow-up" />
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
            <div style={{ fontSize: 26, opacity: 0.85 }}>{fee}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 28, opacity: 0.85 }}>{doctor.speciality}</div>
            <div style={{ fontSize: 58, fontWeight: 700, lineHeight: 1.05 }}>
              {doctor.displayName}
            </div>
            <div style={{ fontSize: 28, opacity: 0.9 }}>
              {doctor.city}
              {doctor.state ? `, ${doctor.state}` : ""} · Book on Docbook
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <CtaPill label="Book appointment" />
            <div style={{ fontSize: 22, opacity: 0.8 }}>
              {doctor.profileUrl.replace(/^https?:\/\//, "")}
            </div>
          </div>
        </Shell>
      );
  }
}
