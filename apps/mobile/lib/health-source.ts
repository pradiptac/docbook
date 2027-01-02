import type { PhoneKind, PhoneRaw } from "@docbook/validation";

/**
 * What the app needs from a phone health app. Android and iPhone have their
 * own file (health-source.android.ts, health-source.ios.ts); this one is for
 * places without such an app, like the web.
 */
export type HealthSource = {
  platform: "health_connect" | "apple_health";
  /** ready, install (Health Connect is missing or old) or none. */
  status: () => Promise<"ready" | "install" | "none">;
  /** Asks the person, and gives back what they allowed. */
  ask: (kinds: PhoneKind[]) => Promise<PhoneKind[]>;
  /** Everything for the India days `from` to `to`. A kind that cannot be read is left out. */
  read: (kinds: PhoneKind[], from: string, to: string) => Promise<PhoneRaw>;
  openStore?: () => Promise<unknown>;
  openSettings: () => void;
};

export const healthSource: HealthSource | null = null;
