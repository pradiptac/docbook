import type { Metadata } from "next";
import { PROVIDER_META, ProviderLanding } from "@/components/marketing/provider-landing";

export const metadata: Metadata = {
  title: PROVIDER_META.clinic.title,
  description: PROVIDER_META.clinic.description,
  alternates: { canonical: "/for-clinics" },
};

export default function ForClinicsPage() {
  return <ProviderLanding audience="clinic" />;
}
