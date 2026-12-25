import { useEffect, useState } from "react";

export type Overlay = "rules" | "privacy" | "imprint";

const OVERLAYS: readonly Overlay[] = ["rules", "privacy", "imprint"];

function fromHash(): Overlay | null {
  const hash = location.hash.slice(1);
  return OVERLAYS.find((overlay) => overlay === hash) ?? null;
}

export function useOverlay(): {
  overlay: Overlay | null;
  open: (overlay: Overlay) => void;
  close: () => void;
} {
  const [overlay, setOverlay] = useState(fromHash);

  useEffect(() => {
    const sync = () => setOverlay(fromHash());
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  const open = (next: Overlay) => {
    if (next !== fromHash())
      history.pushState({ overlay: next }, "", `#${next}`);
    setOverlay(next);
    window.scrollTo(0, 0);
  };

  const close = () => {
    if ((history.state as { overlay?: Overlay } | null)?.overlay)
      history.back();
    else history.replaceState(null, "", location.pathname + location.search);
    setOverlay(null);
  };

  return { overlay, open, close };
}
