import { useEffect } from "react";
import "./game.css";
import { connect, useGame } from "../game/connection";
import { SiteFooter } from "./components/SiteFooter";
import { useOverlay } from "./overlay";
import { GamePage } from "./pages/GamePage";
import { ImprintPage, PrivacyPage } from "./pages/LegalPage";
import { LobbyPage } from "./pages/LobbyPage";
import { RulesPage } from "./pages/RulesPage";
import { useBackgroundMusic } from "./pages/GamePage/sound/useGameSounds";
import { Tutorial } from "./tutorial/Tutorial";
import { closeTutorial, useTutorialOpen } from "./tutorial/openState";
import { needsMyAction } from "../game/turn";
import type { GameState } from "../game/types";
import "./wood.css";
import "./lounge.css";
import "./zen.css";
import "./skins/christmas.css";
import { t, useLocale } from "../i18n";

const TITLE = "Trickster";

function useTurnTitle(state: GameState | null) {
  const language = useLocale();
  const myTurn = needsMyAction(state);
  useEffect(() => {
    document.title = myTurn ? t("app.yourTurnTitle", { title: TITLE }) : TITLE;
  }, [myTurn, language]);
}

export function App() {
  const { status, state } = useGame();
  const { overlay, open, close } = useOverlay();
  const tutorialOpen = useTutorialOpen();
  useLocale();
  useTurnTitle(state);
  useBackgroundMusic(state);

  useEffect(() => {
    void connect();
  }, []);

  const openRules = () => open("rules");
  let page;
  if (status === "connecting" && !state)
    page = <p className="muted center-screen">{t("app.connecting")}</p>;
  else if (state) page = <GamePage state={state} onShowRules={openRules} />;
  else page = <LobbyPage onShowRules={openRules} />;

  const backLabel = state ? t("app.backToGame") : t("app.back");

  return (
    <div className="app-shell">
      {status === "reconnecting" && (
        <p className="connection-banner">{t("app.reconnecting")}</p>
      )}
      {status === "replaced" && (
        <p className="connection-banner">
          {t("app.replaced")}
          <button
            type="button"
            className="ghost-button small"
            onClick={() => void connect()}
          >
            {t("app.useHere")}
          </button>
        </p>
      )}
      {overlay === "rules" && (
        <RulesPage onBack={close} backLabel={backLabel} />
      )}
      {overlay === "privacy" && (
        <PrivacyPage onBack={close} backLabel={backLabel} />
      )}
      {overlay === "imprint" && (
        <ImprintPage onBack={close} backLabel={backLabel} />
      )}
      <div className="page-slot" hidden={overlay !== null}>
        {page}
      </div>
      <SiteFooter onOpen={open} />
      {tutorialOpen && <Tutorial onClose={closeTutorial} />}
    </div>
  );
}
