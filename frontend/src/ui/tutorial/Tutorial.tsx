import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import type { GameState, Suit } from "../../game/types";
import { prefersReducedMotion } from "../a11y";
import { Brand, TopBar } from "../components/TopBar";
import { Hand } from "../pages/GamePage/Hand";
import { tableAction } from "../pages/GamePage/tableAction";
import { PhoneGame } from "../pages/GamePage/PhoneGame";
import { RoundCounter } from "../pages/GamePage/RoundCounter";
import { Scoreboard } from "../pages/GamePage/Scoreboard";
import { TrickArea } from "../pages/GamePage/TrickArea";
import { usePhoneLayout } from "../pages/GamePage/usePhoneLayout";
import { YourRound } from "../pages/GamePage/YourRound";
import {
  CloseIcon,
  NextStepIcon,
  PrevStepIcon,
  RestartIcon,
} from "../components/Icons";
import { at, LAST, perform, shownState, tick, type Position } from "./playback";
import { STEPS, type Action, type Step } from "./steps";
import "./tutorial.css";

const SHEET_FOCUS: Step["focus"][] = ["sheet", "dealer"];
const BOT_MS = { normal: 1000, reduced: 400 };
const FOCUS_TARGET: Record<Action["kind"], string> = {
  trump: ".suit-options button",
  bid: ".bid-input",
  play: ".hand-card:not(:disabled)",
};
const MIN_HEIGHT = { phone: 640, desktop: 780 };

const noop = () => {};

function useFit(phone: boolean) {
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const fit = () => {
      element.style.setProperty("--fit", "1");
      const natural = Math.max(
        MIN_HEIGHT[phone ? "phone" : "desktop"],
        element.firstElementChild?.scrollHeight ?? 0,
      );
      element.style.setProperty(
        "--fit",
        String(Math.min(1, element.clientHeight / natural)),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [phone]);
  return stage;
}

function Table({
  state,
  focus,
  interactive,
  onChooseTrump,
  onSubmitBid,
  onPlayCard,
}: {
  state: GameState;
  focus: Step["focus"];
  interactive: boolean;
  onChooseTrump: (suit: Suit) => void;
  onSubmitBid: (bid: number) => void;
  onPlayCard: (cardId: string) => void;
}) {
  const phone = usePhoneLayout();
  const stage = useFit(phone);
  const action = tableAction(state, onChooseTrump, onSubmitBid);
  const panel = SHEET_FOCUS.includes(focus) ? 1 : 0;

  return (
    <div
      className="tutorial-stage"
      data-focus={focus}
      ref={stage}
      inert={!interactive}
    >
      {phone ? (
        <PhoneGame
          state={state}
          error={null}
          action={action}
          onPlayCard={onPlayCard}
          onShowRules={noop}
          onCancel={null}
          cancelLabel=""
          initialPanel={panel}
        />
      ) : (
        <div className="screen">
          <TopBar start={<Brand />} center={<RoundCounter state={state} />} />
          <div className="game-body">
            <main className="game-main">
              <TrickArea state={state} action={action} />
              <Hand state={state} onPlayCard={onPlayCard} />
            </main>
            <aside className="game-aside">
              <Scoreboard state={state} />
              <YourRound state={state} />
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}

export function Tutorial({
  onClose,
  initialStep = 0,
}: {
  onClose: () => void;
  initialStep?: number;
}) {
  const [reduced] = useState(prefersReducedMotion);
  const [position, setPosition] = useState(() => at(initialStep));
  const [nudged, setNudged] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const { index, sub } = position;
  const step = STEPS[index];

  const go = (target: Position) => {
    setPosition(target);
    setNudged(false);
  };
  const jump = (target: number) => {
    go(at(target));
    setEpoch(epoch + 1);
  };
  const forward = () => go(at(index + 1));
  const act = (action: Action) => {
    const result = perform(position, action);
    if (result) go(result);
    else {
      setNudged(true);
      if (action.kind === "play") setEpoch(epoch + 1);
    }
  };

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  useEffect(() => {
    const { expect: action } = STEPS[index];
    const target = action
      ? dialog.current?.querySelector<HTMLElement>(FOCUS_TARGET[action.kind])
      : next.current;
    target?.focus();
  }, [index, epoch]);

  useEffect(() => {
    if (!sub) return;
    const timer = window.setTimeout(
      () => go(tick(position)),
      BOT_MS[reduced ? "reduced" : "normal"],
    );
    return () => window.clearTimeout(timer);
  }, [position, sub, reduced]);

  const onCancel = (event: SyntheticEvent) => {
    event.preventDefault();
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowRight" && !step.expect && index < LAST) forward();
    else if (event.key === "ArrowLeft") jump(index - 1);
  };

  return (
    <dialog
      ref={dialog}
      className="tutorial"
      aria-labelledby="tutorial-title"
      onCancel={onCancel}
      onKeyDown={onKeyDown}
    >
      <section className="tutorial-coach">
        <header className="tutorial-head">
          <span className="eyebrow">
            Step {index + 1} of {STEPS.length}
          </span>
        </header>
        <div className="tutorial-copy" aria-live="polite">
          <h2 id="tutorial-title" className="section-title">
            {step.title}
          </h2>
          <p className="tutorial-text">{step.text}</p>
          <p className="tutorial-nudge" role="status">
            {nudged && step.nudge}
          </p>
        </div>
        <progress
          className="tutorial-progress"
          aria-label="Tutorial progress"
          max={LAST}
          value={index}
        />
        <footer className="tutorial-controls">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous step"
            title="Previous step"
            disabled={index === 0}
            onClick={() => jump(index - 1)}
          >
            <PrevStepIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            ref={next}
            aria-label="Next step"
            title="Next step"
            style={{ visibility: step.expect ? "hidden" : "visible" }}
            disabled={index === LAST}
            onClick={forward}
          >
            <NextStepIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Restart"
            title="Restart"
            disabled={index === 0}
            onClick={() => jump(0)}
          >
            <RestartIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Close tutorial"
            title="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </footer>
      </section>

      <Table
        key={epoch}
        state={shownState(position)}
        focus={step.focus}
        interactive={!!step.expect && !sub}
        onChooseTrump={(value) => act({ kind: "trump", value })}
        onSubmitBid={(value) => act({ kind: "bid", value })}
        onPlayCard={(value) => act({ kind: "play", value })}
      />
    </dialog>
  );
}
