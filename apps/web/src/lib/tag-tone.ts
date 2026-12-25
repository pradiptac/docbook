/** Plan E2: calm colours for the doctor's patient tags. Same tag, same colour, everywhere. */
const TONES = [
  "bg-hue-teal-soft text-hue-teal",
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-peach-soft text-hue-peach",
  "bg-hue-mint-soft text-hue-mint",
  "bg-hue-amber-soft text-hue-amber",
  "bg-hue-rose-soft text-hue-rose",
];

export function tagTone(tag: string) {
  let h = 0;
  for (const ch of tag) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length]!;
}
