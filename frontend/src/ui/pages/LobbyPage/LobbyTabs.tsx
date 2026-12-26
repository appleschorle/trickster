import { useRef } from "react";
import { tabKeyTarget } from "../../a11y";
import { LOBBY_TABS, panelId, tabId, type LobbyTab } from "./tabs";
import { t } from "../../../i18n";

const TAB_LABELS = {
  host: "lobby.host",
  join: "lobby.join",
} as const;

export function LobbyTabs({
  tab,
  onChange,
}: {
  tab: LobbyTab;
  onChange: (tab: LobbyTab) => void;
}) {
  const buttons = useRef<Partial<Record<LobbyTab, HTMLButtonElement | null>>>(
    {},
  );

  function onKeyDown(event: React.KeyboardEvent) {
    const index = tabKeyTarget(
      event.key,
      LOBBY_TABS.indexOf(tab),
      LOBBY_TABS.length,
    );
    if (index === null) return;
    const next = LOBBY_TABS[index];
    event.preventDefault();
    onChange(next);
    buttons.current[next]?.focus();
  }

  return (
    <div
      className="lobby-tabs"
      role="tablist"
      aria-label={t("lobby.tabs")}
      onKeyDown={onKeyDown}
    >
      {LOBBY_TABS.map((option) => (
        <button
          key={option}
          ref={(element) => {
            buttons.current[option] = element;
          }}
          type="button"
          role="tab"
          id={tabId(option)}
          aria-selected={option === tab}
          aria-controls={panelId(option)}
          tabIndex={option === tab ? 0 : -1}
          className="lobby-tab"
          onClick={() => onChange(option)}
        >
          {t(TAB_LABELS[option])}
        </button>
      ))}
    </div>
  );
}
