import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

/** Persistent shell for clinic portal (public /clinic/[slug] stays outside). */
export default function ClinicPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AppShell area="clinic">{children}</AppShell>;
}
