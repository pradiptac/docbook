import { redirect } from "next/navigation";

export default function DoctorApiKeysRedirect() {
  redirect("/doctor/settings?section=developers&tab=api-keys");
}
