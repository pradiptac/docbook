import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getMemberClinic } from "@docbook/business-logic";
import {
  clinicPortalGate,
  isMissingClinicBranch,
  type ClinicPortalGate,
} from "./clinic-portal";

/** One clinic lookup per request, shared by the portal layout and its pages. */
export const getRequestMemberClinic = cache((userId: string) =>
  getMemberClinic(prisma, userId),
);

export function redirectIfClinicPortalBlocked(gate: ClinicPortalGate): void {
  if (gate.action === "redirect") redirect(gate.href);
}

/**
 * Missing clinic or branch 404s from portal loaders become a redirect.
 * Other errors propagate, including Next.js redirect control flow.
 */
export function redirectOnMissingClinicBranch(
  roles: readonly string[],
  error: unknown,
): never {
  if (!isMissingClinicBranch(error)) throw error;
  const gate = clinicPortalGate({
    roles,
    hasClinic: false,
    branchCount: 0,
  });
  if (gate.action === "redirect") redirect(gate.href);
  redirect("/forbidden");
}
