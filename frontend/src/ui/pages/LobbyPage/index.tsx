import { useState } from "react";
import {
  enterTable,
  useGame,
  type ConnectionStatus,
  type TableMode,
  type TableRequest,
  type UnseatedReason,
} from "../../../game/connection";
import { RulesIcon, TutorialIcon } from "../../components/Icons";
import { Toolbar, ToolbarButton } from "../../components/Toolbar";
import { DisplayToolbar } from "../../components/TopBar";
import { MusicToggle } from "../GamePage/sound/SoundToggle";
import { CardFan } from "./CardFan";
import { LobbyTabs } from "./LobbyTabs";
import { isLobbyTab, panelId, tabId, type LobbyTab } from "./tabs";
import { practiceRequest } from "./practice";
import { openTutorial } from "../../tutorial/openState";
import "./lobby.css";
import { t } from "../../../i18n";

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
  notice: UnseatedReason | null;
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
  const [pending, setPending] = useState<TableMode | "practice" | null>(null);
  const online = status === "connected";

  const name = playerName.trim();
  const code = tableCode.trim();
  const canPractice = online && !pending;
  const canCreate = canPractice && name !== "";
  const canJoin = canCreate && code !== "";

  function selectTab(next: LobbyTab) {
    setTab(next);
    writeTabToUrl(next);
  }

  async function enter(action: TableMode | "practice", request: TableRequest) {
    const mode = request.mode;
    setPending(action);
    setError(null);
    try {
      await onEnterTable(request);
      history.replaceState(null, "", "/");
      window.scrollTo(0, 0);
    } catch (err) {
      setError({
        mode,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setPending(null);
    }
  }

  function submit(event: React.FormEvent, mode: TableMode) {
    event.preventDefault();
    if (mode === "create" ? !canCreate : !canJoin) return;
    void enter(
      mode,
      mode === "create"
        ? { mode, playerName: name, seats, noMatchingBids }
        : { mode, playerName: name, tableCode: code },
    );
  }

  function practice() {
    if (!canPractice) return;
    void enter("practice", practiceRequest(name, seats, noMatchingBids));
  }

  const nameField = (panel: LobbyTab) => (
    <label className="field">
      {t("lobby.name")}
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
        <Toolbar label={t("toolbar.game")}>
          <ToolbarButton label={t("app.rules")} onClick={onShowRules}>
            <RulesIcon />
          </ToolbarButton>
          <ToolbarButton label={t("tutorial.open")} onClick={openTutorial}>
            <TutorialIcon />
          </ToolbarButton>
        </Toolbar>
        <MusicToggle />
        <DisplayToolbar />
      </div>
      <div className="home-hero">
        <CardFan />
        <h1 className="home-title">TRICKSTER</h1>
        <p className="home-tagline">{t("lobby.tagline")}</p>
      </div>

      {notice && (
        <p className="notice-banner" role="status">
          {t(notice === "removed" ? "app.removed" : "app.cancelled")}
        </p>
      )}
      {!online && <p className="muted">{t("app.connecting")}</p>}

      <div className="surface home-card lobby-card">
        <LobbyTabs tab={tab} onChange={selectTab} />
        <div className="lobby-panels">
          <form
            id={panelId("host")}
            role="tabpanel"
            aria-labelledby={tabId("host")}
            hidden={tab !== "host"}
            className="lobby-panel"
            onSubmit={(event) => submit(event, "create")}
          >
            {nameField("host")}
            <div className="field" role="group" aria-labelledby="seats-label">
              <span id="seats-label">{t("lobby.players")}</span>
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
                <span className="strong">{t("lobby.noMatchingBids")}</span>
                <span className="muted small">
                  {t("lobby.noMatchingBidsHint")}
                </span>
              </span>
              <span className="switch-track" aria-hidden="true" />
            </button>
            <div className="info-row">
              <span className="muted">{t("lobby.rounds")}</span>
              <span className="strong">
                {t("count.rounds", { count: DECK_SIZE / seats })}
              </span>
            </div>
            {error?.mode === "create" && (
              <p className="error-text">{error.message}</p>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={!canCreate}
            >
              {pending === "create" ? t("lobby.creating") : t("lobby.create")}
            </button>
            <p className="or-divider muted small">{t("lobby.or")}</p>
            <button
              type="button"
              className="ghost-button"
              disabled={!canPractice}
              onClick={practice}
            >
              {pending === "practice"
                ? t("lobby.creating")
                : t("lobby.practice")}
            </button>
          </form>

          <form
            id={panelId("join")}
            role="tabpanel"
            aria-labelledby={tabId("join")}
            hidden={tab !== "join"}
            className="lobby-panel"
            onSubmit={(event) => submit(event, "join")}
          >
            {nameField("join")}
            <label className="field">
              {t("lobby.code")}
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
            <p className="lobby-hint muted small">{t("lobby.codeHint")}</p>
            {error?.mode === "join" && (
              <p className="error-text">{error.message}</p>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={!canJoin}
            >
              {pending === "join" ? t("lobby.joining") : t("lobby.joinGame")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
