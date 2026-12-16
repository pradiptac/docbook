import type { CatalogKind } from "@docbook/business-logic";

export const ADMIN_CATALOG_KINDS = {
  specialities: "speciality",
  qualifications: "qualification",
  departments: "department",
  councils: "registration_council",
} as const satisfies Record<string, CatalogKind>;

export type AdminCatalogPath = keyof typeof ADMIN_CATALOG_KINDS;
