import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Persistent shell for doctor portal (public /doctor/[slug] stays outside). */
export default function DoctorPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AppShell area="doctor">{children}</AppShell>;
}
