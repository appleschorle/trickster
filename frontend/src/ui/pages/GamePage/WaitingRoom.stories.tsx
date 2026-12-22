import type { GameState, Player } from "../../../game/types";
import { WaitingRoom } from "./WaitingRoom";

const NAMES = [
  "Eugene",
  "Maximiliana Ruiz",
  "Bartholomew Finn",
  "Cy",
  "Dov",
  "Esperanza",
];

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
  const players: Player[] = seats.map((seat, i) => ({
    id: `p${i}`,
    name: seat.bot ? `Bot ${NAMES[i]}` : NAMES[i],
    connected: !seat.offline,
    bot: !!seat.bot,
    ready: i === 0 || !!seat.ready || !!seat.bot,
  }));
  const everyoneReady =
    players.length >= 3 &&
    players.every((player, i) => i === 0 || (player.ready && player.connected));
  return {
    gameId: "K7QX92HM",
    selfPlayerId: host ? "p0" : "p1",
    hostPlayerId: "p0",
    canStart: host && everyoneReady,
    canCancel: false,
    phase: "lobby",
    players,
    standings: {},
    minPlayers: 3,
    maxPlayers: 6,
    roundNumber: 0,
    totalRounds: players.length >= 3 ? 60 / players.length : 0,
    trumpCard: null,
    trumpSuit: null,
    turnPlayerId: null,
    dealerPlayerId: null,
    hand: [],
    legalCardIds: [],
    currentTrick: { leadSuit: null, plays: [], winningCardId: null },
    lastTrickWinnerId: null,
    unseen: { aces: 4, jokers: 4 },
    noMatchingBids,
    forbiddenBid: null,
  };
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
