function formatIst(isoOrDate: string | Date) {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export type AppointmentEmailContext = {
  patientName: string;
  doctorName: string;
  startsAt: Date;
  locationLabel?: string | null;
  reason?: string | null;
  appUrl?: string;
};

export function appointmentConfirmedEmail(ctx: AppointmentEmailContext) {
  const when = formatIst(ctx.startsAt);
  const where = ctx.locationLabel?.trim() || "As listed on Docbook";
  const subject = `Appointment confirmed with ${ctx.doctorName}`;
  const text = [
    `Hi ${ctx.patientName},`,
    "",
    `Your Docbook appointment is confirmed.`,
    "",
    `Doctor: ${ctx.doctorName}`,
    `When: ${when} (IST)`,
    `Where: ${where}`,
    "",
    ctx.appUrl ? `Manage visits: ${ctx.appUrl.replace(/\/$/, "")}/patient/appointments` : null,
    "",
    "— Docbook",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const html = `<p>Hi ${escapeHtml(ctx.patientName)},</p>
<p>Your Docbook appointment is <strong>confirmed</strong>.</p>
<ul>
<li><strong>Doctor:</strong> ${escapeHtml(ctx.doctorName)}</li>
<li><strong>When:</strong> ${escapeHtml(when)} (IST)</li>
<li><strong>Where:</strong> ${escapeHtml(where)}</li>
</ul>
${
  ctx.appUrl
    ? `<p><a href="${escapeHtml(ctx.appUrl.replace(/\/$/, ""))}/patient/appointments">Manage visits</a></p>`
    : ""
}
<p>— Docbook</p>`;

  return { subject, text, html };
}

export function appointmentCancelledEmail(ctx: AppointmentEmailContext) {
  const when = formatIst(ctx.startsAt);
  const subject = `Appointment cancelled with ${ctx.doctorName}`;
  const text = [
    `Hi ${ctx.patientName},`,
    "",
    `Your Docbook appointment was cancelled.`,
    "",
    `Doctor: ${ctx.doctorName}`,
    `When: ${when} (IST)`,
    ctx.reason ? `Reason: ${ctx.reason}` : null,
    "",
    ctx.appUrl ? `Book again: ${ctx.appUrl.replace(/\/$/, "")}/search` : null,
    "",
    "— Docbook",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const html = `<p>Hi ${escapeHtml(ctx.patientName)},</p>
<p>Your Docbook appointment was <strong>cancelled</strong>.</p>
<ul>
<li><strong>Doctor:</strong> ${escapeHtml(ctx.doctorName)}</li>
<li><strong>When:</strong> ${escapeHtml(when)} (IST)</li>
${ctx.reason ? `<li><strong>Reason:</strong> ${escapeHtml(ctx.reason)}</li>` : ""}
</ul>
${
  ctx.appUrl
    ? `<p><a href="${escapeHtml(ctx.appUrl.replace(/\/$/, ""))}/search">Find care</a></p>`
    : ""
}
<p>— Docbook</p>`;

  return { subject, text, html };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
