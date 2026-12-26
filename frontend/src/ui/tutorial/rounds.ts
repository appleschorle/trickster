import {
  isSuit,
  type Card,
  type GamePhase,
  type GameState,
  type Suit,
} from "../../game/types";
import {
  ace,
  baseState,
  joker,
  legalCards,
  makePlayers,
  makeStandings,
  result,
  suited,
} from "../../testing/fixtures";

export const SEATS = 3;
const YOU = 0;

export const players = makePlayers(SEATS, (seat) => ({
  name: ["You", "Ana", "Ben"][seat],
  bot: seat > 0,
}));

interface Round {
  number: number;
  dealer: number;
  hands: Card[][];
  flipped: Card;
  trump: Suit;
  bids: number[];
  tricks: Card[][];
}

export const ROUND: Round = {
  number: 3,
  dealer: 0,
  hands: [
    [suited("Hearts", 4), suited("Spades", 6), joker(0)],
    [suited("Hearts", 10), suited("Clubs", 9), ace(0)],
    [suited("Hearts", 7), suited("Clubs", 3), suited("Diamonds", 8)],
  ],
  flipped: ace(1),
  trump: "Spades",
  bids: [1, 2, 1],
  tricks: [
    [suited("Hearts", 10), suited("Hearts", 7), suited("Hearts", 4)],
    [suited("Clubs", 9), suited("Clubs", 3), suited("Spades", 6)],
    [joker(0), ace(0), suited("Diamonds", 8)],
  ],
};

type Play = { seat: number; card: Card };

export function leadSuitOf(plays: Play[]): Suit | null {
  for (const { card } of plays) {
    if (card.kind === "Ace") return null;
    if (isSuit(card.kind)) return card.kind;
  }
  return null;
}

export function winningPlay(plays: Play[], trump: Suit | null): Play {
  const firstAce = plays.find(({ card }) => card.kind === "Ace");
  if (firstAce) return firstAce;
  const suitedPlays = plays.filter(({ card }) => isSuit(card.kind));
  if (suitedPlays.length === 0) return plays[0];
  const lead = leadSuitOf(plays);
  const inSuit = (suit: Suit | null) =>
    suitedPlays.filter(({ card }) => card.kind === suit);
  const pool = [inSuit(trump), inSuit(lead), suitedPlays].find(
    (candidates) => candidates.length > 0,
  )!;
  return pool.reduce((best, play) =>
    play.card.rank > best.card.rank ? play : best,
  );
}

export const bidOrder = ({ dealer }: Round) =>
  Array.from({ length: SEATS }, (_, i) => (dealer + 1 + i) % SEATS);

export function playedTricks(
  round: Round,
): { plays: Play[]; winner: number }[] {
  let leader = (round.dealer + 1) % SEATS;
  return round.tricks.map((cards) => {
    const plays = cards.map((card, i) => ({
      seat: (leader + i) % SEATS,
      card,
    }));
    const winner = winningPlay(plays, round.trump).seat;
    leader = winner;
    return { plays, winner };
  });
}

function results(round: Round) {
  const won = playedTricks(round).map((trick) => trick.winner);
  return players.map((_, seat) =>
    result(round.bids[seat], won.filter((winner) => winner === seat).length),
  );
}

type Step =
  | { phase: "choosing-trump" }
  | { phase: "bidding"; placed: number }
  | { phase: "playing"; trick: number; played: number }
  | { phase: "round-scored" };

export function frame(round: Round, step: Step): GameState {
  const tricks = playedTricks(round);
  const order = bidOrder(round);
  const id = (seat: number) => players[seat].id;
  const { phase } = step;
  const trick =
    phase === "playing"
      ? step.trick
      : phase === "round-scored"
        ? tricks.length
        : 0;
  const plays =
    phase === "playing" ? tricks[trick].plays.slice(0, step.played) : [];
  const complete = phase === "playing" && plays.length === SEATS;
  const done = tricks.slice(0, trick + (complete ? 1 : 0));
  const placed =
    phase === "bidding" ? step.placed : phase === "choosing-trump" ? 0 : SEATS;
  const bidder = phase === "bidding" ? order[placed] : undefined;
  const hand = round.hands[YOU].filter(
    (card) =>
      phase !== "round-scored" &&
      ![...done.flatMap((t) => t.plays), ...plays].some(
        (play) => play.card.id === card.id,
      ),
  );
  const leadSuit = leadSuitOf(plays);
  const turn =
    phase === "choosing-trump"
      ? round.dealer
      : phase === "bidding"
        ? bidder
        : phase === "playing" && !complete
          ? tricks[trick].plays[plays.length].seat
          : undefined;
  const rounds = phase === "round-scored" ? [results(round)] : [];

  return baseState({
    phase: (complete ? "trick-complete" : phase) as GamePhase,
    players,
    standings: makeStandings(players, (seat) => ({
      bid: order.slice(0, placed).includes(seat) ? round.bids[seat] : null,
      tricksWon: done.filter((t) => t.winner === seat).length,
      rounds: rounds.map((roundResults) => roundResults[seat]),
    })),
    roundNumber: round.number,
    trumpCard: round.flipped,
    trumpSuit: phase === "choosing-trump" ? null : round.trump,
    turnPlayerId: turn === undefined ? null : id(turn),
    dealerPlayerId: id(round.dealer),
    hand,
    legalCardIds: (turn === YOU && phase === "playing"
      ? legalCards(hand, leadSuit)
      : hand
    ).map((card) => card.id),
    currentTrick: {
      leadSuit,
      plays: plays.map(({ seat, card }) => ({ playerId: id(seat), card })),
      winningCardId: plays.length
        ? winningPlay(plays, round.trump).card.id
        : null,
    },
  });
}
