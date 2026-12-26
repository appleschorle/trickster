import { useId, type ReactNode } from "react";
import type { Suit } from "../../game/types";
import { SUIT_PATHS } from "./PlayingCard/cardPaths";
import type { Locale } from "../../i18n";

const CROWN_PATH = "M3 18h18l-2-10-5 4-2-7-2 7-5-4z";

export function SuitIcon({ suit, size = 20 }: { suit: Suit; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={SUIT_PATHS[suit]}
        fill={`var(--${suit.toLowerCase()}-icon, var(--${suit.toLowerCase()}))`}
      />
    </svg>
  );
}

export function AllSuitsIcon({ size = 10 }: { size?: number }) {
  return (
    <span className="all-suits" aria-hidden="true">
      {(["Clubs", "Diamonds", "Hearts", "Spades"] as const).map((suit) => (
        <SuitIcon key={suit} suit={suit} size={size} />
      ))}
    </span>
  );
}

export function CrownIcon({
  size = 20,
  filled = false,
}: {
  size?: number;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 1.5 : 2}
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={CROWN_PATH} />
    </svg>
  );
}

export function StrokeIcon({
  size = 20,
  strokeWidth = 2,
  children,
}: {
  size?: number;
  strokeWidth?: number;
  children: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function BackIcon() {
  return (
    <StrokeIcon size={18}>
      <path d="M15 6l-6 6 6 6" />
    </StrokeIcon>
  );
}

export function RulesIcon() {
  return (
    <StrokeIcon>
      <path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5a2.5 2.5 0 0 0-2.5 2.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H19v-4M9 8h6" />
    </StrokeIcon>
  );
}

export function TutorialIcon() {
  return (
    <StrokeIcon>
      <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01" />
    </StrokeIcon>
  );
}

export function ExitIcon() {
  return (
    <StrokeIcon>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </StrokeIcon>
  );
}

export function BlockedBadge() {
  return (
    <span className="blocked-badge" aria-hidden="true">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="8" />
        <path d="M6.5 6.5l11 11" />
      </svg>
    </span>
  );
}

export function ArmchairIcon() {
  const id = useId();
  const leather = `${id}-leather`;
  const roll = `${id}-roll`;
  const shine = `${id}-shine`;
  const tufts = [
    [15, 8],
    [24, 8],
    [33, 8],
    [19.5, 13],
    [28.5, 13],
    [15, 18],
    [24, 18],
    [33, 18],
  ];
  return (
    <svg
      className="armchair"
      width="52"
      height="46"
      viewBox="0 0 52 46"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={leather} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--leather-light)" />
          <stop offset="0.55" stopColor="var(--leather)" />
          <stop offset="1" stopColor="var(--leather-dark)" />
        </linearGradient>
        <linearGradient id={roll} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--leather-light)" />
          <stop offset="1" stopColor="var(--leather)" />
        </linearGradient>
        <radialGradient id={shine} cx="0.4" cy="0.25" r="0.6">
          <stop offset="0" stopColor="white" stopOpacity="0.35" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="26"
        cy="43.5"
        rx="21"
        ry="2"
        fill="color-mix(in srgb, var(--chair-shade) 25%, transparent)"
      />
      <rect
        x="9"
        y="38"
        width="3.5"
        height="5"
        rx="1"
        fill="var(--chair-leg)"
      />
      <rect
        x="39.5"
        y="38"
        width="3.5"
        height="5"
        rx="1"
        fill="var(--chair-leg)"
      />
      <path
        d="M10 24V9.5C10 5 13 2.5 17 2.5h18c4 0 7 2.5 7 7V24z"
        fill={`url(#${leather})`}
      />
      <path
        d="M10 24V9.5C10 5 13 2.5 17 2.5h18c4 0 7 2.5 7 7V24z"
        fill={`url(#${shine})`}
      />
      <g
        stroke="color-mix(in srgb, var(--chair-shade) 35%, transparent)"
        strokeWidth="0.7"
        fill="none"
      >
        <path d="M15 8l4.5 5-4.5 5M24 8l-4.5 5 4.5 5M24 8l4.5 5-4.5 5M33 8l-4.5 5 4.5 5" />
      </g>
      {tufts.map(([x, y]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r="1.1"
          fill="color-mix(in srgb, var(--chair-shade) 65%, transparent)"
        />
      ))}
      <rect
        x="12.5"
        y="23"
        width="27"
        height="9"
        rx="3"
        fill={`url(#${roll})`}
      />
      <path
        d="M13.5 24.5h25"
        stroke="color-mix(in srgb, var(--sheen) 25%, transparent)"
        strokeWidth="1"
      />
      <rect
        x="4"
        y="16"
        width="10"
        height="22"
        rx="4"
        fill={`url(#${leather})`}
      />
      <rect
        x="38"
        y="16"
        width="10"
        height="22"
        rx="4"
        fill={`url(#${leather})`}
      />
      <ellipse cx="9" cy="17.5" rx="5.5" ry="3.6" fill={`url(#${roll})`} />
      <ellipse cx="43" cy="17.5" rx="5.5" ry="3.6" fill={`url(#${roll})`} />
      <ellipse
        cx="9"
        cy="17.5"
        rx="2"
        ry="1.3"
        fill="color-mix(in srgb, var(--chair-shade) 30%, transparent)"
      />
      <ellipse
        cx="43"
        cy="17.5"
        rx="2"
        ry="1.3"
        fill="color-mix(in srgb, var(--chair-shade) 30%, transparent)"
      />
      <rect
        x="4"
        y="31.5"
        width="44"
        height="7"
        rx="2.5"
        fill={`url(#${leather})`}
      />
      <g fill="var(--chair-nail)">
        {[7, 11, 15, 19, 23, 27, 31, 35, 39, 43].map((x) => (
          <circle key={x} cx={x + 1} cy="33.2" r="0.75" />
        ))}
      </g>
    </svg>
  );
}

const FLAGS: Record<Locale, ReactNode> = {
  en: (
    <>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#c8102e" strokeWidth="3" />
      <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" />
      <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="7" />
    </>
  ),
  de: (
    <>
      <rect width="60" height="13.4" fill="#000" />
      <rect y="13.3" width="60" height="13.4" fill="#d00" />
      <rect y="26.6" width="60" height="13.4" fill="#ffce00" />
    </>
  ),
  lt: (
    <>
      <rect width="60" height="13.4" fill="#fdb913" />
      <rect y="13.3" width="60" height="13.4" fill="#006a44" />
      <rect y="26.6" width="60" height="13.4" fill="#c1272d" />
    </>
  ),
};

export function Flag({ locale, size = 24 }: { locale: Locale; size?: number }) {
  return (
    <svg
      className="flag"
      width={size}
      height={(size * 2) / 3}
      viewBox="0 0 60 40"
      aria-hidden="true"
    >
      {FLAGS[locale]}
    </svg>
  );
}

export function PrevStepIcon() {
  return (
    <StrokeIcon size={22}>
      <path d="M18 5L8 12l10 7zM5 5v14" />
    </StrokeIcon>
  );
}

export function NextStepIcon() {
  return (
    <StrokeIcon size={22}>
      <path d="M6 5l10 7-10 7zM19 5v14" />
    </StrokeIcon>
  );
}

export function RestartIcon() {
  return (
    <StrokeIcon size={22}>
      <path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5" />
    </StrokeIcon>
  );
}

export function CloseIcon() {
  return (
    <StrokeIcon size={22}>
      <path d="M6 6l12 12M18 6L6 18" />
    </StrokeIcon>
  );
}
