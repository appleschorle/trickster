import { useSyncExternalStore } from "react";

const PHONE_QUERY =
  "(max-width: 760px), (max-height: 500px) and (orientation: landscape)";

function query(): MediaQueryList | null {
  return typeof window === "undefined" || !window.matchMedia
    ? null
    : window.matchMedia(PHONE_QUERY);
}

function subscribe(listener: () => void): () => void {
  const list = query();
  list?.addEventListener("change", listener);
  return () => list?.removeEventListener("change", listener);
}

export function usePhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, () => query()?.matches ?? false);
}
