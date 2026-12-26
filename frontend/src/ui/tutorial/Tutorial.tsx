import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { BiddingPanel } from "../pages/GamePage/BiddingPanel";
import { Hand } from "../pages/GamePage/Hand";
import { TrickArea } from "../pages/GamePage/TrickArea";
import { prefersReducedMotion } from "../a11y";
import { TUTORIAL_STEPS, type TutorialStep } from "./steps";
import "./tutorial.css";

const PLAY_MS = 1300;
const END_MS = 3500;

const noop = () => {};

function useFitHeight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const inner = ref.current;
    const outer = inner?.parentElement;
    if (!inner || !outer) return;
    // offsetHeight ignores `scale`, so applying the scale never retriggers the observer.
    const fit = () => {
      const scale = Math.min(1, outer.clientHeight / inner.offsetHeight);
      inner.style.scale = scale < 1 ? String(scale) : "";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(inner);
    observer.observe(outer);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function Demo({ step: { focus, demo, frames } }: { step: TutorialStep }) {
  const [reduced] = useState(prefersReducedMotion);
  const last = frames.length - 1;
  const [tick, setTick] = useState(reduced ? last : 0);
  const frame = tick % frames.length;
  const { caption, state } = frames[frame];
  const fit = useFitHeight();

  useEffect(() => {
    if (reduced || last === 0) return;
    const timer = window.setTimeout(
      () => setTick((current) => current + 1),
      frame === last ? END_MS : PLAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [reduced, last, frame, tick]);

  const bidsSoFar = state.players.flatMap((player) => {
    const bid = state.standings[player.id]?.bid;
    return player.id === state.selfPlayerId || bid == null
      ? []
      : [{ name: player.name, bid }];
  });
  const action =
    focus === "bid" ? (
      <BiddingPanel
        roundNumber={state.roundNumber}
        forbiddenBid={state.forbiddenBid}
        bidsSoFar={bidsSoFar}
        onSubmitBid={noop}
      />
    ) : undefined;

  return (
    <>
      <div className="tutorial-caption">
        <span>{caption}</span>
        {reduced && last > 0 && (
          <button
            type="button"
            className="ghost-button small"
            onClick={() => setTick(tick + 1)}
          >
            {frame === last ? "Replay" : "Next card"}
          </button>
        )}
      </div>
      <div className="tutorial-stage" data-focus={focus} inert>
        <div className="tutorial-fit" ref={fit}>
          {demo !== "hand" && (
            // A fresh TrickArea per loop, so its trick-collection state can't carry over.
            <TrickArea
              key={Math.floor(tick / frames.length)}
              state={state}
              action={action}
            />
          )}
          {demo !== "table" && (
            <Hand state={state} onPlayCard={noop} layout="spread" />
          )}
        </div>
      </div>
    </>
  );
}

export function Tutorial({
  onClose,
  initialStep = 0,
}: {
  onClose: () => void;
  initialStep?: number;
}) {
  const [index, setIndex] = useState(initialStep);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const last = TUTORIAL_STEPS.length - 1;
  const step = TUTORIAL_STEPS[index];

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

  const go = (delta: number) =>
    setIndex((current) => Math.min(last, Math.max(0, current + delta)));

  const onCancel = (event: SyntheticEvent) => {
    event.preventDefault();
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
  };

  return (
    <dialog
      ref={dialog}
      className="tutorial"
      aria-labelledby="tutorial-title"
      onCancel={onCancel}
      onKeyDown={onKeyDown}
    >
      <header className="tutorial-head">
        <span className="eyebrow">
          Tutorial · {index + 1} of {TUTORIAL_STEPS.length}
        </span>
        <button type="button" className="ghost-button small" onClick={onClose}>
          Close
        </button>
      </header>

      <div className="tutorial-copy" aria-live="polite">
        <h2 id="tutorial-title" className="section-title">
          {step.title}
        </h2>
        <p className="muted">{step.text}</p>
      </div>

      <Demo key={index} step={step} />

      <footer className="tutorial-foot">
        <button
          type="button"
          className="outline-button"
          disabled={index === 0}
          onClick={() => go(-1)}
        >
          Back
        </button>
        <button
          type="button"
          className="primary-button"
          ref={next}
          onClick={index === last ? onClose : () => go(1)}
        >
          {index === last ? "Done" : "Next"}
        </button>
      </footer>
    </dialog>
  );
}
