import { redirect } from "next/navigation";

export default function ClinicApiKeysRedirect() {
  redirect("/clinic/settings?section=developers&tab=api-keys");
}
