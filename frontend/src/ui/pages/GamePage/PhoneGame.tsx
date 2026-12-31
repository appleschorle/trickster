import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { needsMyAction } from "../../../game/turn";
import type { GameState } from "../../../game/types";
import { ExitIcon, RulesIcon } from "../../components/Icons";
import { Toolbar } from "../../components/Toolbar";
import {
  Brand,
  LanguageSegments,
  ThemeToggle,
  TopBar,
  ZenToggle,
} from "../../components/TopBar";
import { DealAnimation } from "./DealAnimation";
import { GameOver } from "./GameOver";
import { Hand } from "./Hand";
import type { HandLayout } from "./handLayout";
import { ReactionLayer, ReactionTray } from "./Reactions";
import { RoundCounter } from "./RoundCounter";
import { Scoreboard } from "./Scoreboard";
import { SoundToggle } from "./sound/SoundToggle";
import { TrickArea } from "./TrickArea";
import { YourRound } from "./YourRound";
import { prefersReducedMotion, tabKeyTarget } from "../../a11y";
import "./phone.css";
import { t } from "../../../i18n";

const PANELS = [
  { id: "table", label: "phone.table" },
  { id: "scores", label: "phone.scores" },
  { id: "menu", label: "phone.menu" },
] as const;

const tabId = (index: number) => `phone-tab-${PANELS[index].id}`;
const panelId = (index: number) => `phone-panel-${PANELS[index].id}`;

const scrollToPanel = (el: HTMLElement, index: number) =>
  el.scrollTo({
    left: index * el.clientWidth,
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });

function TabPanel({
  index,
  active,
  children,
}: {
  index: number;
  active: number;
  children: ReactNode;
}) {
  return (
    <section
      role="tabpanel"
      id={panelId(index)}
      aria-labelledby={tabId(index)}
      inert={active !== index}
      className={`phone-panel is-${PANELS[index].id}`}
    >
      {children}
    </section>
  );
}

interface PhoneGameProps {
  state: GameState;
  error: string | null;
  action: ReactNode;
  onPlayCard: (cardId: string) => void;
  handLayout?: HandLayout;
  onShowRules: () => void;
  onCancel: (() => void) | null;
  cancelLabel: string;
  initialPanel?: number;
  handKey?: number;
  dealAnimation?: boolean;
}

export function PhoneGame(props: PhoneGameProps) {
  const {
    state,
    error,
    action,
    onPlayCard,
    handLayout,
    onShowRules,
    onCancel,
    cancelLabel,
    initialPanel = 0,
    handKey,
    dealAnimation = true,
  } = props;
  const strip = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const touching = useRef(false);
  const [active, setActive] = useState(initialPanel);

  useLayoutEffect(() => {
    setActive(initialPanel);
    const scroll = () => {
      const el = strip.current;
      if (el) el.scrollLeft = initialPanel * el.clientWidth;
    };
    scroll();
    // Inside a dialog that opens after this effect, the strip has no width yet.
    const frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [initialPanel, handKey]);
  const finished = state.phase === "finished";
  const myAction = needsMyAction(state);
  const hadAction = useRef(myAction);

  const goTo = (index: number) => {
    setActive(index);
    const el = strip.current;
    if (!el) return;
    scrollToPanel(el, index);
  };

  useEffect(() => {
    const becameMyTurn = myAction && !hadAction.current;
    hadAction.current = myAction;
    if (!becameMyTurn || touching.current) return;
    const el = strip.current;
    if (el && el.scrollLeft > 0) scrollToPanel(el, 0);
  }, [myAction]);

  const onScroll = () => {
    const el = strip.current;
    if (!el || el.clientWidth === 0) return;
    const index = Math.min(
      PANELS.length - 1,
      Math.max(0, Math.round(el.scrollLeft / el.clientWidth)),
    );
    setActive(index);
  };

  const onTabKey = (event: KeyboardEvent) => {
    const next = tabKeyTarget(event.key, active, PANELS.length);
    if (next === null) return;
    event.preventDefault();
    goTo(next);
    tabs.current[next]?.focus();
  };

  const stopTouch = () => {
    touching.current = false;
  };

  return (
    <div
      className={`screen fixed-game phone-game${finished ? " is-finished" : ""}`}
    >
      <TopBar
        start={<Brand />}
        center={<RoundCounter state={state} />}
        end={!finished && <ReactionTray />}
      />

      <div
        className="phone-tabs"
        role="tablist"
        aria-label={t("phone.views")}
        onKeyDown={onTabKey}
      >
        {PANELS.map((panel, index) => (
          <button
            key={panel.id}
            ref={(el) => {
              tabs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={tabId(index)}
            aria-controls={panelId(index)}
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            className="phone-tab"
            onClick={() => goTo(index)}
          >
            {t(panel.label)}
            {index === 0 && myAction && active !== 0 && (
              <span className="phone-tab-badge">
                <span className="visually-hidden">{t("phone.yourTurn")}</span>
              </span>
            )}
          </button>
        ))}
      </div>

      <div
        ref={strip}
        className="phone-panels"
        onScroll={onScroll}
        onTouchStart={() => {
          touching.current = true;
        }}
        onTouchEnd={stopTouch}
        onTouchCancel={stopTouch}
      >
        <TabPanel index={0} active={active}>
          {error && <p className="error-text">{error}</p>}
          {finished ? (
            <GameOver state={state} />
          ) : (
            <>
              <TrickArea state={state} />
              <Hand
                key={handKey ?? state.roundNumber}
                state={state}
                action={action}
                onPlayCard={onPlayCard}
                forcedLayout={handLayout}
              />
            </>
          )}
        </TabPanel>
        <TabPanel index={1} active={active}>
          <Scoreboard state={state} />
          {!finished && <YourRound state={state} />}
        </TabPanel>
        <TabPanel index={2} active={active}>
          <div className="surface phone-menu">
            <div className="phone-menu-row">
              <span>{t("sound.label")}</span>
              <span className="phone-menu-controls">
                <SoundToggle />
              </span>
            </div>
            <div className="phone-menu-row">
              <span>{t("theme.label")}</span>
              <Toolbar label={t("theme.label")}>
                <ThemeToggle />
              </Toolbar>
            </div>
            <div className="phone-menu-row">
              <span>{t("zen.menu")}</span>
              <Toolbar label={t("zen.menu")}>
                <ZenToggle />
              </Toolbar>
            </div>
            <div className="phone-menu-row">
              <span>{t("language.label")}</span>
              <Toolbar label={t("language.label")}>
                <LanguageSegments />
              </Toolbar>
            </div>
            <button
              type="button"
              className="ghost-button"
              onClick={onShowRules}
            >
              <RulesIcon />
              {t("app.rules")}
            </button>
            {onCancel && (
              <button
                type="button"
                className="danger-button"
                onClick={onCancel}
              >
                <ExitIcon />
                {cancelLabel}
              </button>
            )}
          </div>
        </TabPanel>
      </div>

      {!finished && dealAnimation && <DealAnimation state={state} />}
      <ReactionLayer state={state} />
    </div>
  );
}
