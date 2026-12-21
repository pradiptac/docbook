import { Linking } from "react-native";
import { router } from "expo-router";
import { api } from "./api";
import { docbookPath, webScreenHref } from "./web-session";

/**
 * Joins a video visit. DoctorX's own video page opens signed in inside the
 * app (camera and microphone allowed there); other providers open outside.
 */
export async function joinVideoVisit(appointmentId: string) {
  const session = await api.joinVideo(appointmentId);
  const url = session.videoJoinUrl;
  if (!url) throw new Error("The video room is not ready yet. Try again in a minute.");
  const path = docbookPath(url);
  if (path && path.startsWith("/video/")) {
    router.push(webScreenHref(path, "Video visit"));
    return;
  }
  if (!(await Linking.canOpenURL(url))) throw new Error("Could not open the video link on this device.");
  await Linking.openURL(url);
}

export function canJoinVideo(row: { modality?: string; status: string }) {
  return (
    row.modality === "TELEMEDICINE" &&
    (row.status === "CONFIRMED" || row.status === "CHECKED_IN" || row.status === "IN_CONSULTATION")
  );
}
