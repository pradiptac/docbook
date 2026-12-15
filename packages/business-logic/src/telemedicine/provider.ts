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

export function getVideoRoomProvider(): VideoRoomProvider {
  if (shared) return shared;
  return createConsoleVideoRoomProvider();
}
