import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import {
  recordStoreForKey,
  recordStoreForUpload,
} from "../storage/record-store";
import { istDateString } from "./dates";
import { notifyUser } from "./inbox";

/**
 * Plan G3: a short voice message from the doctor for the patient ("take the
 * tablets after food, come back if the fever stays past Friday"). One per
 * visit; recording again replaces it. Plays on the patient's visit page next
 * to the leaflets.
 */

export const VOICE_MAX_SECONDS = 120;
export const VOICE_MAX_BYTES = 5 * 1024 * 1024;

type AudioType =
  "audio/webm" | "audio/ogg" | "audio/mp4" | "audio/mpeg" | "audio/wav";

/** Pure: the audio type from the file's first bytes, or null when it isn't audio we play. */
export function sniffAudio(body: Buffer): AudioType | null {
  if (body.length < 12) return null;
  if (
    body[0] === 0x1a &&
    body[1] === 0x45 &&
    body[2] === 0xdf &&
    body[3] === 0xa3
  )
    return "audio/webm";
  if (body.toString("latin1", 0, 4) === "OggS") return "audio/ogg";
  if (body.toString("latin1", 4, 8) === "ftyp") return "audio/mp4";
  if (
    body.toString("latin1", 0, 4) === "RIFF" &&
    body.toString("latin1", 8, 12) === "WAVE"
  )
    return "audio/wav";
  if (
    body.toString("latin1", 0, 3) === "ID3" ||
    (body[0] === 0xff && (body[1]! & 0xe0) === 0xe0)
  )
    return "audio/mpeg";
  return null;
}

const EXT: Record<AudioType, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
};

const CLOSED = new Set(["CANCELLED", "EXPIRED", "NO_SHOW", "HELD"]);

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

async function doctorVisit(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
) {
  const a = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: {
      id: true,
      status: true,
      patientUserId: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
      voiceNote: true,
    },
  });
  if (!a) fail("NOT_FOUND", "Appointment not found.", 404);
  return a;
}

function view(
  v: {
    id: string;
    durationSec: number;
    heardAt: Date | null;
    createdAt: Date;
  } | null,
) {
  return v
    ? {
        id: v.id,
        durationSec: v.durationSec,
        heardAt: v.heardAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
        date: istDateString(v.createdAt),
      }
    : null;
}

export type VoiceNoteView = ReturnType<typeof view>;

/** The doctor's view: the message on this visit, if any. */
export async function visitVoiceForDoctor(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
) {
  const a = await doctorVisit(db, doctorUserId, appointmentId);
  return {
    voice: view(a.voiceNote),
    canRecord: !CLOSED.has(a.status),
    maxSeconds: VOICE_MAX_SECONDS,
  };
}

/** Save (or replace) the visit's voice message. The patient gets a notice the first time. */
export async function saveVisitVoice(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  input: { body: Buffer; durationSec: unknown },
  now = new Date(),
) {
  const a = await doctorVisit(db, doctorUserId, appointmentId);
  if (CLOSED.has(a.status))
    fail("FORBIDDEN", "You can't add a voice message to this visit.", 403);
  if (!input.body.byteLength)
    fail("VALIDATION_ERROR", "The recording is empty.");
  if (input.body.byteLength > VOICE_MAX_BYTES)
    fail("FILE_TOO_LARGE", "Voice messages can be up to 5 MB.", 413);
  const contentType = sniffAudio(input.body);
  if (!contentType)
    fail("UNSUPPORTED_FILE", "That doesn't look like an audio recording.", 415);
  const secs = Math.round(Number(input.durationSec));
  if (!Number.isFinite(secs) || secs < 1)
    fail("VALIDATION_ERROR", "The recording is too short.");
  if (secs > VOICE_MAX_SECONDS + 2)
    fail("VALIDATION_ERROR", "Keep voice messages to 2 minutes.");
  const durationSec = Math.min(secs, VOICE_MAX_SECONDS);

  const { store, folder } = await recordStoreForUpload(db, "other");
  const stored = await store.put({
    folder: `${folder}/visits/${appointmentId}`,
    fileName: `voice-${now.getTime()}.${EXT[contentType]}`,
    contentType,
    body: input.body,
  });
  const old = a.voiceNote;
  const data = {
    authorUserId: doctorUserId,
    objectKey: stored.objectKey,
    contentType,
    sizeBytes: stored.sizeBytes,
    durationSec,
    heardAt: null,
    createdAt: now,
  };
  const saved = await db.visitVoiceNote.upsert({
    where: { appointmentId },
    create: { appointmentId, ...data },
    update: data,
  });
  if (old) {
    try {
      await (await recordStoreForKey(db, old.objectKey)).delete(old.objectKey);
    } catch {
      /* the old file is only clutter now */
    }
  } else {
    const name = a.doctor.displayName ?? a.doctor.user.name ?? "Your doctor";
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "message",
        title: `${name} left you a voice message`,
        body: "Listen to it on your visit page.",
        href: `/patient/visit/${appointmentId}#voice`,
      },
      { now },
    );
  }
  return { voice: view(saved), canRecord: true, maxSeconds: VOICE_MAX_SECONDS };
}

/** Take the voice message back. */
export async function deleteVisitVoice(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
) {
  const a = await doctorVisit(db, doctorUserId, appointmentId);
  if (a.voiceNote) {
    await db.visitVoiceNote.delete({ where: { appointmentId } });
    try {
      await (
        await recordStoreForKey(db, a.voiceNote.objectKey)
      ).delete(a.voiceNote.objectKey);
    } catch {
      /* best effort */
    }
  }
  return {
    voice: null,
    canRecord: !CLOSED.has(a.status),
    maxSeconds: VOICE_MAX_SECONDS,
  };
}

/** The patient's view of a visit's voice message (null when there is none). */
export async function patientVisitVoice(
  db: PrismaClient,
  patientUserId: string,
  appointmentId: string,
) {
  const v = await db.visitVoiceNote.findFirst({
    where: { appointmentId, appointment: { patientUserId } },
  });
  return view(v);
}

/** The audio itself, for the visit's patient or doctor only. */
export async function readVisitVoice(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
) {
  const v = await db.visitVoiceNote.findFirst({
    where: {
      appointmentId,
      appointment: { OR: [{ patientUserId: userId }, { doctor: { userId } }] },
    },
  });
  if (!v) fail("NOT_FOUND", "Voice message not found.", 404);
  const body = await (
    await recordStoreForKey(db, v.objectKey)
  ).get(v.objectKey);
  return { body, contentType: v.contentType };
}

/** The patient pressed play: record the first time so the doctor sees "heard". */
export async function markVoiceHeard(
  db: PrismaClient,
  patientUserId: string,
  appointmentId: string,
  now = new Date(),
) {
  const r = await db.visitVoiceNote.updateMany({
    where: { appointmentId, appointment: { patientUserId }, heardAt: null },
    data: { heardAt: now },
  });
  if (!r.count) {
    const exists = await db.visitVoiceNote.count({
      where: { appointmentId, appointment: { patientUserId } },
    });
    if (!exists) fail("NOT_FOUND", "Voice message not found.", 404);
  }
  return { heard: true };
}
