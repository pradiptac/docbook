import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PartnerLayout({ children }: { children: ReactNode }) {
  return <AppShell area="partner">{children}</AppShell>;
}
