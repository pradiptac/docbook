import type { ExerciseFocus, ExercisePose } from "@docbook/business-logic";
import { cn } from "@/lib/utils";

/**
 * Plan L1: a simple drawn picture of an exercise: a figure in the starting
 * position and a soft mark on the part of the body that works.
 */

type P = [number, number];
type Figure = {
  head: P;
  shoulder: P;
  hip: P;
  /** [elbow, hand] for the near arm and, optionally, the far arm. */
  arms: [P, P][];
  /** [knee, foot] for the near leg and, optionally, the far leg. */
  legs: [P, P][];
  /** Props such as a chair or wall, as line segments. */
  props?: [P, P][];
};

const FLOOR = 70;

const FIGURES: Record<ExercisePose, Figure> = {
  lie_back: {
    head: [16, 61],
    shoulder: [25, 64],
    hip: [58, 65],
    arms: [
      [
        [36, 66],
        [47, 66],
      ],
    ],
    legs: [
      [
        [77, 65],
        [96, 65],
      ],
      [
        [76, 62],
        [94, 58],
      ],
    ],
  },
  lie_knees_bent: {
    head: [16, 61],
    shoulder: [25, 64],
    hip: [56, 65],
    arms: [
      [
        [36, 66],
        [47, 66],
      ],
    ],
    legs: [
      [
        [71, 48],
        [86, 66],
      ],
      [
        [73, 50],
        [89, 67],
      ],
    ],
  },
  lie_front: {
    head: [22, 49],
    shoulder: [30, 56],
    hip: [62, 65],
    arms: [
      [
        [31, 63],
        [35, 68],
      ],
    ],
    legs: [
      [
        [80, 66],
        [100, 66],
      ],
    ],
  },
  all_fours: {
    head: [26, 30],
    shoulder: [35, 35],
    hip: [74, 35],
    arms: [
      [
        [35, 51],
        [35, 68],
      ],
    ],
    legs: [
      [
        [76, 66],
        [98, 67],
      ],
    ],
  },
  sit_chair: {
    head: [62, 11],
    shoulder: [63, 20],
    hip: [65, 44],
    arms: [
      [
        [59, 32],
        [51, 40],
      ],
    ],
    legs: [
      [
        [45, 44],
        [44, 69],
      ],
    ],
    props: [
      [
        [52, 46],
        [78, 46],
      ],
      [
        [78, 46],
        [78, 18],
      ],
      [
        [54, 46],
        [54, 70],
      ],
      [
        [76, 46],
        [76, 70],
      ],
    ],
  },
  stand: {
    head: [60, 9],
    shoulder: [60, 18],
    hip: [60, 43],
    arms: [
      [
        [55, 31],
        [53, 42],
      ],
      [
        [65, 31],
        [67, 42],
      ],
    ],
    legs: [
      [
        [57, 56],
        [56, 69],
      ],
      [
        [63, 56],
        [64, 69],
      ],
    ],
  },
  stand_wall: {
    head: [62, 9],
    shoulder: [62, 18],
    hip: [62, 43],
    arms: [
      [
        [75, 17],
        [93, 16],
      ],
    ],
    legs: [
      [
        [60, 56],
        [59, 69],
      ],
      [
        [65, 56],
        [66, 69],
      ],
    ],
    props: [
      [
        [96, 4],
        [96, 70],
      ],
    ],
  },
  stand_one_leg: {
    head: [58, 9],
    shoulder: [58, 18],
    hip: [58, 43],
    arms: [
      [
        [70, 26],
        [84, 30],
      ],
    ],
    legs: [
      [
        [58, 56],
        [58, 69],
      ],
      [
        [64, 54],
        [72, 60],
      ],
    ],
    props: [
      [
        [86, 26],
        [86, 70],
      ],
      [
        [86, 44],
        [100, 44],
      ],
      [
        [100, 44],
        [100, 70],
      ],
    ],
  },
};

const mid = (a: P, b: P, t = 0.5): P => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

function focusPoint(f: Figure, focus: ExerciseFocus): P {
  const leg = f.legs[0]!;
  switch (focus) {
    case "knee":
      return leg[0];
    case "hip":
      return f.hip;
    case "ankle":
      return leg[1];
    case "back":
      return mid(f.shoulder, f.hip, 0.7);
    case "neck":
      return mid(f.head, f.shoulder, 0.6);
    case "shoulder":
      return f.shoulder;
    case "chest":
      return mid(f.shoulder, f.hip, 0.25);
    case "belly":
      return mid(f.shoulder, f.hip, 0.6);
  }
}

const line = (a: P, b: P) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;

export function ExercisePicture({
  pose,
  focus,
  className,
  label,
}: {
  pose: ExercisePose;
  focus: ExerciseFocus;
  className?: string;
  label?: string;
}) {
  const f = FIGURES[pose] ?? FIGURES.stand;
  const [fx, fy] = focusPoint(f, focus);
  const near = [
    line(f.shoulder, f.hip),
    ...f.arms
      .slice(0, 1)
      .flatMap(([e, h]) => [line(f.shoulder, e), line(e, h)]),
    ...f.legs.slice(0, 1).flatMap(([k, ft]) => [line(f.hip, k), line(k, ft)]),
  ].join("");
  const far = [
    ...f.arms.slice(1).flatMap(([e, h]) => [line(f.shoulder, e), line(e, h)]),
    ...f.legs.slice(1).flatMap(([k, ft]) => [line(f.hip, k), line(k, ft)]),
  ].join("");
  return (
    <svg
      viewBox="0 0 120 80"
      className={cn("h-auto w-full", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <rect
        x="0"
        y="0"
        width="120"
        height="80"
        rx="10"
        className="fill-hue-teal-soft/50"
      />
      <line
        x1="6"
        y1={FLOOR + 1.5}
        x2="114"
        y2={FLOOR + 1.5}
        className="stroke-border"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {f.props?.map(([a, b], i) => (
        <path
          key={i}
          d={line(a, b)}
          className="stroke-muted-foreground/40"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      ))}
      <circle
        cx={fx}
        cy={fy}
        r="8"
        className="fill-hue-peach-soft stroke-hue-peach"
        strokeWidth="1.2"
      />
      {far ? (
        <path
          d={far}
          className="stroke-hue-teal/45"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : null}
      <path
        d={near}
        className="stroke-hue-teal"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx={f.head[0]} cy={f.head[1]} r="5.5" className="fill-hue-teal" />
    </svg>
  );
}
