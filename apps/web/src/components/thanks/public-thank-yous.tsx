import { Heart, Quote } from "lucide-react";
import { ProfileSection } from "@/components/profile/profile-parts";
import { formatDate } from "@/lib/format-ist";

const TONES = [
  "bg-hue-rose-soft/60",
  "bg-hue-peach-soft/60",
  "bg-hue-lavender-soft/60",
  "bg-hue-mint-soft/60",
];
const INK = [
  "text-hue-rose",
  "text-hue-peach",
  "text-hue-lavender",
  "text-hue-mint",
];

/** Thank-you notes on the public profile. Shown only when the doctor turned them on. */
export function PublicThankYous({
  count,
  notes,
}: {
  count: number;
  notes: Array<{ id: string; from: string; body: string; at: string }>;
}) {
  return (
    <ProfileSection title="Thank-you notes" id="thank-you-notes">
      <p className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Heart className="size-4 text-hue-rose" aria-hidden />
        {count} patient{count === 1 ? "" : "s"} sent a note after their visit.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {notes.map((n, i) => (
          <li
            key={n.id}
            className={`flex flex-col gap-2 rounded-xl p-4 ${TONES[i % TONES.length]}`}
          >
            <div className="flex items-start gap-2">
              <Quote
                className={`mt-0.5 size-4 shrink-0 ${INK[i % INK.length]}`}
                aria-hidden
              />
              <p className="text-sm leading-relaxed">{n.body}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{n.from}</span> ·{" "}
              {formatDate(n.at)}
            </p>
          </li>
        ))}
      </ul>
    </ProfileSection>
  );
}
