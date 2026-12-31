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
import { Toolbar } from "../components/Toolbar";
import { Brand, LanguagePicker, TopBar } from "../components/TopBar";
import { Hand } from "../pages/GamePage/Hand";
import { tableAction } from "../pages/GamePage/tableAction";
import { PhoneGame } from "../pages/GamePage/PhoneGame";
import { RoundCounter } from "../pages/GamePage/RoundCounter";
import { Scoreboard } from "../pages/GamePage/Scoreboard";
import { TrickArea } from "../pages/GamePage/TrickArea";
import { usePhoneLayout } from "../pages/GamePage/usePhoneLayout";
import { YourRound } from "../pages/GamePage/YourRound";
import { CloseIcon, PrevStepIcon, RestartIcon } from "../components/Icons";
import { t, useLocale, type Locale } from "../../i18n";
import { Spotlight } from "./Spotlight";
import { at, LAST, perform, shownState, tick, type Position } from "./playback";
import { SPOTLIGHT } from "./spotlightTargets";
import { STEPS, stepText, type Action, type Step } from "./steps";
import "./tutorial.css";

const BOT_MS = { normal: 1000, reduced: 400 };
const MIN_HEIGHT = { phone: 640, desktop: 780 };

const FIRST_ACTION = STEPS.findIndex((step) => step.expect);

const noop = () => {};

// Every page is stacked invisibly behind the shown one, so the coach never changes height.
function Sizers({ lang }: { lang: Locale }) {
  const pages = STEPS.flatMap((step) => {
    const { text, nudge } = stepText(step, lang);
    const label = step.expect ? t("table.yourTurn") : t("tutorial.explain");
    return [text, ...(nudge ? [nudge] : [])].map((body) => [label, body]);
  });
  return [...pages, ["", t("tutorial.doneText")]].map(
    ([label, body], index) => (
      <div
        key={index}
        className="tutorial-page tutorial-sizer"
        aria-hidden="true"
      >
        {label && <span className="tutorial-label" data-text={label} />}
        <p className="tutorial-text" data-text={body} />
        <span className="primary-button" />
      </div>
    ),
  );
}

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
  handKey,
  onChooseTrump,
  onSubmitBid,
  onPlayCard,
}: {
  state: GameState;
  focus: Step["focus"];
  interactive: boolean;
  handKey: number;
  onChooseTrump: (suit: Suit) => void;
  onSubmitBid: (bid: number) => void;
  onPlayCard: (cardId: string) => void;
}) {
  const phone = usePhoneLayout();
  const stage = useFit(phone);
  const action = tableAction(state, onChooseTrump, onSubmitBid);
  const panel = focus === "sheet" ? 1 : 0;

  return (
    <div
      className="tutorial-stage"
      data-phase={state.phase}
      ref={stage}
      inert={phone && !interactive}
    >
      {phone ? (
        <PhoneGame
          state={state}
          error={null}
          action={action}
          onPlayCard={onPlayCard}
          handLayout="spread"
          onShowRules={noop}
          onCancel={null}
          cancelLabel=""
          initialPanel={panel}
          handKey={handKey}
          dealAnimation={false}
        />
      ) : (
        <div className="screen fixed-game">
          <TopBar start={<Brand />} center={<RoundCounter state={state} />} />
          <div className="game-body" inert={!interactive}>
            <main className="game-main">
              <TrickArea state={state} />
              <Hand
                key={handKey}
                state={state}
                action={action}
                onPlayCard={onPlayCard}
                forcedLayout="spread"
              />
            </main>
            <aside className="game-aside">
              <Scoreboard state={state} />
              <YourRound state={state} />
            </aside>
          </div>
        </div>
      )}
      <Spotlight focus={focus} />
    </div>
  );
}

export function Tutorial({
  onClose,
  initialStep = 0,
  initialDone = false,
}: {
  onClose: () => void;
  initialStep?: number;
  initialDone?: boolean;
}) {
  const lang = useLocale();
  const phone = usePhoneLayout();
  const [reduced] = useState(prefersReducedMotion);
  const [done, setDone] = useState(initialDone);
  const [position, setPosition] = useState(() => at(initialStep));
  const [nudged, setNudged] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const finish = useRef<HTMLButtonElement>(null);
  const { index, sub } = position;
  const step = STEPS[index];
  const copy = stepText(step, lang);

  const go = (target: Position) => {
    setPosition(target);
    setNudged(false);
    setDone(false);
  };
  const jump = (target: number) => {
    go(at(target));
    setEpoch(epoch + 1);
  };
  const forward = () => (index === LAST ? setDone(true) : go(at(index + 1)));
  const back = () => jump(done ? LAST : index - 1);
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
    const { expect: action, focus } = STEPS[index];
    const selector =
      action?.kind === "bid" ? ".bid-input" : SPOTLIGHT[focus!]?.[0];
    const target = done
      ? finish.current
      : action
        ? dialog.current?.querySelector<HTMLElement>(selector)
        : next.current;
    target?.focus();
  }, [index, epoch, done]);

  useEffect(() => {
    if (!sub) return;
    // A finished trick stays up longer so its winner can be seen.
    const complete = shownState(position).phase === "trick-complete";
    const timer = window.setTimeout(
      () => go(tick(position)),
      BOT_MS[reduced ? "reduced" : "normal"] * (complete ? 2 : 1),
    );
    return () => window.clearTimeout(timer);
  }, [position, sub, reduced]);

  const onCancel = (event: SyntheticEvent) => {
    event.preventDefault();
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowRight" && !step.expect && !done) forward();
    else if (event.key === "ArrowLeft") back();
  };

  return (
    <dialog
      ref={dialog}
      className="tutorial"
      aria-label={t("tutorial.open")}
      onCancel={onCancel}
      onKeyDown={onKeyDown}
    >
      <section className="tutorial-coach">
        <header className="tutorial-head">
          <span className="eyebrow">
            {done
              ? "\u00a0"
              : t("tutorial.progress", {
                  step: index + 1,
                  total: STEPS.length,
                })}
          </span>
        </header>
        <div className="tutorial-copy">
          <Sizers lang={lang} />
          <div className={`tutorial-page${done ? " is-done" : ""}`}>
            <div className="tutorial-message" aria-live="polite">
              {!done && (
                <span
                  className={`tutorial-label${step.expect ? " is-action" : ""}`}
                  style={{ visibility: sub ? "hidden" : "visible" }}
                >
                  {step.expect ? t("table.yourTurn") : t("tutorial.explain")}
                </span>
              )}
              <p className="tutorial-text">
                {done
                  ? t("tutorial.doneText")
                  : (nudged && copy.nudge) || copy.text}
              </p>
            </div>
            {done ? (
              <button
                type="button"
                className="primary-button"
                ref={finish}
                onClick={onClose}
              >
                {t("tutorial.start")}
              </button>
            ) : (
              !step.expect && (
                <button
                  type="button"
                  className="primary-button"
                  ref={next}
                  onClick={forward}
                >
                  {t(
                    index + 1 === FIRST_ACTION
                      ? "tutorial.tryIt"
                      : "tutorial.next",
                  )}
                </button>
              )
            )}
          </div>
        </div>
        <progress
          className="tutorial-progress"
          aria-label={t("tutorial.progressLabel")}
          max={LAST}
          value={index}
          style={{ visibility: done ? "hidden" : "visible" }}
        />
        <footer className="tutorial-controls">
          {phone && (
            <Toolbar label={t("language.label")}>
              <LanguagePicker />
            </Toolbar>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={t("tutorial.prev")}
            title={t("tutorial.prev")}
            disabled={index === 0 && !done}
            onClick={back}
          >
            <PrevStepIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={t("tutorial.restart")}
            title={t("tutorial.restart")}
            disabled={index === 0 && !done}
            onClick={() => jump(0)}
          >
            <RestartIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={t("tutorial.close")}
            title={t("tutorial.close")}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </footer>
      </section>

      <Table
        handKey={epoch}
        state={shownState(position)}
        focus={sub ? "trick" : step.focus}
        interactive={!!step.expect && !sub && !done}
        onChooseTrump={(value) => act({ kind: "trump", value })}
        onSubmitBid={(value) => act({ kind: "bid", value })}
        onPlayCard={(value) => act({ kind: "play", value })}
      />
    </dialog>
  );
}
