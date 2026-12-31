import type { ReactNode } from "react";
import { usePhoneLayout } from "./usePhoneLayout";
import "./phone.css";

export function StoryFrame({ children }: { children: ReactNode }) {
  return usePhoneLayout() ? (
    <main className="phone-game" style={{ display: "block" }}>
      {children}
    </main>
  ) : (
    <main className="game-main">{children}</main>
  );
}
