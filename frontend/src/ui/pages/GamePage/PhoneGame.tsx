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
import { playCard } from "../../../game/connection";
import { Brand, ThemeToggle, TopBar } from "../../components/TopBar";
import { DealAnimation } from "./DealAnimation";
import { GameOver } from "./GameOver";
import { Hand } from "./Hand";
import { ReactionLayer, ReactionTray } from "./Reactions";
import { RoundCounter } from "./RoundCounter";
import { Scoreboard } from "./Scoreboard";
import { SoundToggle } from "./sound/SoundToggle";
import { TrickArea } from "./TrickArea";
import { YourRound } from "./YourRound";
import "./phone.css";

const PANELS = [
  { id: "table", label: "Table" },
  { id: "scores", label: "Scores" },
  { id: "menu", label: "Menu" },
] as const;

const LAST = PANELS.length - 1;
const tabId = (index: number) => `phone-tab-${PANELS[index].id}`;
const panelId = (index: number) => `phone-panel-${PANELS[index].id}`;

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

function keyTarget(key: string, active: number): number | null {
  if (key === "ArrowRight") return active === LAST ? 0 : active + 1;
  if (key === "ArrowLeft") return active === 0 ? LAST : active - 1;
  if (key === "Home") return 0;
  if (key === "End") return LAST;
  return null;
}

interface PhoneGameProps {
  state: GameState;
  error: string | null;
  action: ReactNode;
  onShowRules: () => void;
  onCancel: (() => void) | null;
  cancelLabel: string;
  initialPanel?: number;
}

export function PhoneGame(props: PhoneGameProps) {
  const {
    state,
    error,
    action,
    onShowRules,
    onCancel,
    cancelLabel,
    initialPanel = 0,
  } = props;
  const strip = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const touching = useRef(false);
  const [active, setActive] = useState(initialPanel);

  useLayoutEffect(() => {
    const el = strip.current;
    if (el) el.scrollLeft = initialPanel * el.clientWidth;
  }, [initialPanel]);
  const finished = state.phase === "finished";
  const myAction = needsMyAction(state);
  const hadAction = useRef(myAction);

  const goTo = (index: number) => {
    setActive(index);
    const el = strip.current;
    if (!el) return;
    el.scrollTo({
      left: index * el.clientWidth,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  useEffect(() => {
    const becameMyTurn = myAction && !hadAction.current;
    hadAction.current = myAction;
    if (!becameMyTurn || touching.current) return;
    const el = strip.current;
    if (el && el.scrollLeft > 0)
      el.scrollTo({
        left: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
  }, [myAction]);

  const onScroll = () => {
    const el = strip.current;
    if (!el || el.clientWidth === 0) return;
    const index = Math.min(
      LAST,
      Math.max(0, Math.round(el.scrollLeft / el.clientWidth)),
    );
    setActive(index);
  };

  const onTabKey = (event: KeyboardEvent) => {
    const next = keyTarget(event.key, active);
    if (next === null) return;
    event.preventDefault();
    goTo(next);
    tabs.current[next]?.focus();
  };

  const stopTouch = () => {
    touching.current = false;
  };

  return (
    <div className={`screen phone-game${finished ? " is-finished" : ""}`}>
      <TopBar
        start={<Brand />}
        center={<RoundCounter state={state} />}
        end={!finished && <ReactionTray inline />}
      />

      <div
        className="phone-tabs"
        role="tablist"
        aria-label="Game views"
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
            {panel.label}
            {index === 0 && myAction && active !== 0 && (
              <span className="phone-tab-badge">
                <span className="visually-hidden">, your turn</span>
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
        <section
          role="tabpanel"
          id={panelId(0)}
          aria-labelledby={tabId(0)}
          inert={active !== 0}
          className="phone-panel is-table"
        >
          {error && <p className="error-text">{error}</p>}
          {finished ? (
            <GameOver state={state} />
          ) : (
            <TrickArea state={state} action={action} />
          )}
        </section>
        <section
          role="tabpanel"
          id={panelId(1)}
          aria-labelledby={tabId(1)}
          inert={active !== 1}
          className="phone-panel is-scores"
        >
          <Scoreboard state={state} />
          {!finished && <YourRound state={state} />}
        </section>
        <section
          role="tabpanel"
          id={panelId(2)}
          aria-labelledby={tabId(2)}
          inert={active !== 2}
          className="phone-panel is-menu"
        >
          <div className="surface phone-menu">
            <div className="phone-menu-row">
              <span>Sound and music</span>
              <span className="phone-menu-controls">
                <SoundToggle />
              </span>
            </div>
            <div className="phone-menu-row">
              <span>Light or dark</span>
              <ThemeToggle />
            </div>
            <button
              type="button"
              className="ghost-button"
              onClick={onShowRules}
            >
              Rules
            </button>
            {onCancel && (
              <button
                type="button"
                className="danger-button"
                onClick={onCancel}
              >
                {cancelLabel}
              </button>
            )}
          </div>
        </section>
      </div>

      {!finished && (
        <Hand key={state.roundNumber} state={state} onPlayCard={playCard} />
      )}
      {!finished && <DealAnimation state={state} />}
      <ReactionLayer state={state} />
    </div>
  );
}
