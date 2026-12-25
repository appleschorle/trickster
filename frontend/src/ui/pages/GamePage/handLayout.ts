import { storedValue } from "../../storedValue";

export type HandLayout = "overlap" | "spread";

const layout = storedValue<HandLayout>("trickster-hand-layout", (raw) =>
  raw === "spread" ? "spread" : "overlap",
);

export const setHandLayout = layout.set;
export const useHandLayout = layout.useValue;
