import type { Metadata } from "next";
import { PROVIDER_META, ProviderLanding } from "@/components/marketing/provider-landing";

export const metadata: Metadata = {
  title: PROVIDER_META.doctor.title,
  description: PROVIDER_META.doctor.description,
  alternates: { canonical: "/for-doctors" },
};

export default function ForDoctorsPage() {
  return <ProviderLanding audience="doctor" />;
}
