import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { api } from "./api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function platformLabel(): "ios" | "android" | "web" | "unknown" {
  if (Platform.OS === "ios") return "ios";
  if (Platform.OS === "android") return "android";
  if (Platform.OS === "web") return "web";
  return "unknown";
}

/**
 * Android 8+ only shows notifications on a channel, and the permission prompt
 * on Android 13+ does not appear until one exists. Safe to call repeatedly.
 */
export async function ensureDefaultNotificationChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Visits and reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: "#0f766e",
  });
}

/** Register for Expo push and upsert token on the API. Safe to call repeatedly. */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    // Simulators cannot receive Expo push tokens reliably.
    return null;
  }

  await ensureDefaultNotificationChannel();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== "granted") return null;

  const rawProjectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  // Placeholder UUID from scaffold — replace via `npx eas-cli init` before store/OTA builds.
  const projectId =
    rawProjectId &&
    rawProjectId !== "00000000-0000-4000-8000-000000000001"
      ? rawProjectId
      : undefined;
  if (!projectId) {
    console.warn(
      "[push] Missing real EAS projectId in app.json (extra.eas.projectId). Skipping Expo push registration.",
    );
    return null;
  }
  const tokenResponse = await Notifications.getExpoPushTokenAsync({
    projectId,
  });
  const token = tokenResponse.data;
  if (!token) return null;

  await api.registerDevice({
    token,
    platform: platformLabel(),
    appVersion: Constants.expoConfig?.version,
  });
  return token;
}

export async function unregisterPushToken(token: string | null) {
  if (!token) return;
  try {
    await api.unregisterDevice(token);
  } catch {
    // best-effort
  }
}
