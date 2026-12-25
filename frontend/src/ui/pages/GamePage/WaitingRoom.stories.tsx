import type { GameState } from "../../../game/types";
import { baseState, makePlayers, NAMES } from "../../../testing/fixtures";
import { WaitingRoom } from "./WaitingRoom";

interface Seat {
  bot?: boolean;
  ready?: boolean;
  offline?: boolean;
}

function lobby(
  seats: Seat[],
  options: { host?: boolean; noMatchingBids?: boolean } = {},
): GameState {
  const { host = true, noMatchingBids = false } = options;
  const players = makePlayers(seats.length, (i) => ({
    name: seats[i].bot ? `Bot ${NAMES[i]}` : NAMES[i],
    connected: !seats[i].offline,
    bot: !!seats[i].bot,
    ready: i === 0 || !!seats[i].ready || !!seats[i].bot,
  }));
  const everyoneReady =
    players.length >= 3 &&
    players.every((player, i) => i === 0 || (player.ready && player.connected));
  return baseState({
    selfPlayerId: host ? "p0" : "p1",
    canStart: host && everyoneReady,
    phase: "lobby",
    players,
    standings: {},
    roundNumber: 0,
    totalRounds: players.length >= 3 ? 60 / players.length : 0,
    noMatchingBids,
  });
}

export const HostAlone = () => <WaitingRoom state={lobby([{}])} error={null} />;
export const HostNeedsMorePlayers = () => (
  <WaitingRoom state={lobby([{}, { bot: true }])} error={null} />
);
export const HostWaitingForReady = () => (
  <WaitingRoom
    state={lobby([{}, { ready: true }, { offline: true }, { bot: true }, {}])}
    error={null}
  />
);
export const HostEveryoneReady = () => (
  <WaitingRoom
    state={lobby([{}, { ready: true }, { ready: true }, { bot: true }], {
      noMatchingBids: true,
    })}
    error={null}
  />
);
export const FullTable = () => (
  <WaitingRoom
    state={lobby([
      {},
      { ready: true },
      { ready: true },
      { bot: true },
      { bot: true },
      { bot: true },
    ])}
    error={null}
  />
);
export const GuestNotReady = () => (
  <WaitingRoom
    state={lobby([{}, {}, { bot: true }], { host: false })}
    error={null}
  />
);
export const GuestReady = () => (
  <WaitingRoom
    state={lobby([{}, { ready: true }, { bot: true }], { host: false })}
    error={null}
  />
);
export const WithError = () => (
  <WaitingRoom
    state={lobby([{}, { bot: true }])}
    error="Only the host can start the game"
  />
);
