import { cn } from "@/lib/utils";

/**
 * Plan L2: the plate check, drawn. Half the plate is vegetables, a quarter
 * protein and a quarter grain, with a bowl of curd and a fruit on the side.
 * A part fills with colour once it is on today's plate.
 */

const CX = 64;
const CY = 64;
const R = 48;

function arc(start: number, end: number) {
  const p = (a: number) => [CX + R * Math.cos(a), CY + R * Math.sin(a)];
  const [x1, y1] = p(start);
  const [x2, y2] = p(end);
  const large = end - start > Math.PI ? 1 : 0;
  return `M${CX} ${CY}L${x1} ${y1}A${R} ${R} 0 ${large} 1 ${x2} ${y2}Z`;
}

const PARTS = [
  // left half
  {
    key: "veg",
    d: arc(Math.PI / 2, (3 * Math.PI) / 2),
    on: "fill-hue-mint",
    label: [36, 68],
  },
  // top right quarter
  {
    key: "protein",
    d: arc((3 * Math.PI) / 2, 2 * Math.PI),
    on: "fill-hue-peach",
    label: [82, 48],
  },
  // bottom right quarter
  {
    key: "grain",
    d: arc(0, Math.PI / 2),
    on: "fill-hue-amber",
    label: [82, 84],
  },
] as const;

export function PlatePicture({
  plate,
  className,
  labels,
}: {
  plate: string[];
  className?: string;
  /** Short names drawn on each part, e.g. { veg: "Veg" }. */
  labels?: Partial<Record<string, string>>;
}) {
  const has = (k: string) => plate.includes(k);
  return (
    <svg
      viewBox="0 0 176 128"
      className={cn("h-auto w-full", className)}
      aria-hidden
    >
      {/* plate rim */}
      <circle
        cx={CX}
        cy={CY}
        r={R + 10}
        className="fill-card stroke-border"
        strokeWidth="2"
      />
      {PARTS.map((p) => (
        <path
          key={p.key}
          d={p.d}
          className={cn(
            "transition-colors duration-300",
            has(p.key) ? p.on : "fill-muted",
            "stroke-card",
          )}
          strokeWidth="3"
        />
      ))}
      {labels
        ? PARTS.map((p) => (
            <text
              key={p.key}
              x={p.label[0]}
              y={p.label[1]}
              textAnchor="middle"
              className={cn(
                "text-[9px] font-semibold",
                has(p.key) ? "fill-white" : "fill-muted-foreground",
              )}
            >
              {labels[p.key]}
            </text>
          ))
        : null}
      {/* curd bowl */}
      <path
        d="M128 36h36a18 18 0 0 1-36 0Z"
        className={cn(
          "transition-colors duration-300",
          has("curd") ? "fill-hue-sky" : "fill-muted",
          "stroke-border",
        )}
        strokeWidth="1.5"
      />
      <ellipse
        cx="146"
        cy="36"
        rx="18"
        ry="4"
        className={has("curd") ? "fill-hue-sky-soft" : "fill-card"}
      />
      {/* fruit */}
      <circle
        cx="146"
        cy="94"
        r="14"
        className={cn(
          "transition-colors duration-300",
          has("fruit") ? "fill-hue-rose" : "fill-muted",
          "stroke-border",
        )}
        strokeWidth="1.5"
      />
      <path
        d="M146 80c1-5 4-7 8-8"
        className="fill-none stroke-hue-mint"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
