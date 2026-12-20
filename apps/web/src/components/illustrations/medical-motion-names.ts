/** Names of the looping motion graphics (kept out of the client module so server code can read them). */
export const MOTION_NAMES = [
  "heartbeat",
  "breathing",
  "dna",
  "labBubbles",
  "pillReminder",
  "videoCall",
  "calendarBook",
  "feverCool",
  "microscope",
  "brainCalm",
] as const;
export type MotionName = (typeof MOTION_NAMES)[number];
