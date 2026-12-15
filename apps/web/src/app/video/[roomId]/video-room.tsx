"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type JoinResponse = {
  id?: string;
  videoRoomId?: string | null;
  videoJoinUrl?: string | null;
  videoProvider?: string | null;
  accessToken?: string | null;
  message?: string;
};

export function VideoRoom({
  roomId,
  appointmentId,
}: {
  roomId: string;
  appointmentId: string | null;
}) {
  const localRef = useRef<HTMLDivElement>(null);
  const remoteRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("Connecting…");
  const [provider, setProvider] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const roomRef = useRef<{
    disconnect: () => void;
    localParticipant: {
      audioTracks: Map<string, { track?: { enable: () => void; disable: () => void } | null }>;
      videoTracks: Map<string, { track?: { enable: () => void; disable: () => void } | null }>;
    };
  } | null>(null);

  useEffect(() => {
    if (!appointmentId) {
      setError("Missing appointmentId. Open Join video from your visits.");
      setStatus("Idle");
      return;
    }

    let cancelled = false;

    async function connect() {
      setError(null);
      setStatus("Joining…");
      try {
        const res = await fetch(
          `/api/v1/appointments/${encodeURIComponent(appointmentId!)}/video/join`,
          { method: "POST" },
        );
        const body = (await res.json().catch(() => null)) as JoinResponse | null;
        if (!res.ok) {
          throw new Error(body?.message ?? "Could not join video.");
        }
        if (cancelled) return;

        setProvider(body?.videoProvider ?? null);
        const token = body?.accessToken;
        const activeRoomId = body?.videoRoomId ?? roomId;

        if (!token || body?.videoProvider !== "twilio") {
          setStatus("Mock room ready");
          return;
        }

        const Video = await import("twilio-video");
        const room = await Video.connect(token, {
          name: activeRoomId,
          audio: true,
          video: { width: 640 },
        });
        if (cancelled) {
          room.disconnect();
          return;
        }
        roomRef.current = room;
        setStatus("Connected");

        const attachTrack = (
          track: { kind: string; attach: () => HTMLElement },
          container: HTMLDivElement | null,
        ) => {
          if (!container) return;
          const el = track.attach();
          el.className =
            track.kind === "video"
              ? "h-full w-full object-cover"
              : "sr-only";
          container.appendChild(el);
        };

        const clear = (container: HTMLDivElement | null) => {
          if (!container) return;
          while (container.firstChild) container.removeChild(container.firstChild);
        };

        room.localParticipant.tracks.forEach((pub) => {
          if (pub.track) attachTrack(pub.track as never, localRef.current);
        });

        const attachParticipant = (participant: {
          tracks: Map<
            string,
            { track: { kind: string; attach: () => HTMLElement } | null }
          >;
          on: (event: string, cb: (pub: { track: unknown }) => void) => void;
        }) => {
          participant.tracks.forEach((pub) => {
            if (pub.track) attachTrack(pub.track as never, remoteRef.current);
          });
          participant.on("trackSubscribed", (track) => {
            attachTrack(track as never, remoteRef.current);
          });
        };

        room.participants.forEach((p) => attachParticipant(p as never));
        room.on("participantConnected", (p) => attachParticipant(p as never));
        room.on("disconnected", () => {
          clear(localRef.current);
          clear(remoteRef.current);
          setStatus("Disconnected");
        });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Video failed.");
          setStatus("Error");
        }
      }
    }

    void connect();

    return () => {
      cancelled = true;
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, [appointmentId, roomId]);

  function toggleMute() {
    const room = roomRef.current;
    if (!room) return;
    room.localParticipant.audioTracks.forEach((pub) => {
      if (muted) pub.track?.enable?.();
      else pub.track?.disable?.();
    });
    setMuted((v) => !v);
  }

  function toggleCamera() {
    const room = roomRef.current;
    if (!room) return;
    room.localParticipant.videoTracks.forEach((pub) => {
      if (cameraOff) pub.track?.enable?.();
      else pub.track?.disable?.();
    });
    setCameraOff((v) => !v);
  }

  function leave() {
    roomRef.current?.disconnect();
    roomRef.current = null;
    setStatus("Left");
  }

  const isTwilioLive = provider === "twilio" && status === "Connected";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Telemedicine
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Video consult
        </h1>
        <p className="text-muted-foreground">
          Room {roomId}
          {appointmentId ? ` · ${appointmentId.slice(0, 8)}…` : ""} · {status}
        </p>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {provider === "console" || (provider && provider !== "twilio") ? (
        <section className="uv-panel flex min-h-48 flex-col items-center justify-center gap-2 p-8 text-center">
          <p className="font-heading text-2xl font-medium">Mock room</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Console provider — set Twilio credentials for live WebRTC. Both
            participants open Join video from their appointment.
          </p>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="uv-panel relative aspect-video overflow-hidden bg-black/90">
            <div ref={remoteRef} className="absolute inset-0" />
            <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-xs text-white">
              Remote
            </span>
          </div>
          <div className="uv-panel relative aspect-video overflow-hidden bg-black/80">
            <div ref={localRef} className="absolute inset-0" />
            <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-xs text-white">
              You
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {isTwilioLive ? (
          <>
            <button
              type="button"
              className="uv-btn-secondary h-10"
              onClick={toggleMute}
            >
              {muted ? "Unmute" : "Mute"}
            </button>
            <button
              type="button"
              className="uv-btn-secondary h-10"
              onClick={toggleCamera}
            >
              {cameraOff ? "Camera on" : "Camera off"}
            </button>
            <button
              type="button"
              className="uv-btn-primary h-10"
              onClick={leave}
            >
              Leave
            </button>
          </>
        ) : null}
        <Link href="/patient/appointments" className="uv-btn-ghost h-10">
          Back to visits
        </Link>
        <Link href="/doctor/appointments" className="uv-btn-ghost h-10">
          Doctor queue
        </Link>
      </div>
    </div>
  );
}
