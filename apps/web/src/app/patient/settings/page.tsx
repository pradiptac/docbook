import { redirect } from "next/navigation";

/** Patient settings hub lives at /patient/account. */
export default function PatientSettingsRedirect() {
  redirect("/patient/account");
}
