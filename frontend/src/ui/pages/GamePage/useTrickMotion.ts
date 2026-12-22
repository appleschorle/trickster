import { useEffect, useRef, useState } from "react";

export interface Offset {
  x: number;
  y: number;
}

const COLLECT_DELAY_MS = 1500;

export function useEnteringCards(cardIds: string[]): ReadonlySet<string> {
  const key = cardIds.join(" ");
  const [tracked, setTracked] = useState({ key, entering: new Set<string>() });
  if (tracked.key !== key) {
    const previous = new Set(tracked.key.split(" "));
    const fresh = cardIds.filter((id) => !previous.has(id));
    // More than one new card at once means a reconnect or a catch-up snapshot, not a live play.
    setTracked({ key, entering: new Set(fresh.length === 1 ? fresh : []) });
  }
  return tracked.entering;
}

export function useTrickCollection(
  trickKey: string | null,
  winnerId: string | null,
) {
  const seats = useRef(new Map<string, HTMLElement>());
  const [collected, setCollected] = useState<{
    trickKey: string;
    offsets: Map<string, Offset>;
  } | null>(null);

  useEffect(() => {
    if (!trickKey || !winnerId) return;
    const timer = window.setTimeout(() => {
      const target = seats.current.get(winnerId)?.getBoundingClientRect();
      if (!target) return;
      const offsets = new Map<string, Offset>();
      for (const [playerId, seat] of seats.current) {
        const rect = seat.getBoundingClientRect();
        offsets.set(playerId, {
          x: target.left - rect.left,
          y: target.top - rect.top,
        });
      }
      setCollected({ trickKey, offsets });
    }, COLLECT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [trickKey, winnerId]);

  const seatRef = (playerId: string) => (element: HTMLElement | null) => {
    if (!element) return;
    seats.current.set(playerId, element);
    return () => {
      seats.current.delete(playerId);
    };
  };

  const offsets =
    collected && collected.trickKey === trickKey ? collected.offsets : null;
  return { seatRef, offsets };
}
