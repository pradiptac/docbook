import type { DoseForm } from "@docbook/business-logic";

/**
 * Plan H2: a small, calm picture of the medicine's form for the dose chart.
 * Injections show a vial, not a needle.
 */
export function DoseFormArt({
  form,
  className = "size-12",
}: {
  form: DoseForm;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 48 48",
    className,
    "aria-hidden": true,
    focusable: false,
  } as const;
  switch (form) {
    case "capsule":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#EDE7FB" />
          <g transform="rotate(-35 24 24)">
            <rect
              x="10"
              y="17"
              width="28"
              height="14"
              rx="7"
              fill="#fff"
              stroke="#7C5CCB"
              strokeWidth="2"
            />
            <path d="M24 17h7a7 7 0 0 1 0 14h-7z" fill="#9B7FE0" />
          </g>
        </svg>
      );
    case "liquid":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#FDEBDD" />
          <rect x="18" y="9" width="10" height="5" rx="1.5" fill="#C0682F" />
          <path
            d="M16 16h14v4l2 3v14a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V23l2-3z"
            fill="#fff"
            stroke="#C0682F"
            strokeWidth="2"
          />
          <path
            d="M15 29h16v8a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2z"
            fill="#F2A36B"
          />
          <ellipse
            cx="37"
            cy="33"
            rx="4"
            ry="2.4"
            fill="#fff"
            stroke="#C0682F"
            strokeWidth="1.5"
          />
        </svg>
      );
    case "drops":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#DDF0FB" />
          <rect x="19" y="8" width="8" height="7" rx="2" fill="#2E7FB8" />
          <path
            d="M18 15h10v13a5 5 0 0 1-10 0z"
            fill="#fff"
            stroke="#2E7FB8"
            strokeWidth="2"
          />
          <path
            d="M23 33c-2.5 3-3.5 4.6-3.5 6a3.5 3.5 0 0 0 7 0c0-1.4-1-3-3.5-6z"
            fill="#5BA9DE"
          />
        </svg>
      );
    case "injection":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#E2F5EC" />
          <rect x="18" y="8" width="12" height="6" rx="1.5" fill="#2F8F67" />
          <rect
            x="20"
            y="14"
            width="8"
            height="3"
            fill="#2F8F67"
            opacity=".6"
          />
          <rect
            x="16"
            y="17"
            width="16"
            height="23"
            rx="4"
            fill="#fff"
            stroke="#2F8F67"
            strokeWidth="2"
          />
          <rect x="18" y="27" width="12" height="11" rx="2" fill="#7FD0AB" />
        </svg>
      );
    case "inhaler":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#DDF0FB" />
          <rect x="19" y="8" width="10" height="20" rx="3" fill="#5BA9DE" />
          <path
            d="M15 26h18v8a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4z"
            fill="#fff"
            stroke="#2E7FB8"
            strokeWidth="2"
          />
          <rect x="15" y="37" width="12" height="4" rx="1.5" fill="#2E7FB8" />
        </svg>
      );
    case "cream":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#FCF1D6" />
          <path
            d="M10 18h22l6 4v4l-6 4H10z"
            fill="#fff"
            stroke="#B58712"
            strokeWidth="2"
          />
          <rect x="6" y="19" width="5" height="10" rx="1.5" fill="#B58712" />
          <path
            d="M14 22h14"
            stroke="#E8C25A"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );
    case "sachet":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#FDE7EC" />
          <path
            d="M13 11h22v26H13z"
            fill="#fff"
            stroke="#C24E6E"
            strokeWidth="2"
          />
          <path
            d="M13 11l2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3"
            fill="none"
            stroke="#C24E6E"
            strokeWidth="1.5"
          />
          <circle cx="24" cy="26" r="5" fill="#EE8DA6" />
        </svg>
      );
    case "tablet":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#D9F2EF" />
          <circle
            cx="20"
            cy="22"
            r="9"
            fill="#fff"
            stroke="#1F8A7E"
            strokeWidth="2"
          />
          <path
            d="M14 22h12"
            stroke="#1F8A7E"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="31" cy="31" r="6.5" fill="#6CC5B9" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="4" y="4" width="40" height="40" rx="12" fill="#EEF1F4" />
          <rect
            x="14"
            y="14"
            width="20"
            height="20"
            rx="6"
            fill="#fff"
            stroke="#5B6B7A"
            strokeWidth="2"
          />
          <path
            d="M24 19v10M19 24h10"
            stroke="#5B6B7A"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
