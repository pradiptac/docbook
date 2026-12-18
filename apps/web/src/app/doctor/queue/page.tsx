import { redirect } from "next/navigation";

/** Day queue lives at /doctor/appointments. */
export default function DoctorQueueRedirect() {
  redirect("/doctor/appointments");
}
