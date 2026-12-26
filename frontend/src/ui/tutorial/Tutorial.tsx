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
import { TUTORIAL_STEPS } from "./steps";
import "./tutorial.css";

const noop = () => {};

export function Tutorial({
  onClose,
  initialStep = 0,
}: {
  onClose: () => void;
  initialStep?: number;
}) {
  const [index, setIndex] = useState(initialStep);
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const last = TUTORIAL_STEPS.length - 1;
  const { title, text, focus, state } = TUTORIAL_STEPS[index];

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
    const element = body.current;
    element?.scrollTo({
      top: focus === "hand" ? element.scrollHeight : 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [index, focus]);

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

      <div className="tutorial-body" ref={body}>
        <div className="tutorial-copy" aria-live="polite">
          <h2 id="tutorial-title" className="section-title">
            {title}
          </h2>
          <p className="muted">{text}</p>
        </div>
        <div className="tutorial-stage" data-focus={focus} inert>
          <TrickArea state={state} action={action} />
          {focus === "hand" && <Hand state={state} onPlayCard={noop} />}
        </div>
      </div>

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
