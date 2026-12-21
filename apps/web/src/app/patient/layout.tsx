import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Persistent patient shell: header with bell, side nav on desktop, bottom tabs on mobile. */
export default function PatientLayout({ children }: { children: ReactNode }) {
  return <AppShell area="patient">{children}</AppShell>;
}
