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
import { beatMs, CHAPTERS, type Beat } from "./chapters";
import "./tutorial.css";

const BEATS = CHAPTERS.flatMap((chapter, index) =>
  chapter.beats.map((beat) => ({ ...beat, chapter: index })),
);
const CHAPTER_STARTS = CHAPTERS.map((_, index) =>
  BEATS.findIndex((beat) => beat.chapter === index),
);
const LAST = BEATS.length - 1;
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
  const [playing, setPlaying] = useState(!reduced);
  const [epoch, setEpoch] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const beat = BEATS[index];
  const atEnd = index === LAST;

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
    if (!playing || atEnd) return;
    const timer = window.setTimeout(() => setIndex(index + 1), beatMs(beat));
    return () => window.clearTimeout(timer);
  }, [playing, atEnd, index, beat]);

  const jump = (target: number) => {
    setIndex(Math.min(LAST, Math.max(0, target)));
    setEpoch(epoch + 1);
  };
  const step = (delta: number) =>
    jump(
      reduced
        ? index + delta
        : CHAPTER_STARTS[
            Math.min(CHAPTERS.length - 1, Math.max(0, beat.chapter + delta))
          ],
    );

  const onCancel = (event: SyntheticEvent) => {
    event.preventDefault();
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") step(1);
    else if (event.key === "ArrowLeft") step(-1);
    else if (event.key === " " && !reduced) {
      event.preventDefault();
      setPlaying(!playing);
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
            Tutorial · {beat.chapter + 1} of {CHAPTERS.length}
          </span>
          <button
            type="button"
            className="ghost-button small"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <div className="tutorial-copy" aria-live="polite">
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
        <div
          className="tutorial-progress"
          style={{ "--done": index / LAST } as CSSProperties}
          aria-hidden="true"
        />
        <footer className="tutorial-controls">
          <button
            type="button"
            className="outline-button"
            disabled={index === 0}
            onClick={() => step(-1)}
          >
            Back
          </button>
          {!reduced && (
            <button
              type="button"
              className="outline-button"
              disabled={atEnd}
              aria-pressed={!playing}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? "Pause" : "Play"}
            </button>
          )}
          <button
            type="button"
            className="outline-button"
            disabled={index === 0}
            onClick={() => jump(0)}
          >
            Restart
          </button>
          <button
            type="button"
            className="primary-button"
            ref={next}
            onClick={atEnd ? onClose : () => step(1)}
          >
            {atEnd ? "Play now" : "Next"}
          </button>
        </footer>
      </section>

      <Table key={epoch} beat={beat} />
    </dialog>
  );
}
