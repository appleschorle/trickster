import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { prefersReducedMotion } from "../a11y";
import { CardFace } from "../components/PlayingCard";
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
  PauseIcon,
  PlayIcon,
  PrevStepIcon,
  RestartIcon,
} from "../components/Icons";
import { CHAPTERS, type Beat } from "./chapters";
import { BEATS, beatMs, CHAPTER_STARTS, LAST, stepBy } from "./playback";
import "./tutorial.css";

const SHEET_FOCUS: Beat["focus"][] = ["sheet", "dealer"];
const MIN_HEIGHT = { phone: 540, desktop: 780 };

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

function Table({ beat }: { beat: Beat }) {
  const { state, focus } = beat;
  const phone = usePhoneLayout();
  const stage = useFit(phone);
  const action = tableAction(state, noop, noop);
  const panel = SHEET_FOCUS.includes(focus) ? 1 : 0;

  return (
    <div className="tutorial-stage" data-focus={focus} ref={stage} inert>
      {phone ? (
        <PhoneGame
          key={panel}
          state={state}
          error={null}
          action={action}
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
              <Hand state={state} onPlayCard={noop} />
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
  initialChapter = 0,
}: {
  onClose: () => void;
  initialChapter?: number;
}) {
  const [reduced] = useState(prefersReducedMotion);
  const [index, setIndex] = useState(CHAPTER_STARTS[initialChapter]);
  const [wantPlay, setWantPlay] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const beat = BEATS[index];
  const playing = wantPlay && index < LAST;

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    next.current?.focus();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setIndex(index + 1), beatMs(beat));
    return () => window.clearTimeout(timer);
  }, [playing, index, beat]);

  const jump = (target: number) => {
    setIndex(target);
    setEpoch(epoch + 1);
    setWantPlay(false);
  };
  const forward = () => {
    setIndex(stepBy(index, 1));
    setWantPlay(false);
  };
  const toggle = () => {
    if (index === LAST) {
      jump(0);
      setWantPlay(true);
    } else setWantPlay(!playing);
  };

  const onCancel = (event: SyntheticEvent) => {
    event.preventDefault();
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") forward();
    else if (event.key === "ArrowLeft") jump(stepBy(index, -1));
    else if (event.key === " " && !reduced) {
      event.preventDefault();
      toggle();
    }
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
            Step {index + 1} of {BEATS.length}
          </span>
        </header>
        <div className="tutorial-copy" aria-live={playing ? "off" : "polite"}>
          <h2 id="tutorial-title" className="section-title">
            {CHAPTERS[beat.chapter].title}
          </h2>
          <p>{beat.text}</p>
        </div>
        <div className="tutorial-cards">
          {beat.show?.map((card) => (
            <CardFace key={card.id} card={card} size="sm" />
          ))}
        </div>
        <div className="tutorial-progress">
          {CHAPTERS.map((chapter, i) => (
            <button
              key={chapter.title}
              type="button"
              style={
                {
                  flex: chapter.beats.length,
                  "--done": Math.min(
                    1,
                    Math.max(
                      0,
                      (index + 1 - CHAPTER_STARTS[i]) / chapter.beats.length,
                    ),
                  ),
                } as CSSProperties
              }
              aria-label={`Chapter ${i + 1}: ${chapter.title}`}
              aria-current={i === beat.chapter}
              title={chapter.title}
              onClick={() => jump(CHAPTER_STARTS[i])}
            />
          ))}
        </div>
        <footer className="tutorial-controls">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous step"
            title="Previous step"
            disabled={index === 0}
            onClick={() => jump(stepBy(index, -1))}
          >
            <PrevStepIcon />
          </button>
          {!reduced && (
            <button
              type="button"
              className="icon-button"
              aria-label={playing ? "Pause" : "Play"}
              title={playing ? "Pause" : "Play"}
              onClick={toggle}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            ref={next}
            aria-label="Next step"
            title="Next step"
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

      <Table key={epoch} beat={beat} />
    </dialog>
  );
}
