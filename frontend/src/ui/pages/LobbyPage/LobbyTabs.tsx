import { useRef } from "react";
import { LOBBY_TABS, panelId, tabId, type LobbyTab } from "./tabs";

const TAB_LABELS: Record<LobbyTab, string> = {
  host: "Host a game",
  join: "Join a game",
};

function nextTab(current: LobbyTab, key: string): LobbyTab | null {
  const index = LOBBY_TABS.indexOf(current);
  const last = LOBBY_TABS.length - 1;
  if (key === "ArrowRight") return LOBBY_TABS[index === last ? 0 : index + 1];
  if (key === "ArrowLeft") return LOBBY_TABS[index === 0 ? last : index - 1];
  if (key === "Home") return LOBBY_TABS[0];
  if (key === "End") return LOBBY_TABS[last];
  return null;
}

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
    const next = nextTab(tab, event.key);
    if (!next) return;
    event.preventDefault();
    onChange(next);
    buttons.current[next]?.focus();
  }

  return (
    <div
      className="lobby-tabs"
      role="tablist"
      aria-label="Start playing"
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
          {TAB_LABELS[option]}
        </button>
      ))}
    </div>
  );
}
