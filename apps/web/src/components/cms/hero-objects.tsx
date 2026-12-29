import { cn } from "@/lib/utils";

/** Our own pictures in /public/cms/objects, each with a movement that suits it. */
const MOVES: Record<string, string> = {
  heart: "cms-obj-beat",
  lungs: "cms-obj-breathe",
  stethoscope: "cms-obj-swing",
  dna: "cms-obj-turn",
  testTube: "cms-obj-swing",
  thermometer: "cms-obj-tilt",
  pills: "cms-obj-tilt",
  glasses: "cms-obj-tilt",
  bag: "cms-obj-tilt",
  brain: "cms-obj-breathe",
};

export type HeroObject = { object: string; url?: string };

/** Medical objects floating in the empty space left of the text, on wide screens. */
export function HeroObjects({ items, move, paused }: { items: HeroObject[]; move: boolean; paused: boolean }) {
  if (!items.length) return null;
  return (
    <div aria-hidden className={cn("cms-objs", items.length > 4 && "cms-objs-many", move && "cms-objs-move", paused && "cms-objs-paused")}>
      {items.map((it, i) => (
        <span key={i} className="cms-obj" style={{ ["--i" as string]: i }}>
          {/* Small WebP files, or a picture from our own store. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={it.url ?? `/cms/objects/${it.object}.webp`}
            alt=""
            width={256}
            height={256}
            loading="lazy"
            decoding="async"
            className={it.url ? undefined : MOVES[it.object]}
          />
        </span>
      ))}
    </div>
  );
}
