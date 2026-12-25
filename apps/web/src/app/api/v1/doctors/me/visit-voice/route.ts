import { prisma } from "@docbook/database";
import {
  deleteVisitVoice,
  saveVisitVoice,
  visitVoiceForDoctor,
} from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

const apptId = (request: Request) =>
  new URL(request.url).searchParams.get("appointmentId") ?? "";

/** Plan G3: the voice message for the patient on this visit (`?appointmentId=`). */
export async function GET(request: Request) {
  return meRoute(
    (userId) => visitVoiceForDoctor(prisma, userId, apptId(request)),
    { roles: ["DOCTOR"] },
  );
}

/** Record or replace it: multipart `file` (webm, ogg, m4a, mp3 or wav, up to 5 MB and 2 minutes) and `durationSec`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const up = await readUpload(request);
      return saveVisitVoice(prisma, userId, apptId(request), {
        body: up.body,
        durationSec: up.field("durationSec"),
      });
    },
    { roles: ["DOCTOR"], status: 201 },
  );
}

/** Take the voice message back. */
export async function DELETE(request: Request) {
  return meRoute(
    (userId) => deleteVisitVoice(prisma, userId, apptId(request)),
    { roles: ["DOCTOR"] },
  );
}
