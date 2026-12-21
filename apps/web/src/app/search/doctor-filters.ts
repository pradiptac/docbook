// Shared by the server page and the client: no "use client" here.

export type Available = "" | "today" | "tomorrow" | "week";

/** Doctor-only filters, sent to the API and mirrored in the URL. */
export type DoctorFilters = {
  available: Available;
  maxFeePaise: string;
  minRating: string;
  gender: "" | "FEMALE" | "MALE";
  language: string;
  video: boolean;
  /** Only doctors who make home visits. */
  homeVisit: boolean;
  /** InsuranceProvider id. */
  insurer: string;
};

export const EMPTY_DOCTOR_FILTERS: DoctorFilters = {
  available: "",
  maxFeePaise: "",
  minRating: "",
  gender: "",
  language: "",
  video: false,
  homeVisit: false,
  insurer: "",
};

/** Read doctor filters from URL search params (server or client). */
export function parseDoctorFilters(
  params: Record<string, string | undefined>,
): DoctorFilters {
  const available = ["today", "tomorrow", "week"].includes(params.available ?? "")
    ? (params.available as Available)
    : "";
  const fee = params.maxFeePaise ?? "";
  const rating = params.minRating ?? "";
  return {
    available,
    maxFeePaise: /^\d{1,8}$/.test(fee) ? fee : "",
    minRating: ["3", "4"].includes(rating) ? rating : "",
    gender:
      params.gender === "FEMALE" || params.gender === "MALE" ? params.gender : "",
    language: (params.language ?? "").trim().slice(0, 40),
    video: params.video === "1" || params.video === "true",
    homeVisit: params.homeVisit === "1" || params.homeVisit === "true",
    insurer: /^[a-z0-9]{8,40}$/i.test(params.insurer ?? "") ? (params.insurer as string) : "",
  };
}
