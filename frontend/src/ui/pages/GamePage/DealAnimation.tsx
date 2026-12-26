import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { GameState } from "../../../game/types";
import { CardBack } from "../../components/PlayingCard";
import { sounds } from "./sound/engine";
import { prefersReducedMotion } from "../../a11y";
import { isZen } from "../../components/TopBar/zen";
import "./deal.css";

const FLIGHT_MS = 420;
const MAX_SPREAD_MS = 1600;
const MAX_GAP_MS = 70;
const SOUND_EVERY_MS = 150;
const CARD_W = 44;
const CARD_H = 62;

interface Flight {
  key: string;
  style: CSSProperties;
}

interface Point {
  x: number;
  y: number;
}

function centerOf(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function isFreshRound(state: GameState): boolean {
  const dealing = state.phase === "choosing-trump" || state.phase === "bidding";
  const nobodyBid = Object.values(state.standings).every(
    (standing) => standing.bid === null,
  );
  return dealing && nobodyBid && state.hand.length > 0;
}

function dealOrder(state: GameState): string[] {
  const ids = state.players.map((player) => player.id);
  const dealer = ids.indexOf(state.dealerPlayerId ?? "");
  const start = dealer < 0 ? 0 : (dealer + 1) % ids.length;
  return [...ids.slice(start), ...ids.slice(0, start)];
}

function planFlights(
  state: GameState,
): { flights: Flight[]; spread: number } | null {
  const table = document.querySelector(".table-area");
  const handRow = document.querySelector(".hand-row");
  if (!table || !handRow) return null;
  const dealerSeat = state.dealerPlayerId
    ? document.querySelector(`[data-seat="${state.dealerPlayerId}"]`)
    : null;
  const from = centerOf(dealerSeat ?? table);
  const hand = handRow.getBoundingClientRect();
  const order = dealOrder(state);
  const total = order.length * state.roundNumber;
  const gap = Math.min(MAX_GAP_MS, MAX_SPREAD_MS / total);
  const flights: Flight[] = [];
  for (let pass = 0; pass < state.roundNumber; pass++) {
    order.forEach((playerId, seat) => {
      const index = pass * order.length + seat;
      let to: Point;
      if (playerId === state.selfPlayerId) {
        const share =
          state.roundNumber > 1 ? pass / (state.roundNumber - 1) : 0.5;
        const usable = Math.max(
          0,
          Math.min(hand.width, state.roundNumber * 40) - CARD_W,
        );
        to = {
          x: hand.left + CARD_W / 2 + share * usable,
          y: hand.top + hand.height / 2,
        };
      } else {
        const seatElement = document.querySelector(`[data-seat="${playerId}"]`);
        to = seatElement ? centerOf(seatElement) : centerOf(table);
      }
      flights.push({
        key: `${pass}-${playerId}`,
        style: {
          "--fx": `${from.x - CARD_W / 2}px`,
          "--fy": `${from.y - CARD_H / 2}px`,
          "--tx": `${to.x - CARD_W / 2}px`,
          "--ty": `${to.y - CARD_H / 2}px`,
          "--turn": `${((index * 37) % 24) - 12}deg`,
          animationDelay: `${Math.round(index * gap)}ms`,
          animationDuration: `${FLIGHT_MS}ms`,
        } as CSSProperties,
      });
    });
  }
  return { flights, spread: total * gap };
}

export function DealAnimation({ state }: { state: GameState }) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const latest = useRef(state);
  const roundKey = `${state.gameId}:${state.roundNumber}`;
  const fresh = isFreshRound(state);

  useLayoutEffect(() => {
    latest.current = state;
  });

  useLayoutEffect(() => {
    if (!fresh || document.visibilityState === "hidden") return;
    const root = document.documentElement;
    const plan =
      prefersReducedMotion() || isZen() ? null : planFlights(latest.current);
    const timers: number[] = [];
    const finish = () => {
      delete root.dataset.dealing;
      setFlights([]);
    };

    root.dataset.dealing = "true";
    if (!plan) {
      timers.push(window.setTimeout(finish, 60));
    } else {
      setFlights(plan.flights);
      for (let at = 0; at < plan.spread; at += SOUND_EVERY_MS)
        timers.push(window.setTimeout(sounds.cardDealt, at));
      timers.push(window.setTimeout(finish, plan.spread + FLIGHT_MS));
    }
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      finish();
    };
  }, [roundKey, fresh]);

  if (flights.length === 0) return null;
  return createPortal(
    <div className="deal-layer" aria-hidden="true">
      {flights.map((flight) => (
        <span key={flight.key} className="deal-card" style={flight.style}>
          <CardBack size="sm" />
        </span>
      ))}
    </div>,
    document.body,
  );
}
