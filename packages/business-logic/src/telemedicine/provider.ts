import { createHmac } from "node:crypto";

export type VideoRoom = {
  provider: string;
  roomId: string;
  joinUrl: string;
  /** Twilio Access Token when Twilio credentials are configured. */
  accessToken?: string;
};

export type VideoRoomProvider = {
  name: string;
  createRoom(appointmentId: string): Promise<VideoRoom>;
  /** Mint a join token for an existing room (Twilio); optional for console. */
  mintAccessToken?(
    appointmentId: string,
    roomId: string,
  ): Promise<string | undefined>;
};

let shared: VideoRoomProvider | undefined;

export function setVideoRoomProviderForTests(
  provider: VideoRoomProvider | undefined,
) {
  shared = provider;
}

export function createConsoleVideoRoomProvider(
  appOrigin = process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000",
): VideoRoomProvider {
  const base = appOrigin.replace(/\/$/, "");
  return {
    name: "console",
    async createRoom(appointmentId) {
      const roomId = `mock_${appointmentId.slice(0, 12)}_${Date.now().toString(36)}`;
      const joinUrl = `${base}/video/${encodeURIComponent(roomId)}?appointmentId=${encodeURIComponent(appointmentId)}`;
      console.info(
        `[docbook:video:${roomId}] appointment=${appointmentId} join=${joinUrl}`,
      );
      return { provider: "console", roomId, joinUrl };
    },
  };
}

function base64url(input: Buffer | string) {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/** Minimal JWT (HS256) for Twilio Video Access Tokens. */
function mintTwilioAccessToken(input: {
  accountSid: string;
  apiKeySid: string;
  apiKeySecret: string;
  identity: string;
  roomName: string;
  ttlSec?: number;
}) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (input.ttlSec ?? 3600);
  const header = { typ: "JWT", alg: "HS256", cty: "twilio-fpa;v=1" };
  const grants = {
    identity: input.identity,
    video: { room: input.roomName },
  };
  const payload = {
    jti: `${input.apiKeySid}-${now}`,
    iss: input.apiKeySid,
    sub: input.accountSid,
    nbf: now,
    exp,
    grants,
  };
  const h = base64url(JSON.stringify(header));
  const p = base64url(JSON.stringify(payload));
  const sig = createHmac("sha256", input.apiKeySecret)
    .update(`${h}.${p}`)
    .digest();
  return `${h}.${p}.${base64url(sig)}`;
}

export function createTwilioVideoRoomProvider(
  appOrigin = process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000",
): VideoRoomProvider {
  const accountSid = process.env.TWILIO_ACCOUNT_SID!.trim();
  const apiKeySid = process.env.TWILIO_API_KEY_SID!.trim();
  const apiKeySecret = process.env.TWILIO_API_KEY_SECRET!.trim();
  const base = appOrigin.replace(/\/$/, "");

  return {
    name: "twilio",
    async createRoom(appointmentId) {
      const roomId = `tw_${appointmentId.slice(0, 10)}_${Date.now().toString(36)}`;
      const accessToken = mintTwilioAccessToken({
        accountSid,
        apiKeySid,
        apiKeySecret,
        identity: `appt_${appointmentId.slice(0, 16)}`,
        roomName: roomId,
      });
      const joinUrl = `${base}/video/${encodeURIComponent(roomId)}?appointmentId=${encodeURIComponent(appointmentId)}&provider=twilio`;
      console.info(
        `[docbook:video:twilio] account=${accountSid.slice(0, 6)}… room=${roomId} tokenMinted=true`,
      );
      return { provider: "twilio", roomId, joinUrl, accessToken };
    },
    async mintAccessToken(appointmentId, roomId) {
      return mintTwilioAccessToken({
        accountSid,
        apiKeySid,
        apiKeySecret,
        identity: `appt_${appointmentId.slice(0, 16)}`,
        roomName: roomId,
      });
    },
  };
}

export function getVideoRoomProvider(): VideoRoomProvider {
  if (shared) return shared;
  if (
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
    process.env.TWILIO_API_KEY_SID?.trim() &&
    process.env.TWILIO_API_KEY_SECRET?.trim()
  ) {
    return createTwilioVideoRoomProvider();
  }
  return createConsoleVideoRoomProvider();
}
