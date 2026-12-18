import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

/** Persistent shell so sidebar/header survive admin navigations. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AppShell area="admin">{children}</AppShell>;
}
