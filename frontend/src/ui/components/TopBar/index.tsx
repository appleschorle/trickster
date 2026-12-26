import type { ReactNode } from "react";
import { toggleTheme, useTheme } from "./theme";
import { toggleZen, useZen } from "./zen";
import { StrokeIcon } from "../Icons";
import { Toolbar, ToolbarButton } from "../Toolbar";
import { STAR_PATH } from "../PlayingCard/cardPaths";
import {
  LOCALES,
  LOCALE_NAMES,
  isLocale,
  setLocale,
  t,
  useLocale,
} from "../../../i18n";

function StarIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR_PATH} fill="var(--gold)" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <StrokeIcon>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </StrokeIcon>
  );
}

function SunIcon() {
  return (
    <StrokeIcon>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </StrokeIcon>
  );
}

export function ThemeToggle() {
  const theme = useTheme();
  const label = theme === "dark" ? t("theme.toLight") : t("theme.toDark");
  return (
    <ToolbarButton label={label} onClick={toggleTheme}>
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </ToolbarButton>
  );
}

export function ZenToggle() {
  const zen = useZen();
  return (
    <ToolbarButton label={t("zen.label")} onClick={toggleZen} pressed={zen}>
      <StrokeIcon>
        <path
          d="M12 21V9M12 13c-4 0-7-2.5-7-7 4 0 7 2.5 7 7zM12 16c0-3.5 2.5-6 7-6 0 4-3 6-7 6z"
          fill={zen ? "currentColor" : "none"}
        />
      </StrokeIcon>
    </ToolbarButton>
  );
}

export function DisplayToolbar() {
  return (
    <Toolbar label={t("toolbar.display")}>
      <LanguagePicker />
      <ZenToggle />
      <ThemeToggle />
    </Toolbar>
  );
}

export function LanguagePicker() {
  const locale = useLocale();
  return (
    <select
      className="language-select"
      value={locale}
      aria-label={t("language.label")}
      title={t("language.label")}
      onChange={(event) => {
        if (isLocale(event.target.value)) setLocale(event.target.value);
      }}
    >
      {LOCALES.map((option) => (
        <option key={option} value={option} lang={option}>
          {LOCALE_NAMES[option]}
        </option>
      ))}
    </select>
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
        <DisplayToolbar />
      </div>
    </header>
  );
}
