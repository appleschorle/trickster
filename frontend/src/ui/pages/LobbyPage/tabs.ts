export const LOBBY_TABS = ["host", "join"] as const;
export type LobbyTab = (typeof LOBBY_TABS)[number];

export function isLobbyTab(value: string | null): value is LobbyTab {
  return LOBBY_TABS.some((tab) => tab === value);
}

export function tabId(tab: LobbyTab): string {
  return `lobby-tab-${tab}`;
}

export function panelId(tab: LobbyTab): string {
  return `lobby-panel-${tab}`;
}
