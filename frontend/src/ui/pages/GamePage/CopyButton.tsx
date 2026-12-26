import { useEffect, useState } from "react";
import { t } from "../../../i18n";

type CopyState = "idle" | "copied" | "failed";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" className="ghost-button" onClick={() => void copy()}>
      {state === "copied"
        ? t("waiting.copied")
        : state === "failed"
          ? t("waiting.copyFailed")
          : label}
    </button>
  );
}
