import type { TableRequest } from "../../../game/connection";
import { LobbyView } from ".";

const wait = () => new Promise<void>(() => {});
const reject = (request: TableRequest) =>
  Promise.reject(
    new Error(
      request.mode === "join"
        ? "No game with that code"
        : "player name contains invalid characters",
    ),
  );

export const Connected = () => (
  <LobbyView
    status="connected"
    notice={null}
    onEnterTable={wait}
    onShowRules={() => {}}
  />
);
export const Connecting = () => (
  <LobbyView
    status="connecting"
    notice={null}
    onEnterTable={wait}
    onShowRules={() => {}}
  />
);
export const WithNotice = () => (
  <LobbyView
    status="connected"
    notice="The host cancelled the game."
    onEnterTable={wait}
    onShowRules={() => {}}
  />
);
export const RequestFails = () => (
  <LobbyView
    status="connected"
    notice={null}
    onEnterTable={reject}
    onShowRules={() => {}}
  />
);
