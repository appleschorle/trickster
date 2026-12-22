import type { ReactNode } from "react";
import { toggleTheme, useTheme } from "./theme";
import { STAR_PATH } from "../PlayingCard/cardPaths";

function StarIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR_PATH} fill="var(--gold)" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function ThemeToggle() {
  const theme = useTheme();
  const label =
    theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      className="icon-button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function Brand({ title = "TRICKSTER" }: { title?: string }) {
  return (
    <div className="brand">
      <StarIcon size={24} />
      <span>{title}</span>
    </div>
  );
}

interface TopBarProps {
  start?: ReactNode;
  center?: ReactNode;
  end?: ReactNode;
}

export function TopBar({ start, center, end }: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar-side">{start}</div>
      <div className="top-bar-center">{center}</div>
      <div className="top-bar-side is-end">
        {end}
        <ThemeToggle />
      </div>
    </header>
  );
}
