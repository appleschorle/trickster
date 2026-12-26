import { useState } from "react";
import {
  enterTable,
  useGame,
  type ConnectionStatus,
  type TableMode,
  type TableRequest,
} from "../../../game/connection";
import { ThemeToggle, ZenToggle } from "../../components/TopBar";
import { MusicToggle } from "../GamePage/sound/SoundToggle";
import { CardFan } from "./CardFan";
import { LobbyTabs } from "./LobbyTabs";
import { isLobbyTab, panelId, tabId, type LobbyTab } from "./tabs";
import { openTutorial } from "../../tutorial/openState";
import "./lobby.css";

const SEAT_OPTIONS = [3, 4, 5, 6];
const DECK_SIZE = 60;

function invitedTableCode(): string {
  return new URLSearchParams(location.search).get("table") ?? "";
}

function initialTab(): LobbyTab {
  const params = new URLSearchParams(location.search);
  const tab = params.get("tab");
  if (isLobbyTab(tab)) return tab;
  return params.has("table") ? "join" : "host";
}

function writeTabToUrl(tab: LobbyTab) {
  const params = new URLSearchParams(location.search);
  params.set("tab", tab);
  history.replaceState(
    history.state,
    "",
    `${location.pathname}?${params}${location.hash}`,
  );
}

export function LobbyPage({ onShowRules }: { onShowRules: () => void }) {
  const { status, notice } = useGame();
  return (
    <LobbyView
      status={status}
      notice={notice}
      onEnterTable={enterTable}
      onShowRules={onShowRules}
    />
  );
}

interface LobbyViewProps {
  status: ConnectionStatus;
  notice: string | null;
  onEnterTable: (request: TableRequest) => Promise<void>;
  onShowRules: () => void;
}

export function LobbyView({
  status,
  notice,
  onEnterTable,
  onShowRules,
}: LobbyViewProps) {
  const [tab, setTab] = useState(initialTab);
  const [tableCode, setTableCode] = useState(invitedTableCode);
  const [playerName, setPlayerName] = useState("");
  const [seats, setSeats] = useState(4);
  const [noMatchingBids, setNoMatchingBids] = useState(false);
  const [error, setError] = useState<{
    mode: TableMode;
    message: string;
  } | null>(null);
  const [pending, setPending] = useState<TableMode | null>(null);
  const online = status === "connected";

  const name = playerName.trim();
  const code = tableCode.trim();
  const canCreate = online && !pending && name !== "";
  const canJoin = canCreate && code !== "";

  function selectTab(next: LobbyTab) {
    setTab(next);
    writeTabToUrl(next);
  }

  async function submit(event: React.FormEvent, mode: TableMode) {
    event.preventDefault();
    if (mode === "create" ? !canCreate : !canJoin) return;

    setPending(mode);
    setError(null);
    try {
      await onEnterTable(
        mode === "create"
          ? { mode, playerName: name, seats, noMatchingBids }
          : { mode, playerName: name, tableCode: code },
      );
      history.replaceState(null, "", "/");
    } catch (err) {
      setError({
        mode,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setPending(null);
    }
  }

  const nameField = (panel: LobbyTab) => (
    <label className="field">
      Your name
      <input
        className="text-input"
        value={playerName}
        maxLength={16}
        onChange={(event) => setPlayerName(event.target.value)}
        autoFocus={panel === tab}
      />
    </label>
  );

  return (
    <div className="home lounge">
      <div className="home-theme">
        <button type="button" className="ghost-button" onClick={onShowRules}>
          Rules
        </button>
        <button type="button" className="ghost-button" onClick={openTutorial}>
          Tutorial
        </button>
        <MusicToggle />
        <ZenToggle />
        <ThemeToggle />
      </div>
      <div className="home-hero">
        <CardFan />
        <h1 className="home-title">TRICKSTER</h1>
        <p className="home-tagline">
          Bid how many tricks you'll take — then take exactly that many.
        </p>
      </div>

      {notice && <p className="notice-banner">{notice}</p>}
      {!online && <p className="muted">Connecting to the game server…</p>}

      <div className="surface home-card lobby-card">
        <LobbyTabs tab={tab} onChange={selectTab} />
        <div className="lobby-panels">
          <form
            id={panelId("host")}
            role="tabpanel"
            aria-labelledby={tabId("host")}
            hidden={tab !== "host"}
            className="lobby-panel"
            onSubmit={(event) => void submit(event, "create")}
          >
            {nameField("host")}
            <div className="field" role="group" aria-labelledby="seats-label">
              <span id="seats-label">Players</span>
              <div className="seat-picker">
                {SEAT_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={count === seats ? "is-picked" : undefined}
                    aria-pressed={count === seats}
                    onClick={() => setSeats(count)}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={noMatchingBids}
              className="option-switch"
              onClick={() => setNoMatchingBids(!noMatchingBids)}
            >
              <span className="stack">
                <span className="strong">Bids can't match tricks</span>
                <span className="muted small">
                  The last bidder can't make the total equal the number of
                  tricks
                </span>
              </span>
              <span className="switch-track" aria-hidden="true" />
            </button>
            <div className="info-row">
              <span className="muted">Rounds</span>
              <span className="strong">{DECK_SIZE / seats} rounds</span>
            </div>
            {error?.mode === "create" && (
              <p className="error-text">{error.message}</p>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={!canCreate}
            >
              {pending === "create" ? "Creating…" : "Create game"}
            </button>
          </form>

          <form
            id={panelId("join")}
            role="tabpanel"
            aria-labelledby={tabId("join")}
            hidden={tab !== "join"}
            className="lobby-panel"
            onSubmit={(event) => void submit(event, "join")}
          >
            {nameField("join")}
            <label className="field">
              Game code
              <input
                className="text-input code-input"
                value={tableCode}
                maxLength={12}
                placeholder="K7QX-92HM"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                onChange={(event) =>
                  setTableCode(event.target.value.toUpperCase())
                }
              />
            </label>
            <p className="lobby-hint muted small">
              Ask the host for the game code, or open their invite link and the
              code is filled in for you.
            </p>
            {error?.mode === "join" && (
              <p className="error-text">{error.message}</p>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={!canJoin}
            >
              {pending === "join" ? "Joining…" : "Join game"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
