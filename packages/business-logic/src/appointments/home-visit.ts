import { AuthorizationError } from "../authz/permissions";

/** Visit types, as patients and doctors read them. */
export type VisitModality = "IN_PERSON" | "TELEMEDICINE" | "HOME_VISIT";

export const MODALITY_LABELS: Record<VisitModality, string> = {
  IN_PERSON: "In-clinic visit",
  TELEMEDICINE: "Video consult",
  HOME_VISIT: "Home visit",
};

export function modalityLabel(m: string | null | undefined): string {
  return MODALITY_LABELS[(m ?? "IN_PERSON") as VisitModality] ?? MODALITY_LABELS.IN_PERSON;
}

const PIN_RE = /^[1-9]\d{5}$/;
export const MAX_HOME_VISIT_PINCODES = 200;

export function isPincode(v: string): boolean {
  return PIN_RE.test(v);
}

/** Tidy a list of PIN codes: 6 digits, no repeats, sorted. Throws on a bad one. */
export function cleanHomeVisitPincodes(list: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of list) {
    const v = raw.replace(/\s+/g, "");
    if (!v) continue;
    if (!PIN_RE.test(v)) {
      throw new AuthorizationError("VALIDATION_ERROR", `${raw.trim()} is not a 6-digit PIN code.`, 400);
    }
    out.add(v);
  }
  if (out.size > MAX_HOME_VISIT_PINCODES) {
    throw new AuthorizationError("VALIDATION_ERROR", `Add up to ${MAX_HOME_VISIT_PINCODES} PIN codes.`, 400);
  }
  return [...out].sort();
}

export type HomeVisitDoctor = {
  offersHomeVisits: boolean;
  homeVisitFeePaise: number | null;
  homeVisitPincodes: string[];
  consultationFeePaise: number | null;
};

/** Fee for a home visit: the doctor's home visit fee, else their usual fee. */
export function homeVisitFee(d: Pick<HomeVisitDoctor, "homeVisitFeePaise" | "consultationFeePaise">): number | null {
  return d.homeVisitFeePaise ?? d.consultationFeePaise;
}

/** Whether the doctor goes to this PIN code. */
export function servesPincode(d: Pick<HomeVisitDoctor, "offersHomeVisits" | "homeVisitPincodes">, pincode: string): boolean {
  return d.offersHomeVisits && d.homeVisitPincodes.includes(pincode.trim());
}

/**
 * Check a home visit request against the doctor's settings.
 * Returns the address, PIN code and fee to store on the appointment.
 */
export function checkHomeVisit(
  doctor: HomeVisitDoctor,
  input: { visitAddress?: string | null; visitPincode?: string | null },
): { visitAddress: string; visitPincode: string; feePaise: number | null } {
  if (!doctor.offersHomeVisits) {
    throw new AuthorizationError("HOME_VISIT_UNAVAILABLE", "This doctor does not offer home visits.", 400);
  }
  const visitAddress = input.visitAddress?.trim().replace(/\s+/g, " ") ?? "";
  if (visitAddress.length < 10) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter the full address for the home visit.", 400);
  }
  const visitPincode = input.visitPincode?.replace(/\s+/g, "") ?? "";
  if (!PIN_RE.test(visitPincode)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter a 6-digit PIN code.", 400);
  }
  if (!doctor.homeVisitPincodes.includes(visitPincode)) {
    throw new AuthorizationError(
      "HOME_VISIT_AREA",
      `The doctor does not make home visits to PIN code ${visitPincode}. Choose a clinic or video visit instead.`,
      400,
    );
  }
  return { visitAddress: visitAddress.slice(0, 300), visitPincode, feePaise: homeVisitFee(doctor) };
}
