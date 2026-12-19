import type { ReactNode } from "react";

/**
 * Patient pages render inside the patient AppShell (app/patient/layout.tsx),
 * which owns the header, side nav and bottom tabs. This keeps the old
 * PageShell call sites working without nesting a second shell.
 */
export function PatientPage({
  children,
}: {
  children: ReactNode;
  width?: string;
  chrome?: string;
  title?: string;
  backHref?: string;
  showHeader?: boolean;
}) {
  return <>{children}</>;
}
