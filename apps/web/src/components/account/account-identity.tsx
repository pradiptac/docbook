import Link from "next/link";
import { KeyRound } from "lucide-react";
import type { ReactNode } from "react";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, getOwnedClinic } from "@docbook/business-logic";
import type { MeResponse } from "@docbook/shared-types";
import { NameEditor } from "@/app/patient/account/name-editor";
import { ProfileImageCard } from "@/components/media/profile-image-card";
import { getTranslator } from "@/lib/i18n/server-t";
import { ContactRow } from "./contact-row";

const initialsOf = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

/**
 * Photo, name, email, mobile number and password of the signed-in person, the
 * same on every Account page. A doctor changes the photo patients see; a
 * clinic owner also has the clinic's logo here.
 */
export async function AccountIdentity({ me, area, children }: { me: MeResponse; area?: string; children?: ReactNode }) {
  const { t } = await getTranslator();
  const [doctor, clinic] = await Promise.all([
    area === "doctor" ? getDoctorByUserId(prisma, me.user.id) : null,
    area === "clinic" ? getOwnedClinic(prisma, me.user.id) : null,
  ]);
  return (
    <>
      <section className={`uv-fade-up-delay uv-panel grid gap-5 p-4 ${clinic ? "lg:grid-cols-2" : ""}`}>
        {doctor ? (
          <ProfileImageCard
            endpoint="/api/v1/doctors/me/photo"
            label="Profile photo"
            description="Patients see this on your public profile. JPG, PNG or WebP up to 10MB. You can crop it before saving."
            initials={initialsOf(me.user.name)}
            hasImage={Boolean(doctor.photoObjectKey)}
          />
        ) : (
          <ProfileImageCard
            endpoint="/api/v1/me/photo"
            label="Profile photo"
            initials={initialsOf(me.user.name || me.user.email)}
            hasImage={me.user.hasOwnPhoto}
          />
        )}
        {clinic ? (
          <ProfileImageCard
            endpoint="/api/v1/clinics/me/logo"
            label="Clinic logo"
            description="Patients see this on your clinic page. JPG, PNG or WebP up to 10MB. You can crop it before saving."
            initials={initialsOf(clinic.name)}
            hasImage={Boolean(clinic.logoObjectKey)}
            shape="square"
          />
        ) : null}
      </section>

      <section className="uv-fade-up-delay uv-panel overflow-hidden p-1">
        <div className="uv-list-row px-3">
          <div className="min-w-0 flex-1">
            <p className="uv-label text-muted-foreground">{t("patient.name")}</p>
            <NameEditor initialName={me.user.name} />
          </div>
        </div>
        <ContactRow kind="email" value={me.user.emailIsPlaceholder ? null : me.user.email} verified={me.user.emailVerified} />
        <ContactRow kind="phone" value={me.user.phone} verified={me.user.phoneVerified} />
        {me.user.emailIsPlaceholder ? null : (
          <div className="uv-list-row px-3">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
              <KeyRound className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="uv-label text-muted-foreground">{t("patient.password")}</p>
              <p className="text-sm">{t("patient.passwordHint")}</p>
            </div>
            <Link href="/forgot-password" className="uv-btn-ghost inline-flex h-8 items-center px-3 text-sm">
              {t("patient.contactChange")}
            </Link>
          </div>
        )}
        {children}
      </section>
    </>
  );
}
