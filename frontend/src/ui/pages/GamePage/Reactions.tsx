import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { sendReaction } from "../../../game/connection";
import {
  REACTIONS,
  onReaction,
  reactionById,
  type ReactionEvent,
  type ReactionId,
} from "../../../game/reactions";
import type { GameState } from "../../../game/types";
import { nameFor } from "./roundStats";
import { sounds } from "./sound/engine";
import "./reactions.css";

const FLIGHT_MS = 2200;
const ANNOUNCE_EVERY_MS = 4000;
const SOUND_EVERY_MS = 250;
const LOCAL_INTERVAL_MS = 1500;
const LOCAL_BURST = 3;
const EDGE_PX = 52;

interface Flight {
  key: string;
  emoji: string;
  name: string;
  x: number;
  y: number;
  drift: number;
  tilt: number;
}

function seatPoint(playerId: string): { x: number; y: number } {
  const seat = document.querySelector<HTMLElement>(
    `[data-seat="${CSS.escape(playerId)}"]`,
  );
  const rect = seat?.getBoundingClientRect();
  if (!rect || rect.width === 0)
    return { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.4 };
}

export function ReactionLayer({ state }: { state: GameState }) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const stateRef = useRef(state);
  const lastAnnounced = useRef(0);
  const lastSound = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const timers = new Set<number>();
    const unsubscribe = onReaction((event: ReactionEvent) => {
      const reaction = reactionById(event.reaction);
      if (!reaction) return;
      const name = nameFor(stateRef.current, event.playerId);
      const key = `${event.seq}-${event.playerId}`;
      const point = seatPoint(event.playerId);
      const x = Math.min(
        Math.max(point.x, EDGE_PX),
        window.innerWidth - EDGE_PX,
      );
      const spread = Math.random() * 40;
      const drift =
        x < window.innerWidth / 3
          ? spread
          : x > (window.innerWidth * 2) / 3
            ? -spread
            : spread - 20;
      const flight: Flight = {
        key,
        emoji: reaction.emoji,
        name,
        x,
        y: point.y,
        drift: Math.round(drift),
        tilt: Math.round((Math.random() - 0.5) * 24),
      };
      setFlights((current) => [
        ...current.filter((f) => f.key !== key),
        flight,
      ]);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setFlights((current) => current.filter((f) => f.key !== key));
      }, FLIGHT_MS);
      timers.add(timer);

      const now = Date.now();
      if (now - lastSound.current > SOUND_EVERY_MS) {
        lastSound.current = now;
        sounds.reaction();
      }
      if (now - lastAnnounced.current > ANNOUNCE_EVERY_MS) {
        lastAnnounced.current = now;
        setAnnouncement(`${name} reacted ${reaction.emoji} ${reaction.label}`);
      }
    });
    return () => {
      unsubscribe();
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <span className="reaction-sr" aria-live="polite">
        {announcement}
      </span>
      {createPortal(
        <div className="reaction-layer" aria-hidden="true">
          {flights.map((flight) => (
            <span
              key={flight.key}
              className="reaction-float"
              style={
                {
                  left: `${flight.x}px`,
                  top: `${flight.y}px`,
                  "--drift": `${flight.drift}px`,
                  "--tilt": `${flight.tilt}deg`,
                } as CSSProperties
              }
            >
              <span className="reaction-emoji">{flight.emoji}</span>
              <span className="reaction-name">{flight.name}</span>
            </span>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

function useLocalCooldown() {
  const nextFree = useRef(0);
  const [cooling, setCooling] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const take = () => {
    const now = Date.now();
    const free = Math.max(nextFree.current, now);
    if (free - now > (LOCAL_BURST - 1) * LOCAL_INTERVAL_MS) return false;
    nextFree.current = free + LOCAL_INTERVAL_MS;
    const blockedFor =
      nextFree.current - now - (LOCAL_BURST - 1) * LOCAL_INTERVAL_MS;
    if (blockedFor > 0) {
      setCooling(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCooling(false), blockedFor);
    }
    return true;
  };
  return { cooling, take };
}

interface ReactionTrayProps {
  onSend?: (reaction: ReactionId) => void;
  initiallyOpen?: boolean;
  inline?: boolean;
}

export function ReactionTray({
  onSend = sendReaction,
  initiallyOpen = false,
  inline = false,
}: ReactionTrayProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const { cooling, take } = useLocalCooldown();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const send = (reaction: ReactionId) => {
    if (take()) onSend(reaction);
  };

  return (
    <div
      className={`reaction-tray${open ? " is-open" : ""}${inline ? " is-inline" : ""}`}
      ref={root}
    >
      {open && (
        <div className="reaction-options" role="group" aria-label="Reactions">
          {REACTIONS.map((reaction) => (
            <button
              key={reaction.id}
              type="button"
              className="reaction-option"
              aria-label={`Send ${reaction.label}`}
              title={reaction.label}
              disabled={cooling}
              onClick={() => send(reaction.id)}
            >
              {reaction.emoji}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="reaction-toggle"
        aria-expanded={open}
        aria-label={open ? "Close reactions" : "React"}
        title="React"
        onClick={() => setOpen(!open)}
      >
        {open ? "✕" : "😊"}
      </button>
    </div>
  );
}

export function Reactions({ state }: { state: GameState }) {
  return (
    <>
      <ReactionLayer state={state} />
      <ReactionTray />
    </>
  );
}
