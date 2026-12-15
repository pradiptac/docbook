export type VideoRoom = {
  provider: string;
  roomId: string;
  joinUrl: string;
};

export type VideoRoomProvider = {
  name: string;
  createRoom(appointmentId: string): Promise<VideoRoom>;
};

let shared: VideoRoomProvider | undefined;

export function setVideoRoomProviderForTests(
  provider: VideoRoomProvider | undefined,
) {
  shared = provider;
}

export function createConsoleVideoRoomProvider(
  appOrigin = process.env.APP_URL?.trim() || "http://localhost:3000",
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

/**
 * Twilio Video–shaped adapter. Activates when TWILIO_ACCOUNT_SID +
 * TWILIO_API_KEY_SID + TWILIO_API_KEY_SECRET are set. Creates a deterministic
 * room id and join URL; token minting can replace the URL when product wires
 * Access Tokens.
 */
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
      const joinUrl = `${base}/video/${encodeURIComponent(roomId)}?appointmentId=${encodeURIComponent(appointmentId)}&provider=twilio`;
      console.info(
        `[docbook:video:twilio] account=${accountSid.slice(0, 6)}… key=${apiKeySid.slice(0, 6)}… secretConfigured=${Boolean(apiKeySecret)} room=${roomId}`,
      );
      return { provider: "twilio", roomId, joinUrl };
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
