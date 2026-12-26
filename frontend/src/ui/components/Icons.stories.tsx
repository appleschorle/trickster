import type { ReactNode } from "react";
import { LOCALES } from "../../i18n";
import { SUITS } from "../../game/types";
import { CopyButton } from "../pages/GamePage/CopyButton";
import {
  AllSuitsIcon,
  ArmchairIcon,
  BackIcon,
  BlockedBadge,
  CloseIcon,
  CrownIcon,
  NextStepIcon,
  PrevStepIcon,
  RestartIcon,
  ExitIcon,
  Flag,
  RulesIcon,
  TutorialIcon,
  SuitIcon,
} from "./Icons";
import { SkinToggle, ZenToggle } from "./TopBar";

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure
      style={{
        display: "grid",
        justifyItems: "center",
        gap: 8,
        margin: 0,
        padding: 12,
        position: "relative",
      }}
    >
      {children}
      <figcaption className="muted small">{label}</figcaption>
    </figure>
  );
}

const CONTROLS: [string, () => ReactNode][] = [
  ["Previous step", PrevStepIcon],
  ["Next step", NextStepIcon],
  ["Restart", RestartIcon],
  ["Close", CloseIcon],
];

export const Gallery = () => (
  <div
    className="surface"
    style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
      padding: 16,
    }}
  >
    {SUITS.map((suit) => (
      <Tile key={suit} label={suit}>
        <SuitIcon suit={suit} size={28} />
      </Tile>
    ))}
    <Tile label="All suits">
      <AllSuitsIcon size={14} />
    </Tile>
    <Tile label="Crown">
      <CrownIcon size={28} />
    </Tile>
    <Tile label="Crown, filled">
      <CrownIcon size={28} filled />
    </Tile>
    <Tile label="Back">
      <BackIcon />
    </Tile>
    <Tile label="Rules">
      <RulesIcon />
    </Tile>
    <Tile label="Tutorial">
      <TutorialIcon />
    </Tile>
    <Tile label="Exit">
      <ExitIcon />
    </Tile>
    {LOCALES.map((locale) => (
      <Tile key={locale} label={`Flag ${locale}`}>
        <Flag locale={locale} size={36} />
      </Tile>
    ))}
    <Tile label="Skin toggle">
      <SkinToggle />
    </Tile>
    {CONTROLS.map(([label, Icon]) => (
      <Tile key={label} label={label}>
        <Icon />
      </Tile>
    ))}
    <Tile label="Zen toggle">
      <ZenToggle />
    </Tile>
    <Tile label="Blocked badge">
      <span style={{ position: "relative", width: 28, height: 28 }}>
        <BlockedBadge />
      </span>
    </Tile>
    {[
      ["", "Armchair"],
      ["is-bot", "Bot armchair"],
      ["is-empty", "Empty seat"],
    ].map(([variant, label]) => (
      <Tile key={label} label={label}>
        <span className="guest-list">
          <span className={`seat-chair ${variant}`}>
            <ArmchairIcon />
          </span>
        </span>
      </Tile>
    ))}
  </div>
);

export const Copy = () => <CopyButton text="K7QX-92HM" label="Copy code" />;
